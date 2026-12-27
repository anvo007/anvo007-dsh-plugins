/**
 * Plugin publisher v2 — Host half.
 *
 * Owns everything that must run on the machine: reading local plugin
 * folders, checking them against the DeepSeek Harness bundle conventions,
 * talking to the GitHub API, and pushing one or more selected folders into a
 * single repository laid out as an official pnpm workspace:
 *
 *   <owner>-dsh-plugins/
 *   ├── pnpm-workspace.yaml
 *   └── plugins/
 *       ├── plugin-one/   package.json + cordis.patch.yml + src/ ...
 *       └── plugin-two/   independent bundle manifest
 *
 * Each plugin installs with the repository URL plus a `#path:` subdirectory
 * spec. The browser panel (client.js) drives the flow through an
 * authenticated Connection fetch route; an agent-facing tool covers the
 * read-only inspection actions.
 *
 * Security posture:
 * - The GitHub credential is supplied by the panel, verified once, and kept
 *   in this process's memory only. It is never written to disk, logged, or
 *   returned to the browser after verification.
 * - All GitHub traffic runs server-side over HTTPS from the Host, so no
 *   browser CORS or payload limits apply and the token never appears in
 *   page content.
 *
 * The plugin is self-contained: it imports nothing from the harness
 * packages (a linked bundle cannot resolve them), so tool definitions are
 * plain objects with standard JSON Schema and config validation uses the
 * vendor-neutral Standard Schema contract in src/config-schema.js.
 */

import { objectConfig } from './src/config-schema.js';
import { inspectFolder, scanRoot, listDirectory } from './src/bundle-scan.js';
import { GitHubError, verifyToken, startDeviceFlow, pollDeviceFlow } from './src/github.js';
import { PublisherError, preparePublish, publishPlugin } from './src/publisher.js';

const RPC_PATH = '/api/plugin-publisher-v2.rpc';
const DEFAULT_API_BASE = 'https://api.github.com';

export const inject = ['connection', 'tools'];

export const Config = objectConfig({
  sourceRoots: {
    type: 'absolute-path-list',
    default: [],
  },
  defaultBranch: {
    type: 'string',
    pattern: /^[A-Za-z0-9._/-]+$/,
    patternDescription: 'a branch name',
    default: 'main',
  },
  apiBase: {
    type: 'url',
    default: DEFAULT_API_BASE,
  },
  deviceFlowClientId: {
    type: 'string',
    pattern: /^[A-Za-z0-9_]+$/,
    patternDescription: 'an OAuth App client id',
    default: '',
  },
  deviceFlowScopes: {
    type: 'string-list',
    default: ['repo'],
  },
});

// ---------------------------------------------------------------------------
// Tool plumbing (self-contained: no harness-package imports)
// ---------------------------------------------------------------------------

const OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: true,
  properties: {
    ok: { type: 'boolean', description: 'Whether the call succeeded.' },
    error: { type: 'string', description: 'Error message when ok is false.' },
    root: { type: 'string', description: 'Scan root that was scanned.' },
    entries: { type: 'array', items: { type: 'object', additionalProperties: true }, description: 'Folders found, for the scan action.' },
    path: { type: 'string', description: 'Directory that was listed.' },
    parent: { type: 'string', description: 'Parent directory, for the list action.' },
    report: { type: 'object', additionalProperties: true, description: 'Compliance report, for the inspect action.' },
  },
};

function toolValue(value) {
  return [{ type: 'text', text: JSON.stringify(value, null, 2) }];
}

function makeTool(name, description, parameters, execute) {
  return {
    name,
    description,
    parameters: Object.assign({ type: 'object', additionalProperties: true }, parameters),
    output: { schema: OUTPUT_SCHEMA, render: (args, value) => toolValue(value) },
    execute,
  };
}

// ---------------------------------------------------------------------------
// Plugin entry
// ---------------------------------------------------------------------------

