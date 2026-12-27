/**
 * A minimal GitHub REST client for the publisher flow.
 *
 * Everything runs from the Host over Node's global fetch: the credential
 * never leaves the process, and no CORS or browser limits apply. The client
 * covers exactly what publishing needs:
 *
 * - credential verification and the device flow (github.com endpoints)
 * - repository creation for a user account or an organization
 * - the git data API (blobs, trees, commits, refs) to push the whole
 *   workspace as one commit on an empty repository
 * - the contents API to initialize an empty repository or refresh one in
 *   place, file by file
 * - GitHub Pages enablement for a branch folder
 *
 * Errors are `GitHubError`s with a user-facing message plus the HTTP status,
 * any GitHub `errors[]` details, and the rate-limit reset time when known.
 */

const DEFAULT_API_BASE = 'https://api.github.com';
const GITHUB_HOST = 'https://github.com';
const REQUEST_TIMEOUT_MS = 30_000;
const DEVICE_POLL_TIMEOUT_MS = 15_000;
const USER_AGENT = 'dsh-plugin-publisher-v2/2.0';

export class GitHubError extends Error {
  /**
   * @param {string} message
   * @param {{ status?: number, code?: string, errors?: unknown[], rateResetAt?: string | null }} [info]
   */
  constructor(message, info = {}) {
    super(message);
    this.name = 'GitHubError';
    this.status = info.status;
    this.code = info.code;
    this.errors = info.errors;
    this.rateResetAt = info.rateResetAt ?? null;
  }
}

/** Combine a caller signal with a per-request timeout. */
function withTimeout(outer, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error(`the request timed out after ${timeoutMs} ms`)), timeoutMs);
  const forward = () => controller.abort(outer?.reason);
  if (outer) {
    if (outer.aborted) forward();
    else outer.addEventListener('abort', forward, { once: true });
  }
  return {
    signal: controller.signal,
    done() {
      clearTimeout(timer);
      outer?.removeEventListener('abort', forward);
    },
  };
}

function headerNumber(headers, name) {
  const raw = headers.get(name);
  const value = raw === null ? Number.NaN : Number(raw);
  return Number.isFinite(value) ? value : null;
}

function rateInfo(headers) {
  return {
    limit: headerNumber(headers, 'x-ratelimit-limit'),
    remaining: headerNumber(headers, 'x-ratelimit-remaining'),
    reset: headerNumber(headers, 'x-ratelimit-reset'),
  };
}

function describeStatus(status, data) {
  if (status === 401) return 'GitHub rejected the credential (401): it is invalid, expired, or revoked';
  if (status === 403) return 'GitHub refused the request (403): the credential lacks the permission, or a limit applies';
  if (status === 404) return 'GitHub reported not found (404): the resource does not exist or is not visible to this credential';
  if (status === 422) return 'GitHub refused the request (422): the payload is invalid';
  return `GitHub request failed with status ${status}`;
}

/**
 * One REST call against the GitHub API (or github.com for the device flow).
 * @param {object} options
 * @param {string} [options.apiBase]
 * @param {'api' | 'github'} [options.host]
 * @param {string} [options.token]
 * @param {string} options.method
 * @param {string} options.path - absolute path below the base origin
 * @param {object} [options.body] - JSON body
 * @param {URLSearchParams} [options.form] - form body (device flow)
 * @param {AbortSignal} [options.signal]
 * @param {number} [options.timeoutMs]
 */
