/**
 * Local plugin-folder discovery and DeepSeek Harness bundle compliance (v2).
 *
 * A publishable folder is a DSH bundle: a `package.json` declaring
 * `dsh.bundle.patch` pointing at a Loader patch with `insert` rows, plus the
 * runtime files it exports (host entry, optional web client, locales, icon).
 * The checks here mirror the conventions the Plugin Manager and the Loader
 * enforce, so every selected folder can be published into one pnpm-workspace
 * repository under plugins/<folder>/ and still install through the GitHub
 * repository URL with a `#path:` subdirectory spec.
 *
 * Everything is read-only; publishing itself lives in publisher.js.
 */

import { readdir, readFile, stat } from 'node:fs/promises';
import { isAbsolute, join, dirname } from 'node:path';

/** Refuse to read a manifest larger than this. */
const MAX_MANIFEST_BYTES = 256 * 1024;
/** Cap one scan page so a huge root cannot stall the panel. */
const MAX_SCAN_ENTRIES = 500;
/** Cap one directory listing. */
const MAX_LIST_ENTRIES = 1000;
/** Skip files larger than this when collecting the repository payload. */
const MAX_FILE_BYTES = 10 * 1024 * 1024;
/** npm package name, the form the profile manifest and pnpm accept. */
const PACKAGE_NAME = /^(?:@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*$/;
/** Loose semver: major.minor.patch with an optional prerelease/build tail. */
const VERSION = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/;

/** @returns {string} the error message when `dir` is not an absolute existing directory. */
export function directoryProblem(dir) {
  if (typeof dir !== 'string' || dir.trim() === '') return 'a folder path is required';
  if (!isAbsolute(dir)) return 'the folder path must be absolute';
  return null;
}

/**
 * Match one npm-`files` pattern against a relative path.
 * `*` stays inside a segment, `**` spans segments, and a pattern that names
 * a directory covers everything under it.
 */
export function patternMatches(pattern, relPath) {
  const normalized = pattern.trim().replace(/^\.\//, '').replace(/\/+$/, '');
  if (normalized === '') return false;
  const segments = normalized.split('/');
  let source;
  if (segments[segments.length - 1] === '**') {
    // A trailing "**" covers everything below the prefix, at any depth.
    const head = segments.slice(0, -1).map((segment) => segmentToRegExp(segment)).join('/');
    source = head === '' ? '.*' : `${head}/.*`;
  } else {
    source = segments.map((segment) => segmentToRegExp(segment)).join('/');
  }
  const matcher = new RegExp(`^(?:${source})$`);
  if (matcher.test(relPath)) return true;
  const parts = relPath.split('/');
  for (let i = 1; i < parts.length; i += 1) {
    if (matcher.test(parts.slice(0, i).join('/'))) return true;
  }
  return false;
}

function segmentToRegExp(segment) {
  if (segment === '**') return '(?:[^/]+/)*';
  return segment.split('*').map(escapeRegExp).join('[^/]*');
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Read and parse a folder's package.json, or throw with a reason. */
export async function readManifest(dir) {
  const file = join(dir, 'package.json');
  let info;
  try {
    info = await stat(file);
  } catch {
    throw new Error('no package.json in the folder');
  }
  if (!info.isFile()) throw new Error('package.json is not a regular file');
  if (info.size > MAX_MANIFEST_BYTES) throw new Error(`package.json is larger than ${MAX_MANIFEST_BYTES} bytes`);
  let parsed;
  try {
    parsed = JSON.parse(await readFile(file, 'utf8'));
  } catch (err) {
    throw new Error(`package.json is not valid JSON: ${err.message}`);
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('package.json must contain a JSON object');
  }
  return parsed;
}

/** Walk a folder once, listing regular files with their sizes. */
async function walkFiles(pkgDir) {
  /** @type {Array<{ rel: string, size: number }>} */
  const found = [];
  async function walk(relDir) {
    const entries = await readdir(join(pkgDir, relDir), { withFileTypes: true });
    for (const entry of entries) {
      const name = entry.name;
      if (name === '.git' || name === 'node_modules') continue;
      const rel = relDir === '' ? name : `${relDir}/${name}`;
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) {
        await walk(rel);
        continue;
      }
      if (!entry.isFile()) continue;
      const info = await stat(join(pkgDir, rel));
      found.push({ rel, size: info.size });
    }
  }
  await walk('');
  return found;
}

/**
 * Collect the files a repository should carry: `package.json` plus every
 * walked file matching the manifest's `files` patterns.
 * @returns {Promise<{ files: Map<string, Buffer>, skipped: Array<{ path: string, reason: string }>, totalBytes: number }>}
 */
export async function collectPluginFiles(pkgDir, filesGlobs) {
  const patterns = Array.isArray(filesGlobs)
    ? filesGlobs.filter((item) => typeof item === 'string' && item.trim() !== '')
    : [];
  const walked = await walkFiles(pkgDir);
  /** @type {Map<string, Buffer>} */
  const files = new Map();
  /** @type {Array<{ path: string, reason: string }>} */
  const skipped = [];
  let totalBytes = 0;
  for (const { rel, size } of walked) {
    if (rel === 'package.json') {
      files.set(rel, await readFile(join(pkgDir, rel)));
      totalBytes += size;
      continue;
    }
    if (!patterns.some((pattern) => patternMatches(pattern, rel))) {
      skipped.push({ path: rel, reason: 'not listed in package.json "files"' });
      continue;
    }
    if (size > MAX_FILE_BYTES) {
      skipped.push({ path: rel, reason: `larger than ${MAX_FILE_BYTES} bytes` });
      continue;
    }
    files.set(rel, await readFile(join(pkgDir, rel)));
    totalBytes += size;
  }
  return { files, skipped, totalBytes };
}

/** @returns {boolean} whether a manifest looks like a game plugin. */
export function gameHintOf(pkg) {
  if (pkg.dsh !== null && typeof pkg.dsh === 'object' && pkg.dsh.game === true) return true;
  return Array.isArray(pkg.keywords) && pkg.keywords.some((keyword) => typeof keyword === 'string' && /game/i.test(keyword));
}

/**
 * Inspect one folder and report whether it complies with the DeepSeek
 * Harness bundle conventions, plus what a published repository should use.
 * @returns {Promise<object>} the report consumed by the panel and the tool.
 */
export async function inspectFolder(dir) {
  /** @type {string[]} */
  const errors = [];
  /** @type {string[]} */
  const warnings = [];
  const problem = directoryProblem(dir);
  if (problem) {
    return { ok: false, errors: [problem], warnings: [], meta: null, suggestion: null, files: null };
  }
  let info;
  try {
    info = await stat(dir);
  } catch {
    return { ok: false, errors: [`the folder does not exist: ${dir}`], warnings: [], meta: null, suggestion: null, files: null };
  }
  if (!info.isDirectory()) {
    return { ok: false, errors: ['the path is not a folder'], warnings: [], meta: null, suggestion: null, files: null };
  }

  let pkg;
  try {
    pkg = await readManifest(dir);
  } catch (err) {
    return { ok: false, errors: [err.message], warnings: [], meta: null, suggestion: null, files: null };
  }

  const manifest = /** @type {Record<string, any>} */ (pkg);
  const name = typeof manifest.name === 'string' ? manifest.name : '';
  const version = typeof manifest.version === 'string' ? manifest.version : '';
  if (name === '' || !PACKAGE_NAME.test(name)) errors.push(`package.json "name" is missing or not a valid package name: ${name || '(empty)'}`);
  if (!VERSION.test(version)) errors.push(`package.json "version" is missing or not a valid version: ${version || '(empty)'}`);

  const dsh = manifest.dsh !== null && typeof manifest.dsh === 'object' ? manifest.dsh : null;
  const bundle = dsh !== null && typeof dsh.bundle === 'object' && dsh.bundle !== null ? dsh.bundle : null;
  const patchRel = bundle !== null && typeof bundle.patch === 'string' ? bundle.patch : '';
  if (patchRel === '') {
    errors.push('package.json must declare dsh.bundle.patch pointing at the Loader patch file');
  } else {
    const patchPath = join(dir, patchRel);
    let patchText = '';
    try {
      patchText = await readFile(patchPath, 'utf8');
    } catch {
      errors.push(`dsh.bundle.patch names a file that does not exist: ${patchRel}`);
    }
    if (patchText !== '') {
      if (!/^\s*-\s*insert:/m.test(patchText) && !/^\s*insert:/m.test(patchText)) {
        errors.push(`the patch file must be a Loader patch with an "insert" section: ${patchRel}`);
      }
      if (/\t/.test(patchText)) warnings.push(`the patch file uses tab indentation; YAML prefers spaces: ${patchRel}`);
    }
  }

  const client = dsh !== null && dsh.client !== null && typeof dsh.client === 'object' ? dsh.client : null;
  const exports = manifest.exports !== null && typeof manifest.exports === 'object' ? manifest.exports : null;
  const hostEntry = exports !== null && typeof exports['.'] === 'string' ? exports['.'] : '';
  if (hostEntry === '' || !hostEntry.startsWith('./')) {
    errors.push('package.json must export "." as the Host entry module');
  } else {
    try {
      await stat(join(dir, hostEntry.slice(2)));
    } catch {
      errors.push(`the Host entry does not exist: ${hostEntry}`);
    }
  }
  if (client !== null) {
    const clientEntry = exports !== null && typeof exports['./client'] === 'string' ? exports['./client'] : '';
    if (clientEntry === '' || !clientEntry.startsWith('./')) {
      errors.push('a dsh.client bundle must export "./client" as the web module');
    } else {
      try {
        await stat(join(dir, clientEntry.slice(2)));
      } catch {
        errors.push(`the web client module does not exist: ${clientEntry}`);
      }
    }
    if (client.platform !== undefined && client.platform !== 'web') {
      warnings.push(`dsh.client.platform is "${client.platform}"; this publisher targets the web platform`);
    }
  }

  // ESM sources require "type": "module" for the Loader to import them.
  if (manifest.type !== 'module') {
    for (const entry of [hostEntry, client !== null && exports ? exports['./client'] : undefined]) {
      if (typeof entry !== 'string' || !entry.startsWith('./')) continue;
      try {
        const head = (await readFile(join(dir, entry.slice(2)), 'utf8')).slice(0, 4096);
        if (/^\s*(?:import|export)\s/m.test(head)) {
          errors.push(`${entry} uses ESM syntax but package.json "type" is not "module"`);
          break;
        }
      } catch {
        // The existence check above already reports a missing file.
      }
    }
  }

  const filesGlobs = Array.isArray(manifest.files) ? manifest.files : null;
  let collected = null;
  if (filesGlobs === null) {
    errors.push('package.json must declare a "files" array listing the bundle runtime files');
  } else {
    collected = await collectPluginFiles(dir, filesGlobs);
    for (const pattern of filesGlobs) {
      if (typeof pattern !== 'string' || pattern.trim() === '') continue;
      const hit = collected.files.has(pattern.trim())
        || [...collected.files.keys()].some((rel) => patternMatches(pattern, rel));
      if (!hit) warnings.push(`the "files" pattern matches nothing in the folder: ${pattern}`);
    }
  }

  // Display resources: locales and icon feed the Plugin Manager inventory.
  let localeFiles = [];
  try {
    localeFiles = (await readdir(join(dir, 'locale'))).filter((file) => file.endsWith('.json'));
  } catch {
    // Reported below.
  }
  if (localeFiles.length === 0) warnings.push('no locale/*.json files; the inventory falls back to the package name');
  const iconRel = exports !== null && typeof exports['./icon'] === 'string'
    ? exports['./icon'].slice(2)
    : (typeof manifest.icon === 'string' ? manifest.icon.replace(/^\.\//, '') : '');
  if (iconRel === '') {
    warnings.push('no icon exported; the panel uses default artwork');
  } else {
    try {
      await stat(join(dir, iconRel));
    } catch {
      warnings.push(`the exported icon does not exist: ${iconRel}`);
    }
  }

  let hasReadme = false;
  try {
    await stat(join(dir, 'README.md'));
    hasReadme = true;
  } catch {
    warnings.push('no README.md; the publisher can generate one with install instructions');
  }
  let hasLicense = false;
  try {
    const rootEntries = await readdir(dir);
    hasLicense = rootEntries.some((file) => /^(LICENSE|LICENCE|COPYING)(\..+)?$/i.test(file));
  } catch {
    // Unreadable root: the manifest checks already reported the problem.
  }
  if (!hasLicense) warnings.push('no LICENSE file; the publisher can add one');

  // Locale metadata quality (warning only): the inventory shows meta.title.
  if (localeFiles.includes('en.json')) {
    try {
      const meta = JSON.parse(await readFile(join(dir, 'locale', 'en.json'), 'utf8'));
      const metaTitle = meta !== null && typeof meta === 'object' && meta.meta !== null ? meta.meta.title : undefined;
      if (typeof metaTitle !== 'string' || metaTitle.trim() === '') {
        warnings.push('locale/en.json has no meta.title; the inventory falls back to the package name');
      }
    } catch {
      warnings.push('locale/en.json is not valid JSON');
    }
  }

  const gameHint = gameHintOf(manifest);
  const description = typeof manifest.description === 'string' ? manifest.description.trim() : '';
  const report = {
    ok: errors.length === 0,
    errors,
    warnings,
    meta: {
      dir,
      name,
      version,
      description,
      type: manifest.type === 'module' ? 'module' : 'commonjs',
      hasClient: client !== null,
      gameHint,
      hasReadme,
      hasLicense,
    },
    suggestion: {
      description,
      isGame: gameHint,
    },
    files: collected === null
      ? null
      : {
          count: collected.files.size,
          bytes: collected.totalBytes,
          skipped: collected.skipped,
        },
  };
  return report;
}

/**
 * List the plugin-looking subfolders of a scan root.
 * @returns {Promise<{ root: string, entries: object[], truncated: boolean }>}
 */
export async function scanRoot(root) {
  const problem = directoryProblem(root);
  if (problem) throw new Error(problem);
  let info;
  try {
    info = await stat(root);
  } catch {
    throw new Error(`the scan root does not exist: ${root}`);
  }
  if (!info.isDirectory()) throw new Error(`the scan root is not a folder: ${root}`);
  const resolved = root.replace(/\/+$/, '') || '/';
  const dirents = await readdir(resolved, { withFileTypes: true });
  const entries = [];
  let truncated = false;
  for (const dirent of dirents) {
    if (!dirent.isDirectory() && !dirent.isSymbolicLink()) continue;
    if (dirent.name.startsWith('.') || dirent.name === 'node_modules') continue;
    if (entries.length >= MAX_SCAN_ENTRIES) {
      truncated = true;
      break;
    }
    const path = join(resolved, dirent.name);
    const entry = { name: dirent.name, path, packageName: null, version: null, bundle: false, gameHint: false, issue: null };
    try {
      const pkg = await readManifest(path);
      entry.packageName = typeof pkg.name === 'string' ? pkg.name : null;
      entry.version = typeof pkg.version === 'string' ? pkg.version : null;
      const dsh = pkg.dsh !== null && typeof pkg.dsh === 'object' ? pkg.dsh : null;
      entry.bundle = dsh !== null && dsh.bundle !== null && typeof dsh.bundle === 'object' && typeof dsh.bundle.patch === 'string';
      entry.gameHint = gameHintOf(pkg);
    } catch (err) {
      entry.issue = err.message;
    }
    entries.push(entry);
  }
  entries.sort((a, b) => {
    if (a.bundle !== b.bundle) return a.bundle ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
  return { root: resolved, entries, truncated };
}

/**
 * List one directory for the folder browser: subfolders only, plus the
 * parent path for navigation.
 * @returns {Promise<{ path: string, parent: string | null, entries: Array<{ name: string, path: string, symlink: boolean }>, truncated: boolean }>}
 */
export async function listDirectory(dir) {
  const problem = directoryProblem(dir);
  if (problem) throw new Error(problem);
  let info;
  try {
    info = await stat(dir);
  } catch {
    throw new Error(`the folder does not exist: ${dir}`);
  }
  if (!info.isDirectory()) throw new Error(`the path is not a folder: ${dir}`);
  const resolved = dir.replace(/\/+$/, '') || '/';
  const dirents = await readdir(resolved, { withFileTypes: true });
  /** @type {Array<{ name: string, path: string, symlink: boolean }>} */
  const entries = [];
  let truncated = false;
  for (const dirent of dirents) {
    const symlink = dirent.isSymbolicLink();
    if (!dirent.isDirectory() && !symlink) continue;
    if (dirent.name === 'node_modules') continue;
    if (entries.length >= MAX_LIST_ENTRIES) {
      truncated = true;
      break;
    }
    if (symlink) {
      try {
        const target = await stat(join(resolved, dirent.name));
        if (!target.isDirectory()) continue;
      } catch {
        continue;
      }
    }
    entries.push({ name: dirent.name, path: join(resolved, dirent.name), symlink });
  }
  entries.sort((a, b) => a.name.localeCompare(b.name));
  const parent = resolved === '/' ? null : dirname(resolved);
  return { path: resolved, parent, entries, truncated };
}