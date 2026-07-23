import * as fs from "fs";
import * as path from "path";
import type { ReporterName, Severity } from "../types";
import type { ReviewResult } from "../engine";

const SEV_LABEL: Record<Severity, string> = {
  error: "ERROR",
  warning: "WARN ",
  info: "INFO ",
};

const COLOR: Record<Severity, string> = {
  error: "\x1b[31m",
  warning: "\x1b[33m",
  info: "\x1b[36m",
};
const RESET = "\x1b[0m";
const BOLD = "\x1b[1m";
const DIM = "\x1b[2m";

function relative(root: string, filePath: string): string {
  return path.relative(root, filePath).replace(/\\/g, "/") || filePath;
}

/* ------------------------------ Console ------------------------------ */

export function consoleReport(result: ReviewResult, root: string, useColor: boolean): string {
  const c = (s: string, sev: Severity) => (useColor ? COLOR[sev] + s + RESET : s);
  const bold = (s: string) => (useColor ? BOLD + s + RESET : s);
  const dim = (s: string) => (useColor ? DIM + s + RESET : s);
  const lines: string[] = [];

  lines.push(bold("Playwright + TypeScript Code Review"));
  lines.push(
    dim(
      `Scanned ${result.filesScanned} file(s) · ${result.findings.length} finding(s) · ` +
        `${result.countsBySeverity.error} error, ${result.countsBySeverity.warning} warning, ${result.countsBySeverity.info} info`
    )
  );
  lines.push("");

  if (result.findings.length === 0) {
    lines.push(useColor ? "\x1b[32mNo issues found. \u2713" + RESET : "No issues found.");
    return lines.join("\n");
  }

  let currentFile = "";
  for (const f of result.findings) {
    const rel = relative(root, f.filePath);
    if (rel !== currentFile) {
      currentFile = rel;
      lines.push(bold(rel));
    }
    lines.push(
      `  ${c(SEV_LABEL[f.severity], f.severity)} ${dim(`${f.line}:${f.column}`)} ` +
        `[${f.standard} · ${f.area}] ${bold(f.ruleId)}`
    );
    lines.push(`    ${dim("code:")} ${f.snippet}`);
    lines.push(`    ${dim("fix :")} ${f.suggestion}`);
  }
  return lines.join("\n");
}

/* ------------------------------- JSON -------------------------------- */

export function jsonReport(result: ReviewResult, root: string): string {
  return JSON.stringify(
    {
      summary: {
        filesScanned: result.filesScanned,
        filesWithFindings: result.filesWithFindings,
        totalFindings: result.findings.length,
        countsBySeverity: result.countsBySeverity,
        failed: result.failed,
        generatedAt: new Date().toISOString(),
      },
      findings: result.findings.map((f) => ({ ...f, filePath: relative(root, f.filePath) })),
    },
    null,
    2
  );
}

/* ----------------------------- Markdown ------------------------------ */

