import { describe, it, expect } from "vitest";
import { normalizeFilePath } from "../src/pack.js";

describe("pack normalization", () => {
  it("removes leading slash and package prefix", () => {
    expect(normalizeFilePath("/package/dist/index.js")).toBe(
      "dist/index.js",
    );
  });

  it("removes package/ prefix", () => {
    expect(normalizeFilePath("package/dist/index.js")).toBe("dist/index.js");
  });

  it("removes leading ./", () => {
    expect(normalizeFilePath("./dist/index.js")).toBe("dist/index.js");
  });

  it("normalizes backslashes and removes package prefix", () => {
    expect(normalizeFilePath("package\\dist\\index.js")).toBe("dist/index.js");
  });

  it("handles already normalized path", () => {
    expect(normalizeFilePath("dist/index.js")).toBe("dist/index.js");
  });

  it("removes leading backslash and package prefix", () => {
    expect(normalizeFilePath("\\package\\dist\\index.js")).toBe(
      "dist/index.js",
    );
  });

  it("handles nested paths", () => {
    expect(normalizeFilePath("package/src/utils/helper.ts")).toBe(
      "src/utils/helper.ts",
    );
  });

  it("handles root package.json", () => {
    expect(normalizeFilePath("package/package.json")).toBe("package.json");
  });
});
