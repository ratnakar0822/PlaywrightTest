# Playwright + TypeScript Code Review Report

_Generated 2026-07-23T10:44:43.525Z — fully offline, rule-based analysis._

## Summary

| Metric | Value |
| --- | --- |
| Files scanned | 2 |
| Files with findings | 2 |
| Total findings | 13 |
| Errors | 4 |
| Warnings | 7 |
| Info | 2 |

## Findings

| Severity | Type of Standard | Area | Location | Rule | Suggested Change |
| --- | --- | --- | --- | --- | --- |
| ERROR | Assertions | Test body | `tests/dashboard.spec.ts:5:3` | `require-assertion` | Test "opens tasks" has no assertion. Add at least one expect(...) to verify behavior; a test without assertions cannot fail meaningfully. |
| WARNING | Naming Convention | Test title | `tests/login.spec.ts:4:1` | `descriptive-test-title` | Use a behavior-describing title (e.g. "should create a task and show it in the list") instead of "test". Good titles document intent and speed up triage. |
| ERROR | Security | Secrets | `tests/login.spec.ts:5:9` | `no-hardcoded-secret` | Never hard-code credentials. Read them from environment variables (process.env) or a secrets manager and inject via Playwright config/fixtures. |
| WARNING | Configuration | Environment config | `tests/login.spec.ts:6:14` | `no-hardcoded-url` | Move the base URL to `use: { baseURL }` in playwright.config.ts and navigate with relative paths, e.g. await page.goto('/login'). This makes tests environment-agnostic. |
| INFO | Locator Strategy | Locators | `tests/login.spec.ts:7:14` | `prefer-user-facing-locators` | Prefer resilient, user-facing locators (getByRole, getByLabel, getByPlaceholder, getByText) or getByTestId over CSS id/class selectors that break on markup changes. |
| INFO | Locator Strategy | Locators | `tests/login.spec.ts:8:14` | `prefer-user-facing-locators` | Prefer resilient, user-facing locators (getByRole, getByLabel, getByPlaceholder, getByText) or getByTestId over CSS id/class selectors that break on markup changes. |
| WARNING | Locator Strategy | Locators | `tests/login.spec.ts:9:14` | `no-xpath-locator` | Replace the XPath selector with a user-facing locator (getByRole, getByLabel, getByText) or a data-testid (getByTestId). |
| ERROR | Reliability / Anti-Flakiness | Waits | `tests/login.spec.ts:10:13` | `no-hard-wait` | Remove the fixed wait. Rely on Playwright auto-waiting or web-first assertions (e.g. await expect(locator).toBeVisible()) that retry until the condition is met. |
| WARNING | Reliability / Anti-Flakiness | Waits | `tests/login.spec.ts:11:32` | `no-networkidle` | Avoid 'networkidle'. Wait for a specific element/response instead, e.g. await expect(locator).toBeVisible() or await page.waitForResponse(url). |
| WARNING | Reliability / Anti-Flakiness | Test body | `tests/login.spec.ts:12:3` | `no-conditional-in-test` | Avoid branching/looping inside tests. Tests should be deterministic and linear; move conditional logic into fixtures/helpers or split into separate tests. |
| ERROR | Locator Strategy | Locators | `tests/login.spec.ts:12:17` | `no-element-handle` | Replace page.$()/page.$$() ElementHandles with locators (page.locator(...), getByRole, getByTestId). Locators are strict and auto-waiting. |
| WARNING | Maintainability | Logging | `tests/login.spec.ts:13:5` | `no-console-log` | Remove console logging from tests. Use test.step() for readable trace output and rely on the Playwright HTML report / trace viewer for diagnostics. |
| WARNING | Assertions | Assertions | `tests/login.spec.ts:15:3` | `prefer-web-first-assertions` | Do not await the value inside expect(...). Pass the locator directly, e.g. await expect(locator).toHaveText(...), so the assertion auto-retries. |