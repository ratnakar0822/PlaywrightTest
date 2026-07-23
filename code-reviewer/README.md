# pw-ts-reviewer — Offline Playwright + TypeScript Code Reviewer Agent

A **configurable, fully offline** code-review agent for Playwright + TypeScript test
automation frameworks. It statically analyses your test code against test-automation
best practices and produces a detailed report with **Type of Standard, Area, Location,
and Suggested Change** for every finding.

- **Offline, no tokens.** Pure rule-based static analysis. No LLM, no API keys, no
  network calls. The only dependency is the `typescript` compiler you already have in a
  TS project (used for accurate AST parsing).
- **Runs on demand.** A single CLI you invoke whenever you want — locally, in a
  pre-commit hook, or in CI.
- **Configurable.** Toggle rules, change severities, adjust globs and thresholds via a
  JSON config file or CLI flags.
- **Easy to integrate.** Drop-in folder, one `npm script`, works with any Playwright + TS
  repo. Exit code `1` when findings breach your `failOn` threshold so it gates CI.
- **Multiple report formats.** Console (colored), Markdown, JSON, and a self-contained
  HTML report. Old report files in the output directory are cleaned on every run, so you
  never keep stale results.

## Install / Build

```bash
cd code-reviewer
npm install        # installs typescript and builds dist/ automatically (prepare script)
```

`npm install` compiles the agent to `dist/`. No internet access is needed at review time.

## Usage

```bash
# Review the current project (auto-detects pw-reviewer.config.json)
node dist/cli.js --root /path/to/your/playwright-project

# From within your project, after linking or copying the folder:
npx pw-review --root . --reporters console,markdown,html

# List every rule the agent enforces
node dist/cli.js --list-rules

# See all options
node dist/cli.js --help
```

### CLI options

| Flag | Description |
| --- | --- |
| `-r, --root <dir>` | Project root to scan (default: cwd) |
| `-c, --config <file>` | Config JSON path (default: auto-detect `pw-reviewer.config.json`) |
| `-o, --out <dir>` | Output directory for file reports |
| `--reporters <list>` | Comma-separated: `console,json,markdown,html` |
| `--list-rules` | Print all rules and exit |
| `--no-color` | Disable ANSI colors |
| `--quiet` | Suppress console output (still writes file reports) |

The process exits with code `1` when any finding is at or above the configured
`failOn` severity — perfect for failing a CI job.

## Configuration

Create a `pw-reviewer.config.json` at your project root (see the one in this folder):

```json
{
  "include": ["tests/**", "e2e/**", "**/*.spec.ts", "**/*.test.ts"],
  "exclude": ["node_modules/**", "dist/**", "playwright-report/**"],
  "specFilePattern": "\\.(spec|test)\\.ts$",
  "maxTestStatements": 25,
  "failOn": "error",
  "reporters": ["console", "markdown", "json", "html"],
  "outputDir": "pw-review-report",
  "rules": {
    "prefer-user-facing-locators": { "severity": "info" },
    "no-console-log": { "enabled": false }
  }
}
```

Each rule can be disabled (`"enabled": false`) or have its severity overridden
(`error` | `warning` | `info`).

## Rules (Best Coding Standards for Test Automation)

| Rule id | Type of Standard | Default | What it catches |
| --- | --- | --- | --- |
| `no-hard-wait` | Reliability / Anti-Flakiness | error | `page.waitForTimeout(...)` fixed sleeps |
| `no-manual-sleep` | Reliability / Anti-Flakiness | error | `setTimeout`/`sleep` based waiting |
| `no-networkidle` | Reliability / Anti-Flakiness | warning | Waiting on `networkidle` |
| `no-force-option` | Reliability / Anti-Flakiness | warning | `{ force: true }` bypassing actionability |
| `no-page-pause` | Reliability / Anti-Flakiness | error | `page.pause()` debug leftovers |
| `no-conditional-in-test` | Reliability / Anti-Flakiness | warning | `if/for/while` inside a test body |
| `no-element-handle` | Locator Strategy | error | `page.$` / `page.$$` ElementHandles |
| `no-xpath-locator` | Locator Strategy | warning | XPath selectors |
| `prefer-user-facing-locators` | Locator Strategy | info | Raw CSS id/class selectors |
| `no-wait-for-selector` | Assertions | warning | `waitForSelector` vs web-first assertions |
| `prefer-web-first-assertions` | Assertions | warning | `expect(await ...)` losing auto-retry |
| `require-assertion` | Assertions | error | Tests with no `expect(...)` |
| `no-focused-tests` | Test Structure & Isolation | error | `.only()` left in code |
| `no-skip-without-reason` | Test Structure & Isolation | warning | `.skip()/.fixme()` with no comment |
| `max-test-statements` | Maintainability | info | Overly long tests |
| `no-console-log` | Maintainability | warning | `console.log/debug/...` in tests |
| `no-explicit-any` | TypeScript Quality | warning | `any` type usage |
| `no-hardcoded-secret` | Security | error | Hard-coded passwords/tokens/keys |
| `no-hardcoded-url` | Configuration | warning | Full URLs instead of `baseURL` |
| `spec-file-naming` | Naming Convention | info | Test files not matching spec pattern |
| `descriptive-test-title` | Naming Convention | warning | Placeholder titles like `"test"` |

Run `node dist/cli.js --list-rules` for the authoritative list.

## Sample report

See [`examples/SAMPLE_REPORT.md`](examples/SAMPLE_REPORT.md) (and the HTML version)
generated from the intentionally-imperfect fixtures under `examples/tests/`.

Report columns: **Severity · Type of Standard · Area · Location (`file:line:col`) · Rule ·
Suggested Change**.

## Integrating into your automation framework

### 1. As an npm script

In your Playwright project's `package.json`:

```json
{
  "scripts": {
    "review": "node ./code-reviewer/dist/cli.js --root . --reporters console,html"
  }
}
```

Then `npm run review`.

### 2. As a pre-commit hook (Husky)

```bash
# .husky/pre-commit
node ./code-reviewer/dist/cli.js --root . --reporters console --quiet || {
  echo "Playwright review found blocking issues"; exit 1;
}
```

### 3. In CI (GitHub Actions)

```yaml
- name: Playwright code review
  run: |
    cd code-reviewer && npm ci
    node dist/cli.js --root .. --reporters console,markdown,html --out ../pw-review-report
- uses: actions/upload-artifact@v4
  if: always()
  with:
    name: pw-review-report
    path: pw-review-report
```

The job fails automatically if findings reach the `failOn` severity.

## How it works

1. **Discover** `.ts` files via the configured include/exclude globs (own glob-free walker).
2. **Parse** each file with the TypeScript compiler API into an AST.
3. **Run rules** — a mix of AST traversal (test bodies, assertions, control flow) and
   precise line scanning (waits, locators, secrets) — each emitting findings with exact
   locations and remediation.
4. **Report** in the requested formats and set the process exit code from `failOn`.

Everything runs locally against your source; nothing is uploaded anywhere.
