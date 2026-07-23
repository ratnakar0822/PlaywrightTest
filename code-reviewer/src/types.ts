/**
 * Core type definitions for the offline Playwright + TypeScript code reviewer.
 */

export type Severity = "error" | "warning" | "info";

/**
 * The "Type of Standard" a rule enforces. Shown verbatim in the report.
 */
export type StandardType =
  | "Reliability / Anti-Flakiness"
  | "Locator Strategy"
  | "Assertions"
  | "Test Structure & Isolation"
  | "Maintainability"
  | "Security"
  | "Configuration"
  | "TypeScript Quality"
  | "Naming Convention";

export interface RuleMeta {
  /** Stable identifier, e.g. "no-hard-wait". Used in config to toggle. */
  id: string;
  /** The Type of Standard column value. */
  standard: StandardType;
  /** Short human description of what the rule checks. */
  description: string;
  /** Default severity if the config does not override it. */
  defaultSeverity: Severity;
}

/**
 * A single finding produced by a rule against a file.
 */
export interface Finding {
  ruleId: string;
  standard: StandardType;
  /** Functional area within the file, e.g. "Waits", "Locators", "Test body". */
  area: string;
  severity: Severity;
  filePath: string;
  /** 1-based line number. */
  line: number;
  /** 1-based column number. */
  column: number;
  /** The offending source snippet (trimmed). */
  snippet: string;
  /** Actionable, specific remediation guidance. */
  suggestion: string;
}

export interface RuleContext {
  filePath: string;
  /** Full source text of the file. */
  text: string;
  /** Parsed TypeScript source file (AST root). */
  sourceFile: import("typescript").SourceFile;
  ts: typeof import("typescript");
  /** Effective reviewer configuration. */
  config: ReviewerConfig;
}

export interface Rule {
  meta: RuleMeta;
  /** Analyse a file and return zero or more findings. */
  check(ctx: RuleContext): Omit<Finding, "severity">[];
}

export interface RuleConfigEntry {
  enabled?: boolean;
  severity?: Severity;
}

export interface ReviewerConfig {
  /** Glob-like include patterns (simple: substring / * / ** supported). */
  include: string[];
  /** Patterns to exclude (node_modules, dist always excluded). */
  exclude: string[];
  /** Expected spec file naming regex source, e.g. "\\.(spec|test)\\.ts$". */
  specFilePattern: string;
  /** Max allowed statements in a single test body before flagging. */
  maxTestStatements: number;
  /** Per-rule overrides keyed by rule id. */
  rules: Record<string, RuleConfigEntry>;
  /** Fail (exit code 1) when a finding of this severity or higher is present. */
  failOn: Severity;
  /** Output report formats to generate. */
  reporters: ReporterName[];
  /** Directory for file-based reports (markdown/html/json). */
  outputDir: string;
}

export type ReporterName = "console" | "json" | "markdown" | "html";
