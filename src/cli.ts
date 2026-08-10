#!/usr/bin/env node

import { resolve } from "node:path";
import { runSmoke, formatJson, formatPretty } from "./index.js";
import { cleanupAll } from "./temp.js";

const args = process.argv.slice(2);

function usage(): void {
  console.error("Usage: packsmoke [check] <directory> [--json] [--no-install]");
  console.error("");
  console.error("Options:");
  console.error("  --json          Output machine-readable JSON");
  console.error("  --no-install    Skip clean consumer installation");
  console.error("");
  console.error("Examples:");
  console.error("  packsmoke .");
  console.error("  packsmoke check .");
  console.error("  packsmoke . --json");
  console.error("  packsmoke . --json --no-install");
}

function parseArgs(argv: string[]): {
  targetDir: string | null;
  json: boolean;
  noInstall: boolean;
  error: boolean;
} {
  let targetDir: string | null = null;
  let json = false;
  let noInstall = false;
  let error = false;

  const positional: string[] = [];

  for (const arg of argv) {
    if (arg === "--json") {
      json = true;
    } else if (arg === "--no-install") {
      noInstall = true;
    } else if (arg === "--help" || arg === "-h") {
      usage();
      process.exit(2);
    } else if (arg === "check") {
      // alias, ignore
    } else if (arg.startsWith("-")) {
      console.error(`Unknown option: ${arg}`);
      error = true;
    } else {
      positional.push(arg);
    }
  }

  if (positional.length === 0) {
    console.error("Error: no target directory specified");
    error = true;
  } else if (positional.length > 1) {
    console.error(`Error: unexpected argument: ${positional[1]}`);
    error = true;
  } else {
    targetDir = positional[0];
  }

  return { targetDir, json, noInstall, error };
}

function main(): void {
  const parsed = parseArgs(args);

  if (parsed.error || !parsed.targetDir) {
    usage();
    cleanupAll();
    process.exit(2);
  }

  const targetDir = resolve(parsed.targetDir);

  try {
    const result = runSmoke({
      targetDir,
      json: parsed.json,
      noInstall: parsed.noInstall,
    });

    if (parsed.json) {
      process.stdout.write(formatJson(result) + "\n");
    } else {
      process.stdout.write(formatPretty(result) + "\n");
    }

    // configError => exit 2, release-check failure => exit 1, pass => exit 0
    if (result.configError) {
      process.exitCode = 2;
    } else {
      process.exitCode = result.result === "fail" ? 1 : 0;
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (parsed.json) {
      process.stdout.write(
        JSON.stringify({ error: msg }, null, 2) + "\n",
      );
    } else {
      console.error(`Internal error: ${msg}`);
    }
    process.exitCode = 2;
  } finally {
    cleanupAll();
  }
}

main();
