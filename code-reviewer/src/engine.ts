import * as fs from "fs";
import * as ts from "typescript";
import type { Finding, ReviewerConfig, RuleContext, Severity } from "./types";
import { ALL_RULES } from "./rules";
import { discoverFiles } from "./walker";

const SEVERITY_ORDER: Record<Severity, number> = { info: 1, warning: 2, error: 3 };

export interface ReviewResult {
  findings: Finding[];
  filesScanned: number;
  filesWithFindings: number;
  countsBySeverity: Record<Severity, number>;
  /** True when a finding at or above config.failOn exists. */
  failed: boolean;
}

/**
 * Run all enabled rules against every discovered file. Fully offline; no
 * network or external service calls are performed.
 */
export function review(projectRoot: string, config: ReviewerConfig): ReviewResult {
  const files = discoverFiles(projectRoot, config.include, config.exclude);
  const findings: Finding[] = [];
  const filesWith = new Set<string>();

  for (const filePath of files) {
    const text = fs.readFileSync(filePath, "utf8");
    const sourceFile = ts.createSourceFile(
      filePath,
      text,
      ts.ScriptTarget.Latest,
      /* setParentNodes */ true,
      ts.ScriptKind.TS
    );
    const ctx: RuleContext = { filePath, text, sourceFile, ts, config };

    for (const rule of ALL_RULES) {
      const override = config.rules[rule.meta.id];
      if (override?.enabled === false) continue;
      const severity: Severity = override?.severity ?? rule.meta.defaultSeverity;
      let raw: Omit<Finding, "severity">[];
      try {
        raw = rule.check(ctx);
      } catch (err) {
        // A rule failure must never abort the whole review.
        raw = [];
        process.stderr.write(
          `[pw-reviewer] rule ${rule.meta.id} failed on ${filePath}: ${(err as Error).message}\n`
        );
      }
      for (const f of raw) {
        findings.push({ ...f, severity });
        filesWith.add(filePath);
      }
    }
  }

  findings.sort(
    (a, b) =>
      a.filePath.localeCompare(b.filePath) ||
      a.line - b.line ||
      a.column - b.column
  );

  const countsBySeverity: Record<Severity, number> = { info: 0, warning: 0, error: 0 };
  for (const f of findings) countsBySeverity[f.severity]++;

  const threshold = SEVERITY_ORDER[config.failOn];
  const failed = findings.some((f) => SEVERITY_ORDER[f.severity] >= threshold);

  return {
    findings,
    filesScanned: files.length,
    filesWithFindings: filesWith.size,
    countsBySeverity,
    failed,
  };
}
