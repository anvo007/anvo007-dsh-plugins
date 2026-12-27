/**
 * Publish orchestration (v2): turn one or more local DSH bundle folders into
 * a single GitHub repository laid out as an official pnpm workspace:
 *
 *   <owner>-dsh-plugins/
 *   ├── pnpm-workspace.yaml
 *   └── plugins/
 *       ├── plugin-one/   package.json + cordis.patch.yml + src/ ...
 *       └── plugin-two/   independent bundle manifest
 *
 * The flow is deliberately split in two so the panel can stage it:
 *
 * - `preparePublish` reads and validates everything (folder compliance,
 *   package-name uniqueness, credential, repository name, generated
 *   documents) and returns the exact plan — no writes happen on GitHub.
 * - `publishPlugin` re-validates through the same plan builder, creates the
 *   repository when missing, pushes the whole workspace as one commit through
 *   the git data API, and optionally enables GitHub Pages for the generated
 *   `docs/` showcase.
 *
 * Both phases share `buildPublishPlan`, so the prepared plan and the pushed
 * commit can never diverge. The credential is supplied per call by the Host
 * entry; this module never stores it.
 */

import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import {
  GitHubError,
  verifyToken,
  getRepo,
  branchState,
  createRepo,
  uploadTree,
  createCommit,
  createRef,
  putFile,
  getContentSha,
  enablePages,
} from './github.js';
import { inspectFolder, collectPluginFiles, readManifest } from './bundle-scan.js';
import {
  renderWorkspaceReadme,
  renderGitignore,
  renderLicense,
  renderPnpmWorkspace,
  renderWorkspacePagesIndex,
  renderPlayableGame,
  licenseLabel,
  installUrl,
  installSpec,
  treeUrl,
  pagesUrl,
  LICENSES,
} from './repo-content.js';

/** Error carrying an optional machine-readable payload for the panel. */
export class PublisherError extends Error {
  constructor(message, info = {}) {
    super(message);
    this.name = 'PublisherError';
    this.status = info.status;
    this.payload = info.payload;
  }
}

export const DEFAULT_BRANCH = 'main';
/** The default repository name is `<owner>` plus this suffix. */
export const REPO_NAME_SUFFIX = '-dsh-plugins';
const MAX_DESCRIPTION = 300;
const MAX_TOKEN_LENGTH = 4096;
const REPO_NAME = /^[A-Za-z0-9._-]{1,100}$/;
const OWNER_NAME = /^[A-Za-z0-9-]{1,39}$/;
const BRANCH_NAME = /^[A-Za-z0-9._/-]{1,200}$/;
/** A safe single path segment under plugins/ in the published workspace. */
const WORKSPACE_DIR_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;
const LICENSE_IDS = [...Object.keys(LICENSES), 'none'];

/** The default repository name for a workspace owned by `owner`. */
export function defaultRepoName(owner) {
  return `${owner}${REPO_NAME_SUFFIX}`;
}

// ---------------------------------------------------------------------------
// Input validation
// ---------------------------------------------------------------------------

function bool(value, fallback) {
  if (value === undefined || value === null) return fallback;
  if (typeof value === 'boolean') return value;
  throw new PublisherError('repository options must be booleans');
}

function tokenOf(args) {
  const token = typeof args.token === 'string' ? args.token.trim() : '';
  if (token === '') throw new PublisherError('a GitHub credential is required');
  if (token.length > MAX_TOKEN_LENGTH) throw new PublisherError('the GitHub credential is implausibly long');
  if (/\s/.test(token)) throw new PublisherError('the GitHub credential must not contain whitespace');
  return token;
}

/**
 * The selected plugin folders: `paths` (array) with `path` (single string)
 * accepted as a convenience. Absolute paths only, deduplicated in order.
 */
function pathsOf(args) {
  const raw = Array.isArray(args.paths)
    ? args.paths
    : typeof args.path === 'string'
      ? [args.path]
      : [];
  /** @type {string[]} */
  const paths = [];
  const seen = new Set();
  for (const item of raw) {
    if (typeof item !== 'string') throw new PublisherError('every plugin folder must be given as a path string');
    const path = item.trim();
    if (path === '') throw new PublisherError('a plugin folder path is required');
    if (!path.startsWith('/')) throw new PublisherError('the plugin folder path must be absolute');
    if (seen.has(path)) continue;
    seen.add(path);
    paths.push(path);
  }
  if (paths.length === 0) throw new PublisherError('select at least one plugin folder');
  return paths;
}

