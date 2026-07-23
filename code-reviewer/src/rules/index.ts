import type { Rule } from "../types";
import { scanLines, walk, getTestCallback, RawFinding, posToLineCol, lineText } from "./helpers";

/* ------------------------------------------------------------------ *
 * Reliability / Anti-Flakiness
 * ------------------------------------------------------------------ */

const noHardWait: Rule = {
  meta: {
    id: "no-hard-wait",
    standard: "Reliability / Anti-Flakiness",
    description: "Disallow fixed-time waits (page.waitForTimeout) which cause flaky, slow tests.",
    defaultSeverity: "error",
  },
  check(ctx) {
    return scanLines(ctx, /\.waitForTimeout\s*\(/, () => ({
      ruleId: "no-hard-wait",
      standard: "Reliability / Anti-Flakiness",
      area: "Waits",
      suggestion:
        "Remove the fixed wait. Rely on Playwright auto-waiting or web-first assertions (e.g. await expect(locator).toBeVisible()) that retry until the condition is met.",
    }));
  },
};

const noManualSleep: Rule = {
  meta: {
    id: "no-manual-sleep",
    standard: "Reliability / Anti-Flakiness",
    description: "Disallow setTimeout/sleep based waiting inside tests.",
    defaultSeverity: "error",
  },
  check(ctx) {
    return scanLines(ctx, /\b(setTimeout|sleep)\s*\(/, (m) => ({
      ruleId: "no-manual-sleep",
      standard: "Reliability / Anti-Flakiness",
      area: "Waits",
      suggestion:
        `Replace '${m.replace(/\s*\($/, "")}' based waiting with an explicit condition, e.g. await expect(locator).toBeVisible() or await page.waitForResponse(...).`,
    }));
  },
};

const noNetworkIdle: Rule = {
  meta: {
    id: "no-networkidle",
    standard: "Reliability / Anti-Flakiness",
    description: "Discourage waiting for the 'networkidle' state, which is discouraged by Playwright.",
    defaultSeverity: "warning",
  },
  check(ctx) {
    return scanLines(ctx, /networkidle/, () => ({
      ruleId: "no-networkidle",
      standard: "Reliability / Anti-Flakiness",
      area: "Waits",
      suggestion:
        "Avoid 'networkidle'. Wait for a specific element/response instead, e.g. await expect(locator).toBeVisible() or await page.waitForResponse(url).",
    }));
  },
};

const noForceOption: Rule = {
  meta: {
    id: "no-force-option",
    standard: "Reliability / Anti-Flakiness",
    description: "Discourage { force: true } which bypasses actionability checks and hides real issues.",
    defaultSeverity: "warning",
  },
  check(ctx) {
    return scanLines(ctx, /force\s*:\s*true/, () => ({
      ruleId: "no-force-option",
      standard: "Reliability / Anti-Flakiness",
      area: "Actions",
      suggestion:
        "Avoid force:true. Let Playwright's actionability checks run; if the element is genuinely obscured, fix the locator or wait for the blocking element to disappear.",
    }));
  },
};

const noPagePause: Rule = {
  meta: {
    id: "no-page-pause",
    standard: "Reliability / Anti-Flakiness",
    description: "Disallow page.pause() left in committed test code.",
    defaultSeverity: "error",
  },
  check(ctx) {
    return scanLines(ctx, /\.pause\s*\(\s*\)/, () => ({
      ruleId: "no-page-pause",
      standard: "Reliability / Anti-Flakiness",
      area: "Debugging leftovers",
      suggestion: "Remove page.pause(); it halts execution and is a debugging-only artifact.",
    }));
  },
};

const noConditionalInTest: Rule = {
  meta: {
    id: "no-conditional-in-test",
    standard: "Reliability / Anti-Flakiness",
    description: "Discourage if/for/while control flow inside a test body (indicates non-deterministic tests).",
    defaultSeverity: "warning",
  },
  check(ctx) {
    const ts = ctx.ts;
    const findings: RawFinding[] = [];
    walk(ctx, ctx.sourceFile, (node) => {
      const tc = getTestCallback(ctx, node);
      if (!tc || !tc.body) return;
      walk(ctx, tc.body, (inner) => {
        if (
          ts.isIfStatement(inner) ||
          ts.isForStatement(inner) ||
          ts.isForOfStatement(inner) ||
          ts.isWhileStatement(inner)
        ) {
          const { line, column } = posToLineCol(ctx, inner.getStart(ctx.sourceFile));
          findings.push({
            ruleId: "no-conditional-in-test",
            standard: "Reliability / Anti-Flakiness",
            area: "Test body",
            filePath: ctx.filePath,
            line,
            column,
            snippet: lineText(ctx, line),
            suggestion:
              "Avoid branching/looping inside tests. Tests should be deterministic and linear; move conditional logic into fixtures/helpers or split into separate tests.",
          });
        }
      });
    });
    return findings;
  },
};

/* ------------------------------------------------------------------ *
 * Locator Strategy
 * ------------------------------------------------------------------ */

const noElementHandle: Rule = {
  meta: {
    id: "no-element-handle",
    standard: "Locator Strategy",
    description: "Disallow page.$ / page.$$ ElementHandle APIs in favor of locators.",
    defaultSeverity: "error",
  },
  check(ctx) {
    return scanLines(ctx, /\.\$\$?\s*\(/, () => ({
      ruleId: "no-element-handle",
      standard: "Locator Strategy",
      area: "Locators",
      suggestion:
        "Replace page.$()/page.$$() ElementHandles with locators (page.locator(...), getByRole, getByTestId). Locators are strict and auto-waiting.",
    }));
  },
};

const noXPath: Rule = {
  meta: {
    id: "no-xpath-locator",
    standard: "Locator Strategy",
    description: "Discourage XPath selectors, which are brittle and hard to read.",
    defaultSeverity: "warning",
  },
  check(ctx) {
    return scanLines(ctx, /locator\s*\(\s*['"`]\s*(xpath=|\/\/)/, () => ({
      ruleId: "no-xpath-locator",
      standard: "Locator Strategy",
      area: "Locators",
      suggestion:
        "Replace the XPath selector with a user-facing locator (getByRole, getByLabel, getByText) or a data-testid (getByTestId).",
    }));
  },
};

const preferUserFacingLocators: Rule = {
  meta: {
    id: "prefer-user-facing-locators",
    standard: "Locator Strategy",
    description: "Prefer user-facing/testid locators over raw CSS id/class selectors.",
    defaultSeverity: "info",
  },
  check(ctx) {
    // Flag page.locator('#..') or page.locator('.foo') CSS selectors.
    return scanLines(ctx, /locator\s*\(\s*['"`][#.][\w-]/, () => ({
      ruleId: "prefer-user-facing-locators",
      standard: "Locator Strategy",
      area: "Locators",
      suggestion:
        "Prefer resilient, user-facing locators (getByRole, getByLabel, getByPlaceholder, getByText) or getByTestId over CSS id/class selectors that break on markup changes.",
    }));
  },
};

/* ------------------------------------------------------------------ *
 * Assertions
 * ------------------------------------------------------------------ */

const noWaitForSelector: Rule = {
  meta: {
    id: "no-wait-for-selector",
    standard: "Assertions",
    description: "Discourage waitForSelector in favor of web-first assertions.",
    defaultSeverity: "warning",
  },
  check(ctx) {
    return scanLines(ctx, /\.waitForSelector\s*\(/, () => ({
      ruleId: "no-wait-for-selector",
      standard: "Assertions",
      area: "Waits/Assertions",
      suggestion:
        "Prefer a web-first assertion, e.g. await expect(page.getByRole(...)).toBeVisible(), which both waits and asserts.",
    }));
  },
};

const noManualBooleanAssert: Rule = {
  meta: {
    id: "prefer-web-first-assertions",
    standard: "Assertions",
    description: "Discourage awaiting a value then asserting; prefer auto-retrying web-first assertions.",
    defaultSeverity: "warning",
  },
  check(ctx) {
    // expect(await something) – loses auto-retry.
    return scanLines(ctx, /expect\s*\(\s*await\b/, () => ({
      ruleId: "prefer-web-first-assertions",
      standard: "Assertions",
      area: "Assertions",
      suggestion:
        "Do not await the value inside expect(...). Pass the locator directly, e.g. await expect(locator).toHaveText(...), so the assertion auto-retries.",
    }));
  },
};

const requireAssertion: Rule = {
  meta: {
    id: "require-assertion",
    standard: "Assertions",
    description: "Every test must contain at least one assertion (expect / assertThat).",
    defaultSeverity: "error",
  },
  check(ctx) {
    const findings: RawFinding[] = [];
    walk(ctx, ctx.sourceFile, (node) => {
      const tc = getTestCallback(ctx, node);
      if (!tc || !tc.body) return;
      const bodyText = tc.body.getText(ctx.sourceFile);
      if (!/\bexpect\s*\(/.test(bodyText) && !/assertThat\s*\(/.test(bodyText)) {
        const { line, column } = posToLineCol(ctx, node.getStart(ctx.sourceFile));
        findings.push({
          ruleId: "require-assertion",
          standard: "Assertions",
          area: "Test body",
          filePath: ctx.filePath,
          line,
          column,
          snippet: lineText(ctx, line),
          suggestion:
            `Test ${tc.title ? `"${tc.title}"` : ""} has no assertion. Add at least one expect(...) to verify behavior; a test without assertions cannot fail meaningfully.`,
        });
      }
    });
    return findings;
  },
};

/* ------------------------------------------------------------------ *
 * Test Structure & Isolation
 * ------------------------------------------------------------------ */

const noFocusedTests: Rule = {
  meta: {
    id: "no-focused-tests",
    standard: "Test Structure & Isolation",
    description: "Disallow .only() which silently skips the rest of the suite in CI.",
    defaultSeverity: "error",
  },
  check(ctx) {
    return scanLines(ctx, /\b(test|it|describe)\s*\.\s*only\s*\(/, () => ({
      ruleId: "no-focused-tests",
      standard: "Test Structure & Isolation",
      area: "Focus/skip",
      suggestion: "Remove .only(); it causes every other test to be skipped in CI runs.",
    }));
  },
};

const noSkippedWithoutReason: Rule = {
  meta: {
    id: "no-skip-without-reason",
    standard: "Test Structure & Isolation",
    description: "Flag .skip()/.fixme() that lack an explanatory comment.",
    defaultSeverity: "warning",
  },
  check(ctx) {
    return scanLines(ctx, /\b(test|it|describe)\s*\.\s*(skip|fixme)\s*\(/, () => ({
      ruleId: "no-skip-without-reason",
      standard: "Test Structure & Isolation",
      area: "Focus/skip",
      suggestion:
        "Add a comment explaining why this test is skipped and link a tracking issue, or re-enable it. Skipped tests silently reduce coverage.",
    })).filter((f) => !/\/\/|\/\*/.test(f.snippet));
  },
};

const maxTestLength: Rule = {
  meta: {
    id: "max-test-statements",
    standard: "Maintainability",
    description: "Flag tests with too many statements (configurable via maxTestStatements).",
    defaultSeverity: "info",
  },
  check(ctx) {
    const ts = ctx.ts;
    const limit = ctx.config.maxTestStatements;
    const findings: RawFinding[] = [];
    walk(ctx, ctx.sourceFile, (node) => {
      const tc = getTestCallback(ctx, node);
      if (!tc || !tc.body || !ts.isBlock(tc.body)) return;
      const count = tc.body.statements.length;
      if (count > limit) {
        const { line, column } = posToLineCol(ctx, node.getStart(ctx.sourceFile));
        findings.push({
          ruleId: "max-test-statements",
          standard: "Maintainability",
          area: "Test body",
          filePath: ctx.filePath,
          line,
          column,
          snippet: lineText(ctx, line),
          suggestion:
            `Test has ${count} statements (limit ${limit}). Extract reusable steps into Page Objects/fixtures or split into smaller focused tests.`,
        });
      }
    });
    return findings;
  },
};

/* ------------------------------------------------------------------ *
 * Maintainability
 * ------------------------------------------------------------------ */

const noConsoleLog: Rule = {
  meta: {
    id: "no-console-log",
    standard: "Maintainability",
    description: "Disallow console.log/debug/info left in test code.",
    defaultSeverity: "warning",
  },
  check(ctx) {
    return scanLines(ctx, /console\s*\.\s*(log|debug|info|warn|error)\s*\(/, () => ({
      ruleId: "no-console-log",
      standard: "Maintainability",
      area: "Logging",
      suggestion:
        "Remove console logging from tests. Use test.step() for readable trace output and rely on the Playwright HTML report / trace viewer for diagnostics.",
    }));
  },
};

/* ------------------------------------------------------------------ *
 * TypeScript Quality
 * ------------------------------------------------------------------ */

const noAny: Rule = {
  meta: {
    id: "no-explicit-any",
    standard: "TypeScript Quality",
    description: "Discourage the 'any' type which disables type checking.",
    defaultSeverity: "warning",
  },
  check(ctx) {
    return scanLines(ctx, /(:\s*any\b|<any>|as\s+any\b|Array<any>)/, () => ({
      ruleId: "no-explicit-any",
      standard: "TypeScript Quality",
      area: "Typing",
      suggestion:
        "Replace 'any' with a specific type or 'unknown' + narrowing. 'any' opts out of type safety and hides bugs.",
    }));
  },
};

/* ------------------------------------------------------------------ *
 * Security
 * ------------------------------------------------------------------ */

const noHardcodedSecret: Rule = {
  meta: {
    id: "no-hardcoded-secret",
    standard: "Security",
    description: "Flag hard-coded credentials/secrets in test code.",
    defaultSeverity: "error",
  },
  check(ctx) {
    return scanLines(
      ctx,
      /\b(password|passwd|secret|api[_-]?key|apikey|token|access[_-]?key)\b\s*[:=]\s*['"`][^'"`]{3,}['"`]/i,
      () => ({
        ruleId: "no-hardcoded-secret",
        standard: "Security",
        area: "Secrets",
        suggestion:
          "Never hard-code credentials. Read them from environment variables (process.env) or a secrets manager and inject via Playwright config/fixtures.",
      })
    );
  },
};

/* ------------------------------------------------------------------ *
 * Configuration
 * ------------------------------------------------------------------ */

const noHardcodedUrl: Rule = {
  meta: {
    id: "no-hardcoded-url",
    standard: "Configuration",
    description: "Discourage full http(s) URLs in tests; use baseURL from config.",
    defaultSeverity: "warning",
  },
  check(ctx) {
    return scanLines(ctx, /(goto|navigate)\s*\(\s*['"`]https?:\/\//, () => ({
      ruleId: "no-hardcoded-url",
      standard: "Configuration",
      area: "Environment config",
      suggestion:
        "Move the base URL to `use: { baseURL }` in playwright.config.ts and navigate with relative paths, e.g. await page.goto('/login'). This makes tests environment-agnostic.",
    }));
  },
};

/* ------------------------------------------------------------------ *
 * Naming Convention
 * ------------------------------------------------------------------ */

const specFileNaming: Rule = {
  meta: {
    id: "spec-file-naming",
    standard: "Naming Convention",
    description: "Test files should follow the configured naming pattern (default *.spec.ts / *.test.ts).",
    defaultSeverity: "info",
  },
  check(ctx) {
    // Only applies to files that actually contain tests.
    if (!/\b(test|it)\s*\(/.test(ctx.text)) return [];
    const pattern = new RegExp(ctx.config.specFilePattern);
    const base = ctx.filePath.split(/[\\/]/).pop() ?? ctx.filePath;
    if (pattern.test(base)) return [];
    return [
      {
        ruleId: "spec-file-naming",
        standard: "Naming Convention",
        area: "File naming",
        filePath: ctx.filePath,
        line: 1,
        column: 1,
        snippet: base,
        suggestion: `Rename to match the spec pattern /${ctx.config.specFilePattern}/ (e.g. ${base.replace(/\.ts$/, ".spec.ts")}) so the test runner discovers it consistently.`,
      },
    ];
  },
};

const descriptiveTitle: Rule = {
  meta: {
    id: "descriptive-test-title",
    standard: "Naming Convention",
    description: "Test titles must be descriptive (not empty/placeholder like 'test' or 'untitled').",
    defaultSeverity: "warning",
  },
  check(ctx) {
    const findings: RawFinding[] = [];
    walk(ctx, ctx.sourceFile, (node) => {
      const tc = getTestCallback(ctx, node);
      if (!tc || tc.title === undefined) return;
      const t = tc.title.trim();
      const bad = t.length < 5 || /^(test|untitled|todo|tbd|temp|xxx)/i.test(t) || /^test\d*$/i.test(t);
      if (bad) {
        const { line, column } = posToLineCol(ctx, node.getStart(ctx.sourceFile));
        findings.push({
          ruleId: "descriptive-test-title",
          standard: "Naming Convention",
          area: "Test title",
          filePath: ctx.filePath,
          line,
          column,
          snippet: lineText(ctx, line),
          suggestion:
            `Use a behavior-describing title (e.g. "should create a task and show it in the list") instead of "${t}". Good titles document intent and speed up triage.`,
        });
      }
    });
    return findings;
  },
};

export const ALL_RULES: Rule[] = [
  noHardWait,
  noManualSleep,
  noNetworkIdle,
  noForceOption,
  noPagePause,
  noConditionalInTest,
  noElementHandle,
  noXPath,
  preferUserFacingLocators,
  noWaitForSelector,
  noManualBooleanAssert,
  requireAssertion,
  noFocusedTests,
  noSkippedWithoutReason,
  maxTestLength,
  noConsoleLog,
  noAny,
  noHardcodedSecret,
  noHardcodedUrl,
  specFileNaming,
  descriptiveTitle,
];
