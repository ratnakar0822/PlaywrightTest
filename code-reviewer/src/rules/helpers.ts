import type { RuleContext, Finding } from "../types";

export type RawFinding = Omit<Finding, "severity">;

/**
 * Resolve a 0-based character offset to 1-based line/column using the AST source file.
 */
export function posToLineCol(ctx: RuleContext, pos: number): { line: number; column: number } {
  const lc = ctx.sourceFile.getLineAndCharacterOfPosition(pos);
  return { line: lc.line + 1, column: lc.character + 1 };
}

/**
 * Return the trimmed source line for a 1-based line number.
 */
export function lineText(ctx: RuleContext, line: number): string {
  const lines = ctx.text.split(/\r?\n/);
  return (lines[line - 1] ?? "").trim();
}

/**
 * Scan each line with a regex and produce a finding per match.
 * `skipComments` avoids flagging matches inside single-line // comments.
 */
export function scanLines(
  ctx: RuleContext,
  regex: RegExp,
  build: (matchText: string, line: number, column: number, raw: string) => Omit<RawFinding, "filePath" | "line" | "column" | "snippet">,
  skipComments = true
): RawFinding[] {
  const findings: RawFinding[] = [];
  const lines = ctx.text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const commentIdx = raw.indexOf("//");
    const re = new RegExp(regex.source, regex.flags.includes("g") ? regex.flags : regex.flags + "g");
    let m: RegExpExecArray | null;
    while ((m = re.exec(raw)) !== null) {
      if (skipComments && commentIdx !== -1 && m.index >= commentIdx) continue;
      const partial = build(m[0], i + 1, m.index + 1, raw);
      findings.push({
        ...partial,
        filePath: ctx.filePath,
        line: i + 1,
        column: m.index + 1,
        snippet: raw.trim(),
      });
      if (m.index === re.lastIndex) re.lastIndex++;
    }
  }
  return findings;
}

/**
 * Walk the AST invoking `visit` on every node.
 */
export function walk(
  ctx: RuleContext,
  node: import("typescript").Node,
  visit: (node: import("typescript").Node) => void
): void {
  visit(node);
  node.forEachChild((child) => walk(ctx, child, visit));
}

/**
 * Identify Playwright test-defining call expressions: test(...), test.only(...),
 * test.skip(...), it(...), returning the callback body block when present.
 */
export function getTestCallback(
  ctx: RuleContext,
  node: import("typescript").Node
): { title?: string; body?: import("typescript").Node; callName: string } | undefined {
  const ts = ctx.ts;
  if (!ts.isCallExpression(node)) return undefined;
  const expr = node.expression;
  let callName = "";
  if (ts.isIdentifier(expr)) {
    callName = expr.text;
  } else if (ts.isPropertyAccessExpression(expr) && ts.isIdentifier(expr.expression)) {
    callName = `${expr.expression.text}.${expr.name.text}`;
  }
  const baseNames = ["test", "it"];
  const rootName = callName.split(".")[0];
  if (!baseNames.includes(rootName)) return undefined;
  // Skip describe/hooks – we only want individual test cases.
  if (/\.(describe|beforeEach|afterEach|beforeAll|afterAll|step|use)$/.test(callName)) {
    return undefined;
  }
  const args = node.arguments;
  let title: string | undefined;
  if (args.length && ts.isStringLiteralLike(args[0])) {
    title = args[0].text;
  }
  const cb = args.find((a) => ts.isArrowFunction(a) || ts.isFunctionExpression(a)) as
    | import("typescript").ArrowFunction
    | import("typescript").FunctionExpression
    | undefined;
  return { title, body: cb?.body, callName };
}
