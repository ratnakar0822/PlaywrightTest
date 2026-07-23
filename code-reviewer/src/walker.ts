import * as fs from "fs";
import * as path from "path";

const ALWAYS_EXCLUDE = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  "coverage",
]);

/**
 * Convert a simple glob-like pattern into a RegExp.
 * Supports "**" (any path segments), "*" (any chars except /), and literals.
 */
function patternToRegExp(pattern: string): RegExp {
  const normalized = pattern.replace(/\\/g, "/");
  let re = "";
  let i = 0;
  while (i < normalized.length) {
    const c = normalized[i];
    if (c === "*") {
      if (normalized[i + 1] === "*") {
        re += ".*";
        i += 2;
        if (normalized[i] === "/") i += 1;
        continue;
      }
      re += "[^/]*";
      i += 1;
      continue;
    }
    if (".+?^${}()|[]\\".includes(c)) {
      re += "\\" + c;
    } else {
      re += c;
    }
    i += 1;
  }
  return new RegExp(re + "$");
}

function matchesAny(relPath: string, patterns: RegExp[]): boolean {
  return patterns.some((p) => p.test(relPath));
}

/**
 * Recursively discover .ts files under `root` matching include patterns and
 * not matching exclude patterns. Purely local filesystem traversal (offline).
 */
export function discoverFiles(
  root: string,
  include: string[],
  exclude: string[]
): string[] {
  const includeRes = include.map(patternToRegExp);
  const excludeRes = exclude.map(patternToRegExp);
  const results: string[] = [];

  const walk = (dir: string): void => {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      const rel = path.relative(root, full).replace(/\\/g, "/");
      if (entry.isDirectory()) {
        if (ALWAYS_EXCLUDE.has(entry.name)) continue;
        if (matchesAny(rel, excludeRes) || matchesAny(rel + "/", excludeRes)) continue;
        walk(full);
        continue;
      }
      if (!entry.isFile()) continue;
      if (!/\.(ts|mts|cts)$/.test(entry.name)) continue;
      if (/\.d\.ts$/.test(entry.name)) continue;
      if (matchesAny(rel, excludeRes)) continue;
      if (matchesAny(rel, includeRes)) results.push(full);
    }
  };

  walk(root);
  return results.sort();
}
