import { describe, it, expect } from "vitest";
import { relative, isAbsolute, resolve } from "node:path";

function isContained(parent: string, child: string): boolean {
  const rel = relative(parent, child);
  if (rel === "") {
    return true;
  }
  if (isAbsolute(rel)) {
    return false;
  }
  const firstSegment = rel.split(/[/\\]/)[0];
  return firstSegment !== "..";
}

describe("isContained", () => {
  const parent = resolve(process.cwd(), "pack-dir");

  it("child directly in parent is contained", () => {
    expect(isContained(parent, resolve(parent, "file.tgz"))).toBe(true);
  });

  it("child inside parent is contained", () => {
    expect(isContained(parent, resolve(parent, "subdir/file.tgz"))).toBe(true);
  });

  it("similarly-prefixed sibling is NOT contained", () => {
    const sibling = resolve(process.cwd(), "pack-dir-evil", "file.tgz");
    expect(isContained(parent, sibling)).toBe(false);
  });

  it(".. escape is NOT contained", () => {
    const escape = resolve(parent, "..", "evil.tgz");
    expect(isContained(parent, escape)).toBe(false);
  });

  it("absolute path outside is NOT contained", () => {
    expect(isContained(parent, resolve(process.cwd(), "evil.tgz"))).toBe(false);
  });

  it("same path is contained", () => {
    expect(isContained(parent, parent)).toBe(true);
  });

  it("Windows-style similarly-prefixed sibling is NOT contained", () => {
    const winParent = "C:\\temp\\packsmoke-123";
    const winChild = "C:\\temp\\packsmoke-123-evil\\file.tgz";
    expect(isContained(winParent, winChild)).toBe(false);
  });
});
