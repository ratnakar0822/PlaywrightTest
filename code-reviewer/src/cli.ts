#!/usr/bin/env node
import * as path from "path";
import { loadConfig, DEFAULT_CONFIG } from "./config";
import { review } from "./engine";
import { writeReports } from "./reporters";
import { ALL_RULES } from "./rules";
import type { ReporterName, ReviewerConfig } from "./types";

interface CliArgs {
  root: string;
  configPath?: string;
  reporters?: ReporterName[];
  outputDir?: string;
  noColor: boolean;
  listRules: boolean;
  help: boolean;
  quiet: boolean;
}

function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = {
    root: process.cwd(),
    noColor: !process.stdout.isTTY,
    listRules: false,
    help: false,
    quiet: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    switch (a) {
      case "-h":
      case "--help":
        args.help = true;
        break;
      case "--list-rules":
        args.listRules = true;
        break;
      case "--no-color":
        args.noColor = true;
        break;
      case "--quiet":
        args.quiet = true;
        break;
      case "-c":
      case "--config":
        args.configPath = argv[++i];
        break;
      case "-r":
      case "--root":
        args.root = path.resolve(argv[++i]);
        break;
      case "-o":
      case "--out":
        args.outputDir = argv[++i];
        break;
      case "--reporters":
        args.reporters = argv[++i].split(",").map((s) => s.trim()) as ReporterName[];
        break;
      default:
        if (!a.startsWith("-")) args.root = path.resolve(a);
    }
  }
  return args;
}

const HELP = `pw-review — offline Playwright + TypeScript code reviewer

Usage:
  pw-review [root] [options]

Options:
  -r, --root <dir>         Project root to scan (default: cwd)
  -c, --config <file>      Path to config JSON (default: auto-detect pw-reviewer.config.json)
  -o, --out <dir>          Output directory for file reports (default from config)
      --reporters <list>   Comma-separated: console,json,markdown,html
      --list-rules         Print all available rules and exit
      --no-color           Disable ANSI colors in console output
      --quiet              Suppress console report (still writes file reports)
  -h, --help               Show this help

Exit code is 1 when findings at or above the configured failOn severity exist.
Runs 100% offline — no network calls, no API tokens.`;

function main(): void {
  // Avoid crashing with EPIPE when output is piped to a command that closes early (e.g. `| head`).
  process.stdout.on("error", (err: NodeJS.ErrnoException) => {
    if (err.code === "EPIPE") process.exit(0);
    throw err;
  });

  const args = parseArgs(process.argv.slice(2));

  if (args.help) {
    process.stdout.write(HELP + "\n");
    return;
  }

  if (args.listRules) {
    process.stdout.write("Available rules:\n\n");
    for (const r of ALL_RULES) {
      process.stdout.write(
        `  ${r.meta.id.padEnd(28)} [${r.meta.defaultSeverity}] ${r.meta.standard}\n    ${r.meta.description}\n`
      );
    }
    return;
  }

  let config: ReviewerConfig;
  try {
    config = loadConfig(args.root, args.configPath);
  } catch (err) {
    process.stderr.write(`Config error: ${(err as Error).message}\n`);
    process.exitCode = 2;
    return;
  }

  if (args.reporters) config.reporters = args.reporters;
  if (args.outputDir) config.outputDir = args.outputDir;
  if (!config.reporters.includes("console")) config.reporters = ["console", ...config.reporters];

  const result = review(args.root, config);

  const { consoleText, writtenFiles } = writeReports(
    result,
    args.root,
    config.reporters,
    config.outputDir,
    !args.noColor
  );

  if (!args.quiet && consoleText) process.stdout.write(consoleText + "\n");
  if (writtenFiles.length) {
    process.stdout.write(
      "\nReports written:\n" + writtenFiles.map((f) => `  - ${f}`).join("\n") + "\n"
    );
  }

  process.exitCode = result.failed ? 1 : 0;
}

main();

export { DEFAULT_CONFIG };
