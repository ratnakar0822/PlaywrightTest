import * as fs from "fs";
import * as path from "path";
import { ReviewerConfig } from "./types";

export const DEFAULT_CONFIG: ReviewerConfig = {
  include: ["tests/**", "src/**", "e2e/**", "**/*.spec.ts", "**/*.test.ts"],
  exclude: ["node_modules/**", "dist/**", "build/**", "coverage/**", "playwright-report/**"],
  specFilePattern: "\\.(spec|test)\\.ts$",
  maxTestStatements: 25,
  failOn: "error",
  reporters: ["console", "markdown", "json"],
  outputDir: "pw-review-report",
  rules: {},
};

const CONFIG_FILENAMES = [
  "pw-reviewer.config.json",
  ".pw-reviewer.json",
  ".pwreviewerrc.json",
];

/**
 * Load configuration by merging the built-in defaults with an optional
 * JSON config file discovered (or supplied) relative to the project root.
 * Fully offline: only reads the local filesystem.
 */
export function loadConfig(projectRoot: string, explicitPath?: string): ReviewerConfig {
  let filePath: string | undefined;

  if (explicitPath) {
    filePath = path.isAbsolute(explicitPath)
      ? explicitPath
      : path.join(projectRoot, explicitPath);
    if (!fs.existsSync(filePath)) {
      throw new Error(`Config file not found: ${filePath}`);
    }
  } else {
    for (const name of CONFIG_FILENAMES) {
      const candidate = path.join(projectRoot, name);
      if (fs.existsSync(candidate)) {
        filePath = candidate;
        break;
      }
    }
  }

  if (!filePath) {
    return { ...DEFAULT_CONFIG };
  }

  const raw = fs.readFileSync(filePath, "utf8");
  let parsed: Partial<ReviewerConfig>;
  try {
    parsed = JSON.parse(raw) as Partial<ReviewerConfig>;
  } catch (err) {
    throw new Error(`Failed to parse config ${filePath}: ${(err as Error).message}`);
  }

  return {
    ...DEFAULT_CONFIG,
    ...parsed,
    rules: { ...DEFAULT_CONFIG.rules, ...(parsed.rules ?? {}) },
    include: parsed.include ?? DEFAULT_CONFIG.include,
    exclude: parsed.exclude ?? DEFAULT_CONFIG.exclude,
    reporters: parsed.reporters ?? DEFAULT_CONFIG.reporters,
  };
}