export function apply(ctx, config) {
  const log = ctx.logger('plugin-publisher-v2');

  // In-memory credential state: set by `connect` or an authorized device
  // flow, cleared by `disconnect`. Never persisted.
  const auth = { token: null, account: null, kind: null, scopes: [], warnings: [] };
  // Device-flow state while the human enters the one-time code.
  const device = { active: null };

  function requireAuth() {
    if (auth.token === null || auth.account === null) {
      throw new PublisherError('connect a GitHub account first (paste a short-lived PAT or run the device flow)');
    }
    return auth.token;
  }

  function requirePath(value, label) {
    const path = typeof value === 'string' ? value.trim() : '';
    if (path === '') throw new PublisherError(`a ${label} path is required`);
    if (!path.startsWith('/')) throw new PublisherError(`the ${label} path must be absolute`);
    return path;
  }

  function requireToken(value) {
    const token = typeof value === 'string' ? value.trim() : '';
    if (token === '') throw new PublisherError('a GitHub credential is required');
    if (token.length > 4096) throw new PublisherError('the GitHub credential is implausibly long');
    if (/\s/.test(token)) throw new PublisherError('the GitHub credential must not contain whitespace');
    return token;
  }

  function setAuth(verified, token) {
    auth.token = token;
    auth.account = verified.account;
    auth.kind = verified.kind;
    auth.scopes = verified.scopes;
    auth.warnings = verified.warnings;
    device.active = null;
  }

  // --- RPC route: the browser panel talks to this endpoint. ---------------
  ctx.effect(() =>
    ctx.connection.fetch.register({
      path: RPC_PATH,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: async (request) => {
        let payload;
        try {
          payload = await request.json();
        } catch {
          return Response.json({ ok: false, error: 'the request body must be JSON' }, { status: 400 });
        }
        const method = payload !== null && typeof payload === 'object' && typeof payload.method === 'string' ? payload.method : '';
        const args = payload !== null && typeof payload === 'object' && payload.args !== null && typeof payload.args === 'object' ? payload.args : {};
        try {
          const result = await handleRpc(method, args);
          return Response.json(result, { headers: { 'cache-control': 'no-store' } });
        } catch (err) {
          if (err instanceof PublisherError || err instanceof GitHubError) {
            return Response.json(
              { ok: false, error: err.message, payload: err.payload ?? null },
              { status: 400, headers: { 'cache-control': 'no-store' } },
            );
          }
          log.error('RPC "%s" failed: %s', method, err);
          return Response.json(
            { ok: false, error: 'an unexpected error occurred; see the DeepSeek Harness logs' },
            { status: 500, headers: { 'cache-control': 'no-store' } },
          );
        }
      },
    }),
  );

  async function handleRpc(method, args) {
    switch (method) {
      case 'config': {
        return {
          ok: true,
          config: {
            sourceRoots: config.sourceRoots,
            defaultBranch: config.defaultBranch,
            apiBase: config.apiBase,
            deviceFlowConfigured: config.deviceFlowClientId !== '',
            deviceFlowScopes: config.deviceFlowScopes,
          },
        };
      }
      case 'scan': {
        const root = typeof args.root === 'string' && args.root.trim() !== ''
          ? args.root.trim()
          : (config.sourceRoots.length > 0 ? config.sourceRoots[0] : '');
        if (root === '') {
          return { ok: true, root: null, entries: [], truncated: false, hint: 'no scan roots configured; enter a folder path or browse' };
        }
        const scanned = await scanRoot(root);
        return { ok: true, ...scanned };
      }
      case 'list': {
        return { ok: true, ...(await listDirectory(requirePath(args.path, 'folder'))) };
      }
      case 'inspect': {
        return { ok: true, report: await inspectFolder(requirePath(args.path, 'folder')) };
      }
      case 'connect': {
        const token = requireToken(args.token);
        const verified = await verifyToken({ apiBase: config.apiBase, token });
        setAuth(verified, token);
        log.info('credential verified for %s (%s)', verified.account.login, verified.kind);
        return { ok: true, account: auth.account, kind: auth.kind, scopes: auth.scopes, warnings: auth.warnings };
      }
      case 'account': {
        return { ok: true, account: auth.account, kind: auth.kind, scopes: auth.scopes, warnings: auth.warnings };
      }
      case 'disconnect': {
        auth.token = null;
        auth.account = null;
        auth.kind = null;
        auth.scopes = [];
        auth.warnings = [];
        device.active = null;
        return { ok: true };
      }
      case 'deviceStart': {
        if (config.deviceFlowClientId === '') {
          return {
            ok: false,
            error: 'the device flow is not configured: set deviceFlowClientId in the plugin config to your OAuth App client id',
          };
        }
        const started = await startDeviceFlow({ clientId: config.deviceFlowClientId, scopes: config.deviceFlowScopes });
        device.active = { ...started, expiresAt: Date.now() + started.expiresIn * 1000 };
        log.info('device flow started for user code %s', started.userCode);
        return {
          ok: true,
          userCode: started.userCode,
          verificationUri: started.verificationUri,
          expiresIn: started.expiresIn,
          interval: started.interval,
        };
      }
      case 'devicePoll': {
        if (device.active === null) return { ok: false, error: 'no device flow is in progress' };
        const outcome = await pollDeviceFlow({ clientId: config.deviceFlowClientId, deviceCode: device.active.deviceCode });
        if (outcome.status === 'authorized') {
          const verified = await verifyToken({ apiBase: config.apiBase, token: outcome.token });
          setAuth(verified, outcome.token);
          log.info('device flow authorized %s (%s)', verified.account.login, verified.kind);
          return { ok: true, status: 'authorized', account: auth.account, kind: auth.kind, scopes: auth.scopes, warnings: auth.warnings };
        }
        if (outcome.status === 'expired' || outcome.status === 'denied' || outcome.status === 'error') {
          device.active = null;
        }
        return { ok: true, status: outcome.status, message: outcome.message ?? null };
      }
      case 'deviceCancel': {
        device.active = null;
        return { ok: true };
      }
      case 'prepare': {
        const token = requireAuth();
        return await preparePublish({ ...args, token }, { apiBase: config.apiBase });
      }
      case 'publish': {
        const token = requireAuth();
        const result = await publishPlugin(
          { ...args, token },
          { apiBase: config.apiBase },
          undefined,
          (done, total) => log.info('upload progress %d/%d files', done, total),
        );
        const pluginNames = result.result.plugins.map((plugin) => plugin.name).join(', ');
        log.info('published %s (%s) to workspace %s (%d files)', pluginNames, result.result.repo.name, result.result.repo.url, result.result.files);
        return result;
      }
      default: {
        return { ok: false, error: `unknown method: ${method}` };
      }
    }
  }

  // --- Agent-facing tool: read-only inspection. ---------------------------
  ctx.tools.register(
    makeTool(
      'plugin_publisher_v2',
      'Inspect local DeepSeek Harness plugin folders for the plugin-publisher-v2 workspace flow. action "scan" lists plugin bundles under a scan root (defaults to the first configured sourceRoot); "list" browses one directory; "inspect" checks one folder against the DeepSeek Harness bundle conventions (package.json with dsh.bundle.patch, exports, files, locales, icon) and reports compliance errors, warnings, and whether the folder looks like a game. Selected folders are published together into one pnpm-workspace repository under plugins/<folder>/, each installing with the repository URL plus a #path: subdirectory spec. Publishing to GitHub is done from the Publish plugins to GitHub (v2) panel in the Harness Web UI, not from this tool.',
      {
        properties: {
          action: {
            type: 'string',
            enum: ['scan', 'list', 'inspect'],
            description: 'Which inspection to run.',
          },
          root: {
            type: 'string',
            description: 'scan action: absolute path of the scan root to list plugin folders from.',
          },
          path: {
            type: 'string',
            description: 'list/inspect actions: absolute path of the folder to browse or inspect.',
          },
        },
        required: ['action'],
      },
      async (args) => {
        try {
          if (args.action === 'scan') {
            const root = typeof args.root === 'string' && args.root.trim() !== ''
              ? args.root.trim()
              : (config.sourceRoots.length > 0 ? config.sourceRoots[0] : '');
            if (root === '') return { ok: false, error: 'no scan root given and no sourceRoots configured' };
            return { ok: true, ...(await scanRoot(root)) };
          }
          if (args.action === 'list') {
            return { ok: true, ...(await listDirectory(requirePath(args.path, 'folder'))) };
          }
          if (args.action === 'inspect') {
            return { ok: true, report: await inspectFolder(requirePath(args.path, 'folder')) };
          }
          return { ok: false, error: `unknown action: ${String(args.action)}` };
        } catch (err) {
          if (err instanceof PublisherError || err instanceof GitHubError) return { ok: false, error: err.message };
          return { ok: false, error: String((err && err.message) || err) };
        }
      },
    ),
  );
}