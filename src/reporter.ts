import type { CheckResult, SmokeResult } from "./types.js";

export function buildSummary(checks: CheckResult[]): SmokeResult["summary"] {
  const summary = { passed: 0, warnings: 0, failed: 0, skipped: 0 };
  for (const c of checks) {
    switch (c.status) {
      case "pass":
        summary.passed++;
        break;
      case "warn":
        summary.warnings++;
        break;
      case "fail":
        summary.failed++;
        break;
      case "skip":
        summary.skipped++;
        break;
    }
  }
  return summary;
}

export function formatJson(result: SmokeResult): string {
  return JSON.stringify(result, null, 2);
}

const SYMBOLS = {
  pass: "✓",
  fail: "✗",
  warn: "⚠",
  skip: "○",
};

const COLORS = {
  green: "\x1b[32m",
  red: "\x1b[31m",
  yellow: "\x1b[33m",
  cyan: "\x1b[36m",
  dim: "\x1b[2m",
  reset: "\x1b[0m",
  bold: "\x1b[1m",
};

function supportsAnsi(): boolean {
  return !!process.env["FORCE_COLOR"] || process.stdout?.isTTY === true;
}

function c(color: string, text: string, useAnsi: boolean): string {
  return useAnsi ? `${color}${text}${COLORS.reset}` : text;
}

function statusSymbol(status: CheckResult["status"], useAnsi: boolean): string {
  const sym = SYMBOLS[status];
  switch (status) {
    case "pass":
      return c(COLORS.green, sym, useAnsi);
    case "fail":
      return c(COLORS.red, sym, useAnsi);
    case "warn":
      return c(COLORS.yellow, sym, useAnsi);
    case "skip":
      return c(COLORS.dim, sym, useAnsi);
  }
}

function statusColor(
  status: CheckResult["status"],
  text: string,
  useAnsi: boolean,
): string {
  switch (status) {
    case "pass":
      return c(COLORS.green, text, useAnsi);
    case "fail":
      return c(COLORS.red, text, useAnsi);
    case "warn":
      return c(COLORS.yellow, text, useAnsi);
    case "skip":
      return c(COLORS.dim, text, useAnsi);
  }
}

function groupChecks(checks: CheckResult[]): Map<string, CheckResult[]> {
  const groups = new Map<string, CheckResult[]>();
  for (const check of checks) {
    const group = groups.get(check.category) ?? [];
    group.push(check);
    groups.set(check.category, group);
  }
  return groups;
}

export function formatPretty(result: SmokeResult): string {
  const useAnsi = supportsAnsi();
  const lines: string[] = [];

  lines.push(c(COLORS.bold, "PackSmoke", useAnsi));
  lines.push("");
  lines.push(
    `Package: ${c(COLORS.cyan, `${result.package.name}@${result.package.version}`, useAnsi)}`,
  );
  lines.push("");

  // PACK section
  lines.push(c(COLORS.bold, "PACK", useAnsi));
  const packChecks = result.checks.filter((c) => c.category === "PACK");
  for (const check of packChecks) {
    lines.push(`  ${statusSymbol(check.status, useAnsi)} ${check.message}`);
  }
  lines.push("");

  // Group remaining checks by category
  const groups = groupChecks(result.checks);
  for (const [category, checks] of groups) {
    if (category === "PACK") continue;
    lines.push(c(COLORS.bold, category, useAnsi));
    for (const check of checks) {
      lines.push(`  ${statusSymbol(check.status, useAnsi)} ${check.message}`);
    }
    lines.push("");
  }

  // Summary
  const summary = result.summary;
  const hasFailures = summary.failed > 0;

  if (hasFailures) {
    lines.push(
      statusColor("fail", "Result: FAILED", useAnsi),
    );
    lines.push(`${summary.failed} blocker${summary.failed === 1 ? "" : "s"}`);
  } else {
    lines.push(
      statusColor("pass", "Result: PASSED", useAnsi),
    );
    if (summary.warnings > 0) {
      lines.push(`${summary.warnings} warning${summary.warnings === 1 ? "" : "s"}`);
    }
  }

  return lines.join("\n");
}
