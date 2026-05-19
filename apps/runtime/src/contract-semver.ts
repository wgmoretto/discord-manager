/**
 * Minimal semver-range check for plugin manifest contract fields.
 * Supports only the shapes allowed by PluginManifestSchema: `X.Y.Z` (exact)
 * and `^X.Y.Z` (compatible with X). Pre-release tags are not supported in the
 * range — they cannot appear in plugin manifests.
 */
const VERSION_RE = /^(\d+)\.(\d+)\.(\d+)$/;
const RANGE_RE = /^(\^?)(\d+)\.(\d+)\.(\d+)$/;

interface ParsedVersion {
  readonly major: number;
  readonly minor: number;
  readonly patch: number;
}

function parseVersion(v: string): ParsedVersion | null {
  const stripped = v.split('-')[0] ?? v;
  const m = VERSION_RE.exec(stripped);
  if (!m) return null;
  return {
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
  };
}

export interface RangeCheckResult {
  readonly ok: boolean;
  readonly reason?: string;
}

export function contractSatisfies(range: string, version: string): RangeCheckResult {
  const m = RANGE_RE.exec(range);
  if (!m) return { ok: false, reason: `invalid contract range "${range}"` };
  const caret = m[1] === '^';
  const want: ParsedVersion = {
    major: Number(m[2]),
    minor: Number(m[3]),
    patch: Number(m[4]),
  };
  const got = parseVersion(version);
  if (!got) return { ok: false, reason: `invalid runtime version "${version}"` };
  if (caret) {
    if (got.major !== want.major) {
      return {
        ok: false,
        reason: `major mismatch: plugin requires ^${want.major}.x, runtime is ${got.major}.x`,
      };
    }
    if (got.minor < want.minor) {
      return {
        ok: false,
        reason: `minor too low: plugin requires >=${want.major}.${want.minor}.0, runtime is ${version}`,
      };
    }
    if (got.minor === want.minor && got.patch < want.patch) {
      return {
        ok: false,
        reason: `patch too low: plugin requires >=${version}`,
      };
    }
    return { ok: true };
  }
  if (got.major === want.major && got.minor === want.minor && got.patch === want.patch) {
    return { ok: true };
  }
  return {
    ok: false,
    reason: `exact mismatch: plugin requires ${range}, runtime is ${version}`,
  };
}
