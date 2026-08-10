import { describe, it, expect } from "vitest";
import { buildSummary, formatJson, formatPretty } from "../src/reporter.js";
import type { SmokeResult, CheckResult } from "../src/types.js";

function makeCheck(
  id: string,
  category: string,
  status: CheckResult["status"],
  message: string,
): CheckResult {
  return { id, category, status, message };
}

function makeResult(checks: CheckResult[]): SmokeResult {
  return {
    package: { name: "test-pkg", version: "1.0.0" },
    tarball: { filename: "test-pkg-1.0.0.tgz", files: 5, size: 1024 },
    checks,
    summary: buildSummary(checks),
    result: checks.some((c) => c.status === "fail") ? "fail" : "pass",
  };
}

describe("reporter", () => {
  it("builds correct summary", () => {
    const checks = [
      makeCheck("a", "CAT", "pass", "ok"),
      makeCheck("b", "CAT", "fail", "bad"),
      makeCheck("c", "CAT", "warn", "meh"),
      makeCheck("d", "CAT", "skip", "n/a"),
    ];
    const summary = buildSummary(checks);
    expect(summary.passed).toBe(1);
    expect(summary.failed).toBe(1);
    expect(summary.warnings).toBe(1);
    expect(summary.skipped).toBe(1);
  });

  it("formatJson produces valid JSON", () => {
    const result = makeResult([
      makeCheck("a", "PACK", "pass", "tarball created"),
    ]);
    const json = formatJson(result);
    const parsed = JSON.parse(json);
    expect(parsed.package.name).toBe("test-pkg");
    expect(parsed.checks).toHaveLength(1);
    expect(parsed.result).toBe("pass");
  });

  it("formatPretty produces readable output", () => {
    const result = makeResult([
      makeCheck("a", "PACK", "pass", "tarball created"),
      makeCheck("b", "ENTRY", "fail", "main missing"),
    ]);
    const pretty = formatPretty(result);
    expect(pretty).toContain("PackSmoke");
    expect(pretty).toContain("test-pkg@1.0.0");
    expect(pretty).toContain("FAILED");
    expect(pretty).toContain("1 blocker");
  });

  it("formatPretty shows PASSED when no failures", () => {
    const result = makeResult([
      makeCheck("a", "PACK", "pass", "tarball created"),
    ]);
    const pretty = formatPretty(result);
    expect(pretty).toContain("PASSED");
  });

  it("formatPretty shows warnings count", () => {
    const result = makeResult([
      makeCheck("a", "PACK", "pass", "ok"),
      makeCheck("b", "PACK", "warn", "something"),
    ]);
    const pretty = formatPretty(result);
    expect(pretty).toContain("PASSED");
    expect(pretty).toContain("1 warning");
  });

  it("summary counts exactly match checks array statuses", () => {
    const checks = [
      makeCheck("a", "CAT", "pass", "ok"),
      makeCheck("b", "CAT", "pass", "ok2"),
      makeCheck("c", "CAT", "fail", "bad"),
      makeCheck("d", "CAT", "warn", "meh"),
      makeCheck("e", "CAT", "skip", "n/a"),
      makeCheck("f", "CAT", "pass", "ok3"),
    ];
    const result = makeResult(checks);

    // summary.passed must equal the number of checks with status "pass"
    expect(result.summary.passed).toBe(
      checks.filter((c) => c.status === "pass").length,
    );
    expect(result.summary.failed).toBe(
      checks.filter((c) => c.status === "fail").length,
    );
    expect(result.summary.warnings).toBe(
      checks.filter((c) => c.status === "warn").length,
    );
    expect(result.summary.skipped).toBe(
      checks.filter((c) => c.status === "skip").length,
    );

    // Total must equal checks.length
    const total =
      result.summary.passed +
      result.summary.failed +
      result.summary.warnings +
      result.summary.skipped;
    expect(total).toBe(checks.length);
  });

  it("JSON and pretty output agree on check count", () => {
    const checks = [
      makeCheck("a", "PACK", "pass", "tarball created"),
      makeCheck("b", "ENTRY", "pass", "main exists"),
      makeCheck("c", "BIN", "pass", "bin ok"),
      makeCheck("d", "HYGIENE", "pass", "clean"),
      makeCheck("e", "INSTALL", "pass", "installed"),
    ];
    const result = makeResult(checks);

    const json = JSON.parse(formatJson(result));
    const pretty = formatPretty(result);

    // JSON has exactly the same checks array
    expect(json.checks).toHaveLength(checks.length);
    expect(json.summary.passed).toBe(checks.length);

    // Pretty output should contain one status symbol per check
    const symbolCount = (pretty.match(/[✓✗⚠○]/g) || []).length;
    expect(symbolCount).toBe(checks.length);
  });
});