async function request({ apiBase = DEFAULT_API_BASE, host = 'api', token, method, path, body, form, signal, timeoutMs = REQUEST_TIMEOUT_MS }) {
  const base = (host === 'github' ? GITHUB_HOST : apiBase || DEFAULT_API_BASE).replace(/\/+$/, '');
  const headers = {
    accept: host === 'github' ? 'application/json' : 'application/vnd.github+json',
    'user-agent': USER_AGENT,
  };
  if (host === 'api') {
    headers['x-github-api-version'] = '2022-11-28';
    if (token) headers.authorization = `Bearer ${token}`;
  }
  let payload;
  if (form) {
    headers['content-type'] = 'application/x-www-form-urlencoded';
    payload = form.toString();
  } else if (body !== undefined) {
    headers['content-type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const guard = withTimeout(signal, timeoutMs);
  try {
    const response = await fetch(`${base}${path}`, { method, headers, body: payload, signal: guard.signal });
    const text = await response.text();
    let data = null;
    if (text !== '') {
      try {
        data = JSON.parse(text);
      } catch {
        data = null;
      }
    }
    const rate = rateInfo(response.headers);
    if (!response.ok) {
      let message = describeStatus(response.status, data);
      if (data !== null && typeof data === 'object' && typeof data.message === 'string' && data.message !== '') {
        message = `${message}: ${data.message}`;
      }
      if (response.status === 403 && rate.remaining === 0) {
        const reset = rate.reset !== null ? new Date(rate.reset * 1000).toISOString() : null;
        message = `GitHub rate limit reached (403).${reset ? ` Resets at ${reset}.` : ''}`;
      }
      // Endpoint context so any future GitHub failure self-identifies the call.
      message = `${message} [${method} ${path}]`;
      throw new GitHubError(message, {
        status: response.status,
        code: data !== null && typeof data === 'object' && typeof data.error === 'string' ? data.error : undefined,
        errors: data !== null && typeof data === 'object' ? data.errors : undefined,
        rateResetAt: rate.remaining === 0 && rate.reset !== null ? new Date(rate.reset * 1000).toISOString() : null,
      });
    }
    return { status: response.status, headers: response.headers, data, rate };
  } finally {
    guard.done();
  }
}

// ---------------------------------------------------------------------------
// Credential verification and the device flow
// ---------------------------------------------------------------------------

/**
 * Verify a pasted PAT or device-flow token and describe what it can do.
 * @returns {Promise<object>} account and credential details for the panel.
 */
export async function verifyToken({ apiBase, token, signal }) {
  const response = await request({ apiBase, method: 'GET', path: '/user', token, signal });
  const user = response.data;
  if (user === null || typeof user !== 'object' || typeof user.login !== 'string') {
    throw new GitHubError('GitHub returned an unexpected response for the credential');
  }
  const scopeHeader = response.headers.get('x-oauth-scopes');
  const scopes = typeof scopeHeader === 'string' && scopeHeader !== ''
    ? scopeHeader.split(',').map((item) => item.trim()).filter((item) => item !== '')
    : [];
  const kind = typeof token === 'string' && token.startsWith('github_pat_') ? 'fine-grained' : (scopes.length > 0 ? 'classic' : 'oauth');
  /** @type {string[]} */
  const warnings = [];
  if (kind === 'fine-grained') {
    warnings.push('Fine-grained tokens vary in capability; creating a repository and enabling Pages may be refused unless the token grants them.');
  }
  if (kind === 'classic') {
    if (!scopes.includes('repo') && !scopes.includes('public_repo')) {
      warnings.push('The token has no "repo" scope, so repository creation will fail. Create a token with the "repo" scope.');
    } else if (!scopes.includes('repo')) {
      warnings.push('The token only has "public_repo": repositories and Pages must be public.');
    }
  }
  return {
    ok: true,
    kind,
    account: { login: user.login, name: typeof user.name === 'string' && user.name !== '' ? user.name : user.login, type: user.type },
    scopes,
    warnings,
    rate: response.rate,
  };
}

/**
 * Start a GitHub device flow: returns the one-time code the human enters.
 * Requires the OAuth App client id from the plugin configuration.
 */
export async function startDeviceFlow({ clientId, scopes, signal }) {
  if (clientId === '') throw new GitHubError('the device flow is not configured: set deviceFlowClientId in the plugin config to your OAuth App client id');
  const form = new URLSearchParams({ client_id: clientId, scope: (scopes.length > 0 ? scopes : ['repo']).join(' ') });
  const response = await request({
    host: 'github',
    method: 'POST',
    path: '/login/device/code',
    form,
    signal,
    timeoutMs: DEVICE_POLL_TIMEOUT_MS,
  });
  const data = response.data;
  if (data === null || typeof data.device_code !== 'string' || typeof data.user_code !== 'string') {
    throw new GitHubError('GitHub returned an unexpected device-flow response');
  }
  return {
    deviceCode: data.device_code,
    userCode: data.user_code,
    verificationUri: typeof data.verification_uri === 'string' ? data.verification_uri : 'https://github.com/login/device',
    expiresIn: typeof data.expires_in === 'number' ? data.expires_in : 900,
    interval: typeof data.interval === 'number' && data.interval > 0 ? data.interval : 5,
  };
}

/**
 * Poll the device-flow token endpoint once. The panel drives the cadence so
 * it can show progress and honor `slow_down`.
 * @returns {Promise<{ status: string, token?: string, scope?: string, interval?: number, message?: string }>}
 */
export async function pollDeviceFlow({ clientId, deviceCode, signal }) {
  const form = new URLSearchParams({
    client_id: clientId,
    device_code: deviceCode,
    grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
  });
  let response;
  try {
    response = await request({
      host: 'github',
      method: 'POST',
      path: '/login/oauth/access_token',
      form,
      signal,
      timeoutMs: DEVICE_POLL_TIMEOUT_MS,
    });
  } catch (err) {
    // The device endpoints answer some pending/expired polls with a non-2xx
    // status whose body still carries the error code; treat those as normal
    // poll outcomes instead of failures.
    if (err instanceof GitHubError && (err.code === 'authorization_pending' || err.code === 'expired_token')) {
      return { status: err.code === 'expired_token' ? 'expired' : 'pending' };
    }
    throw err;
  }
  const data = response.data;
  if (data !== null && typeof data === 'object' && typeof data.access_token === 'string') {
    return { status: 'authorized', token: data.access_token, scope: typeof data.scope === 'string' ? data.scope : '' };
  }
  const code = data !== null && typeof data === 'object' && typeof data.error === 'string' ? data.error : 'unknown';
  const message = data !== null && typeof data === 'object' && typeof data.error_description === 'string' ? data.error_description : undefined;
  if (code === 'authorization_pending') return { status: 'pending' };
  // Per the device-flow spec the caller raises its cadence by 5 seconds.
  if (code === 'slow_down') return { status: 'slow_down' };
  if (code === 'expired_token') return { status: 'expired', message };
  if (code === 'access_denied') return { status: 'denied', message };
  return { status: 'error', message: message || `GitHub device flow error: ${code}` };
}

// ---------------------------------------------------------------------------
// Repository
// ---------------------------------------------------------------------------

/** @returns {Promise<object | null>} the repository object, or null when absent. */
export async function getRepo({ apiBase, token, owner, repo, signal }) {
  try {
    const response = await request({ apiBase, method: 'GET', path: `/repos/${owner}/${repo}`, token, signal });
    return response.data;
  } catch (err) {
    if (err instanceof GitHubError && err.status === 404) return null;
    throw err;
  }
}

/**
 * State of a branch ref in the repository:
 * - "exists"  the ref is present.
 * - "missing" the repository has commits but lacks this branch (404).
 * - "empty"   the repository has no commits at all. GitHub answers *every*
 *             git-database call on such a repository with 409 "Git Repository
 *             is empty", so the git data API cannot be used to push its first
 *             content; the contents API must be used instead.
 * @returns {Promise<'exists' | 'missing' | 'empty'>}
 */
export async function branchState({ apiBase, token, owner, repo, branch, signal }) {
  try {
    await request({ apiBase, method: 'GET', path: `/repos/${owner}/${repo}/git/ref/heads/${branch}`, token, signal });
    return 'exists';
  } catch (err) {
    if (err instanceof GitHubError) {
      if (err.status === 404) return 'missing';
      if (err.status === 409) return 'empty';
    }
    throw err;
  }
}

/** Whether the branch ref already exists. */
export async function branchRefExists({ apiBase, token, owner, repo, branch, signal }) {
  return (await branchState({ apiBase, token, owner, repo, branch, signal })) === 'exists';
}

/**
 * Create the repository. `owner` equal to the authenticated login creates a
 * user repository; otherwise the organization endpoint is used.
 */
export async function createRepo({ apiBase, token, owner, selfOwner, name, description, isPrivate, signal }) {
  const path = owner === selfOwner ? '/user/repos' : `/orgs/${owner}/repos`;
  const body = {
    name,
    description: description === '' ? undefined : description,
    private: isPrivate === true,
    has_issues: true,
    has_wiki: false,
    has_projects: false,
    has_downloads: false,
    auto_init: false,
  };
  const response = await request({ apiBase, method: 'POST', path, token, body, signal });
  return response.data;
}

// ---------------------------------------------------------------------------
// Git data API: one commit carrying the whole folder
// ---------------------------------------------------------------------------

async function createBlob({ apiBase, token, owner, repo, content, signal }) {
  const response = await request({
    apiBase,
    method: 'POST',
    path: `/repos/${owner}/${repo}/git/blobs`,
    token,
    body: { content: content.toString('base64'), encoding: 'base64' },
    signal,
  });
  if (response.data === null || typeof response.data.sha !== 'string') {
    throw new GitHubError('GitHub returned an unexpected response for a blob');
  }
  return response.data.sha;
}

async function createTree({ apiBase, token, owner, repo, entries, signal }) {
  const response = await request({
    apiBase,
    method: 'POST',
    path: `/repos/${owner}/${repo}/git/trees`,
    token,
    body: { tree: entries },
    signal,
  });
  if (response.data === null || typeof response.data.sha !== 'string') {
    throw new GitHubError('GitHub returned an unexpected response for a tree');
  }
  if (response.data.truncated === true) {
    throw new GitHubError('GitHub truncated the tree; the folder is too large to publish in one commit');
  }
  return response.data.sha;
}

/**
 * Upload a nested map of paths to buffers as git trees, bottom-up, and
 * return the root tree sha. Intermediate directories become tree objects;
 * files become blobs.
 * @param {object} params
 * @param {Map<string, Buffer>} params.files - relative path to content
 */
export async function uploadTree({ apiBase, token, owner, repo, files, signal, onProgress }) {
  /** @type {Record<string, unknown>} */
  const nested = {};
  const sortedPaths = [...files.keys()].sort();
  for (const rel of sortedPaths) {
    const parts = rel.split('/');
    let node = nested;
    for (let i = 0; i < parts.length - 1; i += 1) {
      if (typeof node[parts[i]] !== 'object' || node[parts[i]] === null || Buffer.isBuffer(node[parts[i]])) {
        node[parts[i]] = {};
      }
      node = /** @type {Record<string, unknown>} */ (node[parts[i]]);
    }
    node[parts[parts.length - 1]] = files.get(rel);
  }

  let uploaded = 0;
  const total = files.size;
  async function upload(node) {
    /** @type {Array<{ path: string, mode: string, type: string, sha: string }>} */
    const entries = [];
    for (const [name, child] of Object.entries(node)) {
      if (Buffer.isBuffer(child)) continue;
      const sha = await upload(/** @type {Record<string, unknown>} */ (child));
      entries.push({ path: name, mode: '040000', type: 'tree', sha });
    }
    for (const [name, child] of Object.entries(node)) {
      if (!Buffer.isBuffer(child)) continue;
      const sha = await createBlob({ apiBase, token, owner, repo, content: child, signal });
      entries.push({ path: name, mode: '100644', type: 'blob', sha });
      uploaded += 1;
      if (onProgress) onProgress(uploaded, total);
    }
    if (entries.length === 0) throw new GitHubError('nothing to upload: the file list is empty');
    return createTree({ apiBase, token, owner, repo, entries, signal });
  }
  return upload(nested);
}

export async function createCommit({ apiBase, token, owner, repo, message, tree, signal }) {
  const response = await request({
    apiBase,
    method: 'POST',
    path: `/repos/${owner}/${repo}/git/commits`,
    token,
    body: { message, tree },
    signal,
  });
  if (response.data === null || typeof response.data.sha !== 'string') {
    throw new GitHubError('GitHub returned an unexpected response for a commit');
  }
  return response.data;
}

export async function createRef({ apiBase, token, owner, repo, branch, sha, signal }) {
  const response = await request({
    apiBase,
    method: 'POST',
    path: `/repos/${owner}/${repo}/git/refs`,
    token,
    body: { ref: `refs/heads/${branch}`, sha },
    signal,
  });
  return response.data;
}

// ---------------------------------------------------------------------------
// Contents API: the only way to give an empty repository its first content
// ---------------------------------------------------------------------------

/**
 * Read the blob sha of one file through the contents API, or null when the
 * file does not exist on `branch`. Lets the publisher tell "create" from
 * "update" when refreshing an existing repository in place.
 * @returns {Promise<string | null>}
 */
export async function getContentSha({ apiBase, token, owner, repo, path, branch, signal }) {
  const encodedPath = path.split('/').map(encodeURIComponent).join('/');
  const query = typeof branch === 'string' && branch !== '' ? `?ref=${encodeURIComponent(branch)}` : '';
  try {
    const response = await request({
      apiBase,
      method: 'GET',
      path: `/repos/${owner}/${repo}/contents/${encodedPath}${query}`,
      token,
      signal,
    });
    const data = response.data;
    if (data !== null && typeof data === 'object' && !Array.isArray(data) && typeof data.sha === 'string') {
      return data.sha;
    }
    return null;
  } catch (err) {
    if (err instanceof GitHubError && err.status === 404) return null;
    throw err;
  }
}

/**
 * Create or update one file through the contents API. Unlike the git data API
 * this works on an empty repository: the first call initializes the repository
 * and creates its default branch. `content` is a Buffer. Pass `sha` (the blob
 * sha of the file already on the branch) to update it, and `branch` to target
 * a specific branch instead of the repository default.
 * @returns {Promise<object | null>} the API response (carries `commit.sha`)
 */
export async function putFile({ apiBase, token, owner, repo, path, content, message, sha, branch, signal }) {
  const encodedPath = path.split('/').map(encodeURIComponent).join('/');
  /** @type {Record<string, unknown>} */
  const body = { message, content: content.toString('base64') };
  if (typeof sha === 'string' && sha !== '') body.sha = sha;
  if (typeof branch === 'string' && branch !== '') body.branch = branch;
  const response = await request({
    apiBase,
    method: 'PUT',
    path: `/repos/${owner}/${repo}/contents/${encodedPath}`,
    token,
    body,
    signal,
  });
  return response.data;
}

// ---------------------------------------------------------------------------
// GitHub Pages
// ---------------------------------------------------------------------------

/**
 * Enable Pages for `branch` + `path` (for example `/docs`) and report the
 * site. The first build takes a few minutes; the URL is stable regardless.
 * @returns {Promise<{ url: string | null, htmlUrl: string | null, status: string | null }>}
 */
export async function enablePages({ apiBase, token, owner, repo, branch, path, signal }) {
  const body = { source: { branch, path }, build_type: 'legacy' };
  try {
    await request({ apiBase, method: 'POST', path: `/repos/${owner}/${repo}/pages`, token, body, signal });
  } catch (err) {
    if (err instanceof GitHubError && err.status === 409) {
      // Pages already enabled: fall through and read the current state.
    } else if (err instanceof GitHubError && err.status === 422) {
      // Some API versions reject the explicit build type; retry without it.
      await request({ apiBase, method: 'POST', path: `/repos/${owner}/${repo}/pages`, token, body: { source: { branch, path } }, signal });
    } else {
      throw err;
    }
  }
  try {
    const response = await request({ apiBase, method: 'GET', path: `/repos/${owner}/${repo}/pages`, token, signal });
    const data = response.data;
    return {
      url: data !== null && typeof data.url === 'string' ? data.url : null,
      htmlUrl: data !== null && typeof data.html_url === 'string' ? data.html_url : null,
      status: data !== null && typeof data.status === 'string' ? data.status : null,
    };
  } catch (err) {
    if (err instanceof GitHubError && err.status === 404) {
      // The site record appears shortly after enablement; the URL is known.
      return { url: `https://${owner}.github.io/${repo}/`, htmlUrl: `https://github.com/${owner}/${repo}/settings/pages`, status: null };
    }
    throw err;
  }
}