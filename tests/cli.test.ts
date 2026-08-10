import { describe, it, expect, afterAll } from "vitest";
import { runCli, FIXTURES, CLI } from "./cli-helpers.js";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";

describe("CLI argument parsing", () => {
  it("accepts packsmoke .", () => {
    const result = runCli([join(FIXTURES, "good-cli")]);
    expect(result.status).toBe(0);
  });

  it("accepts 'check' alias", () => {
    const result = runCli(["check", join(FIXTURES, "good-cli")]);
    expect(result.status).toBe(0);
  });

  it("accepts --json before target", () => {
    const result = runCli(["--json", join(FIXTURES, "good-cli")]);
    expect(result.status).toBe(0);
    expect(() => JSON.parse(result.stdout)).not.toThrow();
  });

  it("accepts --json after target", () => {
    const result = runCli([join(FIXTURES, "good-cli"), "--json"]);
    expect(result.status).toBe(0);
    expect(() => JSON.parse(result.stdout)).not.toThrow();
  });

  it("accepts --no-install", () => {
    const result = runCli([join(FIXTURES, "good-cli"), "--no-install", "--json"]);
    expect(result.status).toBe(0);
    const parsed = JSON.parse(result.stdout) as {
      checks: Array<{ id: string; status: string }>;
      summary: { skipped: number };
    };
    const skipCheck = parsed.checks.find((c) => c.id === "install.skip");
    expect(skipCheck).toBeDefined();
    expect(skipCheck!.status).toBe("skip");
    // No install success check = install was not invoked
    const installSuccess = parsed.checks.find((c) => c.id === "install.success");
    expect(installSuccess).toBeUndefined();
    // Skipped count must agree
    expect(parsed.summary.skipped).toBeGreaterThan(0);
  });

  it("rejects unknown flag with exit 2", () => {
    const result = runCli(["--unknown", join(FIXTURES, "good-cli")]);
    expect(result.status).toBe(2);
  });

  it("rejects multiple positional args with exit 2", () => {
    const result = runCli([join(FIXTURES, "good-cli"), join(FIXTURES, "missing-bin")]);
    expect(result.status).toBe(2);
  });

  it("rejects missing target with exit 2", () => {
    const result = runCli([]);
    expect(result.status).toBe(2);
  });

  it("rejects missing target directory with exit 2 (config error)", () => {
    const result = runCli(["./nonexistent-directory-12345"]);
    expect(result.status).toBe(2);
  });

  it("JSON mode outputs only JSON on stdout", () => {
    const result = runCli([join(FIXTURES, "good-cli"), "--json"]);
    expect(result.status).toBe(0);
    // stdout should start with { and be valid JSON
    expect(result.stdout.trim().startsWith("{")).toBe(true);
    // stdout should not contain ANSI escape codes
    expect(result.stdout).not.toContain("\x1b[");
  });
});

describe("CLI JSON contract", () => {
  it("passing fixture: exit 0, stdout is JSON, stderr clean", () => {
    const result = runCli([join(FIXTURES, "good-cli"), "--json"]);
    expect(result.status).toBe(0);
    const parsed = JSON.parse(result.stdout);
    expect(parsed.result).toBe("pass");
    expect(parsed.summary.failed).toBe(0);
    expect(result.stderr).toBe("");
  });

  it("release failure: exit 1, stdout is JSON", () => {
    const result = runCli([join(FIXTURES, "missing-bin"), "--json"]);
    expect(result.status).toBe(1);
    const parsed = JSON.parse(result.stdout);
    expect(parsed.result).toBe("fail");
    expect(parsed.summary.failed).toBeGreaterThan(0);
  });

  it("fatal config error: exit 2, no stack trace in stderr", () => {
    const result = runCli([join(FIXTURES, "no-identity"), "--json"]);
    expect(result.status).toBe(2);
    expect(result.stderr).not.toContain("Internal error");
    expect(result.stderr).not.toContain("Error: at");
  });

  it("--no-install: install check status is skip", () => {
    const result = runCli([join(FIXTURES, "good-cli"), "--no-install", "--json"]);
    expect(result.status).toBe(0);
    const parsed = JSON.parse(result.stdout);
    const skipChecks = (parsed as { checks: Array<{ id: string; status: string }> }).checks.filter((c) => c.id.startsWith("install."));
    for (const c of skipChecks) {
      expect(c.status).toBe("skip");
    }
  });
});

describe("CLI exit codes", () => {
  it("exit 0 for passing package", () => {
    const result = runCli([join(FIXTURES, "good-cli")]);
    expect(result.status).toBe(0);
  });

  it("exit 1 for release blocker", () => {
    const result = runCli([join(FIXTURES, "missing-bin")]);
    expect(result.status).toBe(1);
  });

  it("exit 2 for missing target directory (config error)", () => {
    const result = runCli(["./nonexistent-directory-12345"]);
    expect(result.status).toBe(2);
  });

  it("exit 2 for no-identity fixture", () => {
    const result = runCli([join(FIXTURES, "no-identity")]);
    expect(result.status).toBe(2);
  });
});