function optionsOf(args) {
  const owner = typeof args.owner === 'string' ? args.owner.trim() : '';
  if (owner !== '' && !OWNER_NAME.test(owner)) {
    throw new PublisherError('the owner must be a GitHub user or organization name (alphanumerics and hyphens)');
  }
  const repo = typeof args.repo === 'string' ? args.repo.trim() : '';
  if (repo !== '' && !REPO_NAME.test(repo)) {
    throw new PublisherError('the repository name may only contain letters, digits, ".", "_" and "-"');
  }
  const description = typeof args.description === 'string' ? args.description.trim() : '';
  if (description.length > MAX_DESCRIPTION) {
    throw new PublisherError(`the description must be at most ${MAX_DESCRIPTION} characters`);
  }
  const branch = typeof args.branch === 'string' && args.branch.trim() !== '' ? args.branch.trim() : DEFAULT_BRANCH;
  if (!BRANCH_NAME.test(branch)) throw new PublisherError('the branch name is invalid');
  const license = typeof args.license === 'string' && args.license !== '' ? args.license : 'none';
  if (!LICENSE_IDS.includes(license)) {
    throw new PublisherError(`the license must be one of: ${LICENSE_IDS.join(', ')}`);
  }
  return {
    owner,
    repo,
    description,
    branch,
    license,
    isPrivate: bool(args.isPrivate, false),
    pages: bool(args.pages, false),
    readme: bool(args.readme, true),
    gitignore: bool(args.gitignore, true),
    update: bool(args.update, false),
  };
}

function baseNameOf(folder) {
  return folder.replace(/[/\\]+$/, '').split(/[/\\]/).filter(Boolean).pop() || '';
}

/**
 * The workspace directory one plugin occupies under plugins/. Folder names
 * must be safe single path segments; duplicates get a numeric suffix so two
 * folders from different roots can still share a workspace.
 */
function workspaceDirOf(folder, used) {
  const base = baseNameOf(folder);
  if (base === 'node_modules') {
    throw new PublisherError('the folder name "node_modules" cannot be published into a pnpm workspace');
  }
  if (!WORKSPACE_DIR_NAME.test(base)) {
    throw new PublisherError(
      `the folder name "${base}" cannot be a workspace package directory under plugins/; use letters, digits, ".", "_" and "-", starting with a letter or digit`,
    );
  }
  let dir = base;
  let counter = 2;
  while (used.has(dir)) {
    dir = `${base}-${counter}`;
    counter += 1;
  }
  used.add(dir);
  return dir;
}

