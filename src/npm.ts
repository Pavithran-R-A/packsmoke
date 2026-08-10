import { execFileSync } from "node:child_process";
import { statSync } from "node:fs";
import { join, dirname, isAbsolute } from "node:path";

export const NPM_TIMEOUT = 300_000;

const NPM_CLI_RELATIVE = join(
  "node_modules",
  "npm",
  "bin",
  "npm-cli.js",
);

let resolvedNpmCli: string | null | undefined = undefined;

function isNpmCliJs(p: string): boolean {
  if (!p.endsWith(".js")) {
    return false;
  }
  try {
    const s = statSync(p);
    return s.isFile();
  } catch {
    return false;
  }
}

export function resolveNpmCli(): string | null {
  if (resolvedNpmCli !== undefined) {
    return resolvedNpmCli;
  }

  // 1. Check process.env.npm_execpath (set by npm when running scripts).
  //    Must be a real .js file, not a .cmd shim.
  const execpath = process.env["npm_execpath"];
  if (execpath && isAbsolute(execpath) && isNpmCliJs(execpath)) {
    resolvedNpmCli = execpath;
    return execpath;
  }

  // 2. Check bundled npm-cli.js adjacent to the running Node executable.
  const bundled = join(dirname(process.execPath), NPM_CLI_RELATIVE);
  if (isAbsolute(bundled) && isNpmCliJs(bundled)) {
    resolvedNpmCli = bundled;
    return bundled;
  }

  // 3. On POSIX only: direct `npm` command may resolve to a shell script.
  //    On Windows this is unsafe because npm is a .cmd file that cannot
  //    be launched via execFile without shell processing.
  if (process.platform !== "win32") {
    try {
      execFileSync("npm", ["--version"], {
        stdio: "pipe",
        timeout: 5_000,
        shell: false,
      });
      resolvedNpmCli = "npm-posix-fallback";
      return resolvedNpmCli;
    } catch {
      // npm not directly executable — fall through to failure
    }
  }

  resolvedNpmCli = null;
  return null;
}

export function resetNpmResolution(): void {
  resolvedNpmCli = undefined;
}

export interface NpmExecResult {
  stdout: string;
  stderr: string;
  status: number;
}

export function execNpm(
  args: string[],
  cwd: string,
  timeoutMs: number = NPM_TIMEOUT,
  envOverride?: Record<string, string>,
): NpmExecResult {
  const npmCli = resolveNpmCli();
  const execEnv = envOverride
    ? { ...process.env, ...envOverride }
    : process.env;

  if (npmCli && npmCli !== "npm-posix-fallback") {
    try {
      const stdout = execFileSync(
        process.execPath,
        [npmCli, ...args],
        {
          cwd,
          encoding: "utf-8",
          stdio: ["pipe", "pipe", "pipe"],
          timeout: timeoutMs,
          windowsHide: true,
          shell: false,
          env: execEnv,
        },
      );
      return { stdout, stderr: "", status: 0 };
    } catch (err: unknown) {
      const e = err as { stdout?: unknown; stderr?: unknown; status?: unknown };
      const stdout = e.stdout ?? "";
      const stderr = e.stderr ?? "";
      const status = typeof e.status === "number" ? e.status : 1;
      return {
        stdout: typeof stdout === "string" ? stdout : String(stdout ?? ""),
        stderr: typeof stderr === "string" ? stderr : String(stderr ?? ""),
        status,
      };
    }
  }

  if (npmCli === "npm-posix-fallback") {
    try {
      const stdout = execFileSync("npm", args, {
        cwd,
        encoding: "utf-8",
        stdio: ["pipe", "pipe", "pipe"],
        timeout: timeoutMs,
        windowsHide: true,
        shell: false,
        env: execEnv,
      });
      return { stdout, stderr: "", status: 0 };
    } catch (err: unknown) {
      const e = err as { stdout?: unknown; stderr?: unknown; status?: unknown };
      const stdout = e.stdout ?? "";
      const stderr = e.stderr ?? "";
      const status = typeof e.status === "number" ? e.status : 1;
      return {
        stdout: typeof stdout === "string" ? stdout : String(stdout ?? ""),
        stderr: typeof stderr === "string" ? stderr : String(stderr ?? ""),
        status,
      };
    }
  }

  throw new Error(
    "Unable to locate the npm CLI. Ensure npm is installed with Node.js and available to PackSmoke.",
  );
}

export const REQUIRED_NPM_MAJOR = 11;

export function parseNpmMajor(versionOutput: string): number | null {
  const trimmed = versionOutput.trim();
  if (trimmed === "") return null;
  const match = trimmed.match(/^(\d+)\./);
  if (!match) return null;
  const major = Number(match[1]);
  if (!Number.isFinite(major) || major < 0) return null;
  return major;
}

export interface NpmVersionCheck {
  ok: boolean;
  major: number | null;
  raw: string;
  error?: string;
}

export function checkNpmVersion(): NpmVersionCheck {
  const result = execNpm(["--version"], process.cwd(), 10_000);
  if (result.status !== 0) {
    return {
      ok: false,
      major: null,
      raw: result.stdout.trim(),
      error: `Failed to determine npm version (exit ${result.status})`,
    };
  }
  const raw = result.stdout.trim();
  const major = parseNpmMajor(raw);
  if (major === null) {
    return {
      ok: false,
      major: null,
      raw,
      error: `Unable to parse npm version from: ${raw}`,
    };
  }
  if (major < REQUIRED_NPM_MAJOR) {
    return {
      ok: false,
      major,
      raw,
      error: `PackSmoke requires npm >=${REQUIRED_NPM_MAJOR}. npm ${major} cannot reliably suppress npm pack lifecycle scripts. Upgrade npm and try again.`,
    };
  }
  return { ok: true, major, raw };
}