describe("CLI parsing attack cases", () => {
  it("packsmoke check . --json", () => {
    const result = runCli(["check", join(FIXTURES, "good-cli"), "--json"]);
    expect(result.status).toBe(0);
    expect(() => JSON.parse(result.stdout)).not.toThrow();
  });

  it("packsmoke . --json --no-install", () => {
    const result = runCli([join(FIXTURES, "good-cli"), "--json", "--no-install"]);
    expect(result.status).toBe(0);
    const parsed = JSON.parse(result.stdout);
    expect(parsed.summary.skipped).toBeGreaterThan(0);
  });

  it("unknown option --bogus exits 2", () => {
    const result = runCli(["--bogus", join(FIXTURES, "good-cli")]);
    expect(result.status).toBe(2);
  });

  it("extra positional argument exits 2", () => {
    const result = runCli([join(FIXTURES, "good-cli"), join(FIXTURES, "missing-bin")]);
    expect(result.status).toBe(2);
  });
});

describe("npm version guard: integration", () => {
  const fakeDirs: string[] = [];

  afterAll(() => {
    for (const dir of fakeDirs) {
      if (existsSync(dir)) rmSync(dir, { recursive: true, force: true });
    }
  });

  it("exits 2 when npm version is < 11 and does NOT attempt pack", () => {
    const fakeDir = join(
      tmpdir(),
      `fake-npm10-cli-${Math.random().toString(36).slice(2)}`,
    );
    mkdirSync(fakeDir, { recursive: true });
    fakeDirs.push(fakeDir);

    const fakeCli = join(fakeDir, "npm-cli.js");
    const sentinelFile = join(fakeDir, "PACK_ATTEMPTED.txt");

    writeFileSync(
      fakeCli,
      `#!/usr/bin/env node
const args = process.argv.slice(2);
if (args.includes("--version")) {
  process.stdout.write("10.9.4\\n");
  process.exit(0);
}
if (args.includes("pack")) {
  require("fs").writeFileSync(${JSON.stringify(sentinelFile)}, "yes");
}
process.exit(0);
`,
    );

    const wrapper = join(fakeDir, "wrapper.mjs");
    const cliUrl = pathToFileURL(CLI).href;
    const fixture = join(FIXTURES, "good-cli");
    writeFileSync(
      wrapper,
      `import { pathToFileURL } from "node:url";
process.env.npm_execpath = ${JSON.stringify(fakeCli)};
process.argv = ["node", "cli.js", ${JSON.stringify(fixture)}, "--json"];
await import(${JSON.stringify(cliUrl)});
`,
    );

    const result = spawnSync("node", [wrapper], {
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "pipe"],
    });

    expect(result.status).toBe(2);

    const parsed = JSON.parse(result.stdout);
    const npmCheck = parsed.checks?.find(
      (c: { id: string }) => c.id === "npm.version",
    );
    expect(npmCheck).toBeDefined();
    expect(npmCheck.status).toBe("fail");
    expect(npmCheck.message).toContain("npm >=11");

    // Pack must NOT have been attempted
    expect(existsSync(sentinelFile)).toBe(false);
  });

  it("exits 2 with clean JSON when npm is too old", () => {
    const fakeDir = join(
      tmpdir(),
      `fake-npm10-json-${Math.random().toString(36).slice(2)}`,
    );
    mkdirSync(fakeDir, { recursive: true });
    fakeDirs.push(fakeDir);

    const fakeCli = join(fakeDir, "npm-cli.js");
    writeFileSync(
      fakeCli,
      `#!/usr/bin/env node
process.stdout.write("10.0.0\\n");
process.exit(0);
`,
    );

    const wrapper = join(fakeDir, "wrapper.mjs");
    const cliUrl = pathToFileURL(CLI).href;
    const fixture = join(FIXTURES, "good-cli");
    writeFileSync(
      wrapper,
      `import { pathToFileURL } from "node:url";
process.env.npm_execpath = ${JSON.stringify(fakeCli)};
process.argv = ["node", "cli.js", ${JSON.stringify(fixture)}, "--json"];
await import(${JSON.stringify(cliUrl)});
`,
    );

    const result = spawnSync("node", [wrapper], {
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "pipe"],
    });

    expect(result.status).toBe(2);
    const parsed = JSON.parse(result.stdout);
    const npmCheck = parsed.checks?.find(
      (c: { id: string }) => c.id === "npm.version",
    );
    expect(npmCheck).toBeDefined();
    expect(npmCheck.status).toBe("fail");
    expect(npmCheck.message).toContain("npm >=11");
  });
});