/** Read a plugin's icon.svg (from its exports map) for the Pages pages, or ''. */
async function readIconSvg(entry) {
  const exports = entry.manifest.exports !== null && typeof entry.manifest.exports === 'object' ? entry.manifest.exports : null;
  const rel = exports !== null && typeof exports['./icon'] === 'string' ? exports['./icon'].replace(/^\.\//, '') : 'icon.svg';
  try {
    const content = await readFile(join(entry.folder, rel), 'utf8');
    return content.length <= 256 * 1024 ? content : '';
  } catch {
    return '';
  }
}

/** The client entry source of a plugin for the playable page, or ''. */
async function readClientSource(entry) {
  const exports = entry.manifest.exports !== null && typeof entry.manifest.exports === 'object' ? entry.manifest.exports : null;
  const rel = exports !== null && typeof exports['./client'] === 'string' ? exports['./client'].replace(/^\.\//, '') : 'client.js';
  const direct = entry.collected.files.get(rel);
  if (direct !== undefined) return direct.toString('utf8');
  try {
    const content = await readFile(join(entry.folder, rel), 'utf8');
    return content;
  } catch {
    return '';
  }
}

// ---------------------------------------------------------------------------
// Shared plan builder
// ---------------------------------------------------------------------------

/**
 * Validate every input and build the exact workspace file set to push.
 * Shared by the prepare and publish phases so both see identical content.
 *
 * Everything that can fail on the local side (compliance, package-name
 * uniqueness, workspace directory naming) is validated before any network
 * call, so the panel gets precise errors without spending a rate-limited
 * GitHub request.
 */
async function buildPublishPlan(args, config, signal) {
  const token = tokenOf(args);
  const paths = pathsOf(args);
  const options = optionsOf(args);
  const apiBase = config.apiBase;

  // 1. Folder compliance, manifests, workspace layout (filesystem only).
  /** @type {Array<{ folder: string, dir: string, manifest: object, collected: object, report: object }>} */
  const entries = [];
  /** @type {string[]} */
  const layoutWarnings = [];
  const usedDirs = new Set();
  const packageOwners = new Map();
  for (const path of paths) {
    const report = await inspectFolder(path);
    if (!report.ok) {
      throw new PublisherError(`the plugin folder ${path} does not comply with the DeepSeek Harness bundle conventions`, {
        payload: { path, report },
      });
    }
    const manifest = await readManifest(path);
    const pkgName = typeof manifest.name === 'string' ? manifest.name : '';
    if (packageOwners.has(pkgName)) {
      throw new PublisherError(
        `two selected plugins declare the same package name "${pkgName}" (${packageOwners.get(pkgName)} and ${path}); a pnpm workspace needs unique package names`,
      );
    }
    packageOwners.set(pkgName, path);
    const dir = workspaceDirOf(path, usedDirs);
    if (dir !== baseNameOf(path)) {
      layoutWarnings.push(`the folder ${path} is published as plugins/${dir}/ because another selected folder already uses that directory name`);
    }
    try {
      await stat(join(path, 'pnpm-workspace.yaml'));
      layoutWarnings.push(`${path} contains its own pnpm-workspace.yaml; inside the published workspace only the repository root file is effective`);
    } catch {
      // No nested workspace file — the normal case.
    }
    const collected = await collectPluginFiles(path, manifest.files);
    entries.push({ folder: path, dir, manifest, collected, report });
  }

  // 2. Credential and default owner (first network call).
  let verified;
  try {
    verified = await verifyToken({ apiBase, token, signal });
  } catch (err) {
    if (err instanceof GitHubError) {
      throw new PublisherError(err.message, { status: err.status, payload: { rateResetAt: err.rateResetAt } });
    }
    throw err;
  }
  const account = verified.account;
  const owner = options.owner !== '' ? options.owner : account.login;

  // 3. Repository name: explicit, else the official `<owner>-dsh-plugins`.
  const repo = options.repo !== '' ? options.repo : defaultRepoName(owner);
  if (!REPO_NAME.test(repo)) {
    throw new PublisherError(`the repository name "${repo}" is not valid; set one explicitly`);
  }

  // 4. Workspace file set: pnpm-workspace.yaml + every plugin under plugins/.
  /** @type {Map<string, Buffer>} */
  const files = new Map();
  for (const entry of entries) {
    for (const [rel, buf] of entry.collected.files) {
      files.set(`plugins/${entry.dir}/${rel}`, buf);
    }
  }
  files.set('pnpm-workspace.yaml', Buffer.from(renderPnpmWorkspace(), 'utf8'));
  /** @type {string[]} */
  const generated = ['pnpm-workspace.yaml'];

  const addGenerated = (path, content) => {
    if (files.has(path)) {
      throw new PublisherError(`the workspace already contains "${path}"; disable the matching option or remove the file`);
    }
    files.set(path, Buffer.from(content, 'utf8'));
    generated.push(path);
  };

  const firstDescription = entries[0].report.meta.description;
  const pluginSummaries = [];
  for (const entry of entries) {
    pluginSummaries.push({
      dir: entry.dir,
      name: entry.report.meta.name,
      version: entry.report.meta.version,
      description: entry.report.meta.description,
      hasClient: entry.report.meta.hasClient,
      gameHint: entry.report.meta.gameHint,
      playable: false,
    });
  }

  // 5. Pre-compute which plugins get a playable page (Pages showcase only),
  //    so the README can reference them before the docs files exist.
  const playableSources = [];
  if (options.pages) {
    for (let i = 0; i < entries.length; i += 1) {
      const entry = entries[i];
      const summary = pluginSummaries[i];
      const gameSource = summary.gameHint && summary.hasClient ? await readClientSource(entry) : '';
      summary.playable = gameSource !== '';
      if (summary.playable) playableSources.push({ entry, summary, gameSource });
    }
  }

  // The full planned layout, for the README's workspace tree: plugin files,
  // the workspace file, plus every generated document this run will add.
  const plannedPaths = [...files.keys()];
  if (options.readme) plannedPaths.push('README.md');
  if (options.license !== 'none') plannedPaths.push('LICENSE');
  if (options.gitignore) plannedPaths.push('.gitignore');
  if (options.pages) {
    for (const { entry } of playableSources) {
      plannedPaths.push(`docs/games/${entry.dir}/game.js`, `docs/games/${entry.dir}/index.html`);
    }
    plannedPaths.push('docs/index.html');
  }

  if (options.readme) {
    addGenerated(
      'README.md',
      renderWorkspaceReadme({
        owner,
        repo,
        description: options.description !== '' ? options.description : firstDescription,
        licenseLabel: options.license === 'none' ? '' : licenseLabel(options.license),
        pagesUrl: options.pages ? pagesUrl(owner, repo) : null,
        plugins: pluginSummaries,
        filePaths: plannedPaths,
      }),
    );
  }
  if (options.license !== 'none') {
    addGenerated('LICENSE', renderLicense(options.license, account.login));
  }
  if (options.gitignore) {
    addGenerated('.gitignore', renderGitignore());
  }

  // 6. GitHub Pages showcase: workspace index + one playable page per
  //    detected game plugin that carries a client.
  if (options.pages) {
    for (const { entry, summary, gameSource } of playableSources) {
      const iconSvg = await readIconSvg(entry);
      addGenerated(
        `docs/games/${entry.dir}/game.js`,
        gameSource,
      );
      addGenerated(
        `docs/games/${entry.dir}/index.html`,
        renderPlayableGame({
          title: summary.name,
          description: summary.description,
          owner,
          repo,
          dir: entry.dir,
          iconSvg,
        }),
      );
    }
    addGenerated(
      'docs/index.html',
      renderWorkspacePagesIndex({
        owner,
        repo,
        description: options.description !== '' ? options.description : firstDescription,
        pagesUrl: pagesUrl(owner, repo),
        plugins: pluginSummaries,
      }),
    );
  }

  let totalBytes = 0;
  for (const buf of files.values()) totalBytes += buf.length;
  return { token, options, apiBase, account, owner, repo, entries, pluginSummaries, files, generated, layoutWarnings, totalBytes };
}

// ---------------------------------------------------------------------------
// Prepare phase (panel preview)
// ---------------------------------------------------------------------------

/**
 * Validate everything and return the exact plan without writing to GitHub.
 * @param {object} args - { token, paths|path, owner?, repo?, description?, branch?, license?, isPrivate?, pages?, readme?, gitignore?, update? }
 * @param {{ apiBase: string }} config
 * @param {AbortSignal} [signal]
 */
export async function preparePublish(args, config, signal) {
  const p = await buildPublishPlan(args, config, signal);
  const skipped = p.entries.flatMap((entry) =>
    entry.collected.skipped.map((item) => ({ path: `plugins/${entry.dir}/${item.path}`, reason: item.reason })),
  );
  return {
    ok: true,
    account: p.account,
    plan: {
      owner: p.owner,
      repo: p.repo,
      name: `${p.owner}/${p.repo}`,
      url: installUrl(p.owner, p.repo),
      branch: p.options.branch,
      isPrivate: p.options.isPrivate,
      description: p.options.description !== '' ? p.options.description : p.pluginSummaries[0].description,
      pages: p.options.pages ? pagesUrl(p.owner, p.repo) : null,
      license: p.options.license === 'none' ? null : { id: p.options.license, label: licenseLabel(p.options.license) },
      plugins: p.entries.map((entry, index) => ({
        folder: entry.folder,
        dir: p.pluginSummaries[index].dir,
        name: p.pluginSummaries[index].name,
        version: p.pluginSummaries[index].version,
        description: p.pluginSummaries[index].description,
        hasClient: p.pluginSummaries[index].hasClient,
        gameHint: p.pluginSummaries[index].gameHint,
        playable: p.pluginSummaries[index].playable,
        installSpec: installSpec(p.owner, p.repo, entry.dir),
        treeUrl: treeUrl(p.owner, p.repo, p.options.branch, entry.dir),
        files: entry.collected.files.size,
        bytes: entry.collected.totalBytes,
      })),
      files: [...p.files.entries()]
        .map(([path, buf]) => ({ path, bytes: buf.length }))
        .sort((a, b) => a.path.localeCompare(b.path)),
      generated: p.generated,
      skipped,
      totalBytes: p.totalBytes,
    },
    warnings: [
      ...p.layoutWarnings,
      ...p.entries.flatMap((entry) => entry.report.warnings),
      ...p.account.warnings ?? [],
    ],
  };
}

// ---------------------------------------------------------------------------
// Publish phase
// ---------------------------------------------------------------------------

/**
 * Create (when missing) or refresh the workspace repository, push the whole
 * file set, and optionally enable GitHub Pages. Refuses to overwrite a branch
 * that already has commits unless the update option asks for an in-place
 * refresh.
 * @param {object} args - same shape as preparePublish
 * @param {{ apiBase: string }} config
 * @param {AbortSignal} [signal]
 * @param {(done: number, total: number) => void} [onProgress]
 */
export async function publishPlugin(args, config, signal, onProgress) {
  const p = await buildPublishPlan(args, config, signal);
  const { token, options, apiBase, account, owner, repo, files } = p;
  const branch = options.branch;

  // Repository: create when missing; leave an existing history alone unless
  // the update option asks for an in-place refresh. An empty repository (no
  // commits at all) cannot be pushed through the git data API: GitHub answers
  // every git-database call on it with 409 "Git Repository is empty". Its
  // first content therefore goes through the contents API, which initializes
  // the repository and creates the branch.
  const existing = await getRepo({ apiBase, token, owner, repo, signal });
  let defaultBranch = null;
  let viaContents = false;
  let updateMode = false;
  if (existing !== null) {
    if (typeof existing.default_branch === 'string' && existing.default_branch !== '') defaultBranch = existing.default_branch;
    const state = await branchState({ apiBase, token, owner, repo, branch, signal });
    if (state === 'exists') {
      if (!options.update) {
        throw new PublisherError(`the repository ${owner}/${repo} already has commits on "${branch}"; turn on the update option to refresh it in place, or publish to another repository`, {
          payload: { url: installUrl(owner, repo) },
        });
      }
      updateMode = true;
    }
    viaContents = state === 'empty';
  } else {
    let created = null;
    try {
      created = await createRepo({
        apiBase,
        token,
        owner,
        selfOwner: account.login,
        name: repo,
        description: options.description !== '' ? options.description : p.pluginSummaries[0].description,
        isPrivate: options.isPrivate,
        signal,
      });
    } catch (err) {
      if (err instanceof GitHubError && err.status === 422) {
        throw new PublisherError(`GitHub refused to create ${owner}/${repo} (422): the name may already exist or the credential lacks permission`, {
          payload: { errors: err.errors },
        });
      }
      throw err;
    }
    if (created !== null && typeof created === 'object' && typeof created.default_branch === 'string' && created.default_branch !== '') {
      defaultBranch = created.default_branch;
    }
    viaContents = true;
  }

  // Push the workspace. An update refreshes an existing branch in place
  // through the contents API; a missing branch on a non-empty repository gets
  // the whole workspace as a single commit through the git data API; an empty
  // repository is initialized file by file through the contents API.
  const names = p.pluginSummaries.map((plugin) => plugin.name);
  const label = names.length <= 3 ? names.join(', ') : `${names.slice(0, 3).join(', ')} +${names.length - 3} more`;
  const commitMessage = `Publish ${label} to the ${owner}/${repo} workspace via DeepSeek Harness plugin-publisher-v2`;
  let commitSha = null;
  let effectiveBranch = branch;
  let updatedFiles = files.size;
  if (updateMode) {
    const refresh = await refreshRepoViaContents({ apiBase, token, owner, repo, branch, files, signal, onProgress });
    commitSha = refresh.lastSha;
    updatedFiles = refresh.updated;
  } else if (viaContents) {
    effectiveBranch = defaultBranch !== null ? defaultBranch : branch;
    commitSha = await pushWorkspaceViaContents({ apiBase, token, owner, repo, files, message: commitMessage, signal, onProgress });
  } else {
    const tree = await uploadTree({
      apiBase,
      token,
      owner,
      repo,
      files,
      signal,
      onProgress: (done, total) => {
        if (onProgress) onProgress(done, total);
      },
    });
    const commit = await createCommit({
      apiBase,
      token,
      owner,
      repo,
      message: commitMessage,
      tree,
      signal,
    });
    await createRef({ apiBase, token, owner, repo, branch, sha: commit.sha, signal });
    commitSha = commit.sha;
  }

  // GitHub Pages for the generated docs/ showcase. A Pages failure must not
  // fail the publish; it is reported alongside the result instead.
  let pages = null;
  if (options.pages) {
    try {
      pages = await enablePages({ apiBase, token, owner, repo, branch: effectiveBranch, path: '/docs', signal });
    } catch (err) {
      pages = { error: err instanceof GitHubError ? err.message : String((err && err.message) || err) };
    }
  }

  return {
    ok: true,
    result: {
      repo: {
        owner,
        name: repo,
        url: installUrl(owner, repo),
        branch: effectiveBranch,
        isPrivate: options.isPrivate,
      },
      commit: { sha: commitSha },
      pages,
      pagesUrl: options.pages ? pagesUrl(owner, repo) : null,
      files: files.size,
      updated: updateMode ? updatedFiles : null,
      totalBytes: p.totalBytes,
      plugins: p.entries.map((entry, index) => ({
        dir: p.pluginSummaries[index].dir,
        name: p.pluginSummaries[index].name,
        version: p.pluginSummaries[index].version,
        installSpec: installSpec(owner, repo, entry.dir),
        treeUrl: treeUrl(owner, repo, effectiveBranch, entry.dir),
      })),
    },
    warnings: [
      ...p.layoutWarnings,
      ...p.entries.flatMap((entry) => entry.report.warnings),
      ...account.warnings ?? [],
    ],
  };
}

// ---------------------------------------------------------------------------
// Push helpers
// ---------------------------------------------------------------------------

/**
 * Give an empty repository its first content through the contents API: one
 * PUT per file, the first carrying the publish message. Never rewrites
 * history — each file becomes its own commit.
 * @returns {Promise<string | null>} the sha of the last commit created
 */
async function pushWorkspaceViaContents({ apiBase, token, owner, repo, files, message, signal, onProgress }) {
  const sorted = [...files.keys()].sort();
  const total = sorted.length;
  let lastSha = null;
  for (let index = 0; index < total; index += 1) {
    const path = sorted[index];
    const data = await putFile({
      apiBase,
      token,
      owner,
      repo,
      path,
      content: files.get(path),
      message: index === 0 ? message : `Add ${path}`,
      signal,
    });
    if (data !== null && typeof data === 'object' && data.commit !== null && typeof data.commit.sha === 'string') {
      lastSha = data.commit.sha;
    }
    if (onProgress) onProgress(index + 1, total);
  }
  return lastSha;
}

/**
 * Refresh an existing repository in place: push every workspace file through
 * the contents API, skipping files whose content already matches the branch
 * and updating (or creating) the rest. History is never rewritten — each
 * changed file becomes its own commit on top of the current branch head.
 * Files the current selection does not carry are kept, so a workspace can
 * accumulate plugins across publishes.
 * @returns {Promise<{ lastSha: string | null, updated: number }>}
 */
async function refreshRepoViaContents({ apiBase, token, owner, repo, branch, files, signal, onProgress }) {
  const sorted = [...files.keys()].sort();
  const total = sorted.length;
  let lastSha = null;
  let updated = 0;
  for (let index = 0; index < total; index += 1) {
    const path = sorted[index];
    const content = files.get(path);
    const existingSha = await getContentSha({ apiBase, token, owner, repo, path, branch, signal });
    if (existingSha !== null && existingSha === gitBlobSha(content)) {
      if (onProgress) onProgress(index + 1, total);
      continue;
    }
    const data = await putFile({
      apiBase,
      token,
      owner,
      repo,
      path,
      content,
      message: existingSha !== null ? `Update ${path}` : `Add ${path}`,
      sha: existingSha,
      branch,
      signal,
    });
    if (data !== null && typeof data === 'object' && data.commit !== null && typeof data.commit.sha === 'string') {
      lastSha = data.commit.sha;
    }
    updated += 1;
    if (onProgress) onProgress(index + 1, total);
  }
  return { lastSha, updated };
}

/** Git blob object id (sha1) of a buffer — the value `git hash-object` reports. */
function gitBlobSha(content) {
  return createHash('sha1').update(`blob ${content.length}\u0000`).update(content).digest('hex');
}