function mdEscape(s: string): string {
  return s.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

export function markdownReport(result: ReviewResult, root: string): string {
  const lines: string[] = [];
  lines.push("# Playwright + TypeScript Code Review Report");
  lines.push("");
  lines.push(`_Generated ${new Date().toISOString()} — fully offline, rule-based analysis._`);
  lines.push("");
  lines.push("## Summary");
  lines.push("");
  lines.push("| Metric | Value |");
  lines.push("| --- | --- |");
  lines.push(`| Files scanned | ${result.filesScanned} |`);
  lines.push(`| Files with findings | ${result.filesWithFindings} |`);
  lines.push(`| Total findings | ${result.findings.length} |`);
  lines.push(`| Errors | ${result.countsBySeverity.error} |`);
  lines.push(`| Warnings | ${result.countsBySeverity.warning} |`);
  lines.push(`| Info | ${result.countsBySeverity.info} |`);
  lines.push("");
  lines.push("## Findings");
  lines.push("");
  if (result.findings.length === 0) {
    lines.push("No issues found.");
    return lines.join("\n");
  }
  lines.push("| Severity | Type of Standard | Area | Location | Rule | Suggested Change |");
  lines.push("| --- | --- | --- | --- | --- | --- |");
  for (const f of result.findings) {
    const loc = `\`${relative(root, f.filePath)}:${f.line}:${f.column}\``;
    lines.push(
      `| ${f.severity.toUpperCase()} | ${mdEscape(f.standard)} | ${mdEscape(f.area)} | ${loc} | \`${f.ruleId}\` | ${mdEscape(f.suggestion)} |`
    );
  }
  return lines.join("\n");
}

/* ------------------------------- HTML -------------------------------- */

function htmlEscape(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function htmlReport(result: ReviewResult, root: string): string {
  const rows = result.findings
    .map((f) => {
      const loc = `${relative(root, f.filePath)}:${f.line}:${f.column}`;
      return `<tr class="sev-${f.severity}">
        <td><span class="badge ${f.severity}">${f.severity.toUpperCase()}</span></td>
        <td>${htmlEscape(f.standard)}</td>
        <td>${htmlEscape(f.area)}</td>
        <td><code>${htmlEscape(loc)}</code></td>
        <td><code>${htmlEscape(f.ruleId)}</code></td>
        <td>${htmlEscape(f.suggestion)}</td>
      </tr>`;
    })
    .join("\n");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Playwright + TS Code Review Report</title>
<style>
  body { font-family: -apple-system, Segoe UI, Roboto, sans-serif; margin: 2rem; color: #1f2937; }
  h1 { margin-bottom: 0.25rem; }
  .meta { color: #6b7280; margin-bottom: 1.5rem; }
  .cards { display: flex; gap: 1rem; margin-bottom: 1.5rem; flex-wrap: wrap; }
  .card { border: 1px solid #e5e7eb; border-radius: 8px; padding: 0.75rem 1.25rem; min-width: 120px; }
  .card b { display: block; font-size: 1.6rem; }
  table { border-collapse: collapse; width: 100%; }
  th, td { border: 1px solid #e5e7eb; padding: 8px 10px; text-align: left; vertical-align: top; font-size: 0.9rem; }
  th { background: #f9fafb; }
  code { background: #f3f4f6; padding: 1px 5px; border-radius: 4px; font-size: 0.82rem; }
  .badge { padding: 2px 8px; border-radius: 999px; color: #fff; font-size: 0.72rem; font-weight: 600; }
  .badge.error { background: #dc2626; }
  .badge.warning { background: #d97706; }
  .badge.info { background: #0891b2; }
  tr.sev-error { background: #fef2f2; }
</style>
</head>
<body>
  <h1>Playwright + TypeScript Code Review Report</h1>
  <div class="meta">Generated ${new Date().toISOString()} — offline, rule-based analysis (no tokens/network).</div>
  <div class="cards">
    <div class="card">Files scanned<b>${result.filesScanned}</b></div>
    <div class="card">Total findings<b>${result.findings.length}</b></div>
    <div class="card">Errors<b style="color:#dc2626">${result.countsBySeverity.error}</b></div>
    <div class="card">Warnings<b style="color:#d97706">${result.countsBySeverity.warning}</b></div>
    <div class="card">Info<b style="color:#0891b2">${result.countsBySeverity.info}</b></div>
  </div>
  <table>
    <thead><tr>
      <th>Severity</th><th>Type of Standard</th><th>Area</th><th>Location</th><th>Rule</th><th>Suggested Change</th>
    </tr></thead>
    <tbody>
${rows || '<tr><td colspan="6">No issues found.</td></tr>'}
    </tbody>
  </table>
</body>
</html>`;
}

/* ---------------------------- Dispatcher ----------------------------- */

/** Report artifact filenames this tool generates. */
export const REPORT_FILES = ["report.json", "report.md", "report.html"] as const;

/**
 * Delete report artifacts left by previous runs from the output directory so
 * that each review starts from a clean slate. Only removes the known
 * report.* files this tool produces — never user files.
 */
export function cleanOldReports(absOut: string): string[] {
  const removed: string[] = [];
  for (const name of REPORT_FILES) {
    const p = path.join(absOut, name);
    try {
      if (fs.existsSync(p)) {
        fs.rmSync(p);
        removed.push(p);
      }
    } catch {
      // Ignore failures to remove a stale report; the write below will overwrite it.
    }
  }
  return removed;
}

export function writeReports(
  result: ReviewResult,
  root: string,
  reporters: ReporterName[],
  outputDir: string,
  useColor: boolean
): { consoleText: string; writtenFiles: string[] } {
  const written: string[] = [];
  let consoleText = "";
  const absOut = path.isAbsolute(outputDir) ? outputDir : path.join(root, outputDir);

  const ensureDir = () => fs.mkdirSync(absOut, { recursive: true });

  // Remove reports from previous runs so stale output never lingers.
  if (reporters.some((r) => r !== "console")) cleanOldReports(absOut);

  for (const r of reporters) {
    switch (r) {
      case "console":
        consoleText = consoleReport(result, root, useColor);
        break;
      case "json": {
        ensureDir();
        const p = path.join(absOut, "report.json");
        fs.writeFileSync(p, jsonReport(result, root));
        written.push(p);
        break;
      }
      case "markdown": {
        ensureDir();
        const p = path.join(absOut, "report.md");
        fs.writeFileSync(p, markdownReport(result, root));
        written.push(p);
        break;
      }
      case "html": {
        ensureDir();
        const p = path.join(absOut, "report.html");
        fs.writeFileSync(p, htmlReport(result, root));
        written.push(p);
        break;
      }
    }
  }
  return { consoleText, writtenFiles: written };
}
