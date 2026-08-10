import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

export const FIXTURES = resolve(import.meta.dirname, "fixtures");
export const CLI = resolve(import.meta.dirname, "..", "dist", "cli.js");

export function runCli(args: string[]): { stdout: string; stderr: string; status: number } {
  const result = spawnSync("node", [CLI, ...args], {
    encoding: "utf-8",
    stdio: ["pipe", "pipe", "pipe"],
  });
  return {
    stdout: result.stdout,
    stderr: result.stderr,
    status: result.status ?? 0,
  };
}
