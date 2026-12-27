/**
 * A dependency-free Standard Schema (https://standardschema.dev) object
 * validator for the plugin's Config.
 *
 * Cordis validates a plugin's `Config` through the vendor-neutral
 * `Config["~standard"].validate()` contract, so a hand-written schema keeps
 * this bundle free of runtime dependencies — a requirement for local
 * directory installs, where the linked package cannot resolve harness
 * packages or node_modules from the source directory.
 *
 * Each field is `{ type, default, ...type-specific options }`:
 * - `string`:      `{ type: 'string', pattern?, patternDescription? }`
 * - `string-list`: `{ type: 'string-list' }` — array of trimmed strings
 * - `absolute-path-list`: array of strings that must be absolute paths
 * - `url`:         `{ type: 'url', allowPath? }` — https URL, origin only
 *                  unless `allowPath`
 *
 * Unknown keys are dropped; issues carry `{ message, path }`.
 */

const STANDARD_VERSION = 1;
const VENDOR = 'dsh-plugin-publisher-v2';

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function checkString(field, raw, path, issues) {
  if (typeof raw !== 'string') {
    issues.push({ message: 'must be a string', path });
    return undefined;
  }
  const value = raw.trim();
  if (field.required && value === '') {
    issues.push({ message: 'must not be empty', path });
    return undefined;
  }
  if (field.pattern && value !== '' && !field.pattern.test(value)) {
    issues.push({ message: field.patternDescription || `must match ${field.pattern}`, path });
    return undefined;
  }
  return value;
}

function checkStringList(field, raw, path, issues) {
  if (!Array.isArray(raw)) {
    issues.push({ message: 'must be an array of strings', path });
    return undefined;
  }
  const value = [];
  raw.forEach((item, index) => {
    const itemPath = [...path, index];
    if (typeof item !== 'string') {
      issues.push({ message: 'must be a string', path: itemPath });
      return;
    }
    const trimmed = item.trim();
    if (trimmed === '') {
      issues.push({ message: 'must not be empty', path: itemPath });
      return;
    }
    value.push(trimmed);
  });
  return value;
}

function checkAbsolutePathList(field, raw, path, issues) {
  const value = checkStringList(field, raw, path, issues);
  if (value !== undefined) {
    value.forEach((item, index) => {
      if (!item.startsWith('/')) {
        issues.push({ message: 'must be an absolute path', path: [...path, index] });
      }
    });
  }
  return value;
}

function checkUrl(field, raw, path, issues) {
  if (typeof raw !== 'string' || raw.trim() === '') {
    issues.push({ message: 'must be a string', path });
    return undefined;
  }
  let parsed;
  try {
    parsed = new URL(raw.trim());
  } catch {
    issues.push({ message: 'must be a valid URL', path });
    return undefined;
  }
  if (parsed.protocol !== 'https:') {
    issues.push({ message: 'must be an https URL', path });
    return undefined;
  }
  if (!field.allowPath && (parsed.pathname !== '/' && parsed.pathname !== '')) {
    issues.push({ message: 'must not carry a path', path });
    return undefined;
  }
  return parsed.toString().replace(/\/$/, '');
}

const CHECKS = {
  string: checkString,
  'string-list': checkStringList,
  'absolute-path-list': checkAbsolutePathList,
  url: checkUrl,
};

/**
 * Build a Standard Schema object from field definitions.
 * @param {Record<string, { type: keyof typeof CHECKS, default: unknown } & Record<string, unknown>>} fields
 */
export function objectConfig(fields) {
  for (const [name, field] of Object.entries(fields)) {
    if (!Object.hasOwn(CHECKS, field.type)) {
      throw new TypeError(`config-schema: unknown field type for "${name}": ${field.type}`);
    }
  }
  return {
    '~standard': {
      version: STANDARD_VERSION,
      vendor: VENDOR,
      validate(input) {
        if (input === undefined || input === null) input = {};
        if (!isPlainObject(input)) {
          return { issues: [{ message: 'config must be an object', path: [] }] };
        }
        const issues = [];
        /** @type {Record<string, unknown>} */
        const value = {};
        for (const [name, field] of Object.entries(fields)) {
          const raw = input[name];
          if (raw === undefined) {
            value[name] = field.default;
            continue;
          }
          // Issues make the whole result invalid, so the per-field value is
          // only read when the schema reports none.
          value[name] = CHECKS[field.type](field, raw, [name], issues);
        }
        if (issues.length > 0) return { issues };
        return { value };
      },
    },
  };
}