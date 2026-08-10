import { describe, it, expect } from "vitest";
import { validateInstall } from "../src/install.js";
import type { PackageManifest, InstallResult } from "../src/types.js";

describe("install validation", () => {
  it("reports skip when --no-install", () => {
    const manifest: PackageManifest = { name: "test", version: "1.0.0" };
    const results = validateInstall(manifest, null, true);
    expect(results).toHaveLength(1);
    expect(results[0].status).toBe("skip");
    expect(results[0].message).toContain("--no-install");
  });

  it("reports fail when install failed", () => {
    const manifest: PackageManifest = { name: "test", version: "1.0.0" };
    const results = validateInstall(manifest, null, false);
    expect(results).toHaveLength(1);
    expect(results[0].status).toBe("fail");
  });

  it("reports pass with correct metadata", () => {
    const manifest: PackageManifest = { name: "test", version: "1.0.0" };
    const installResult: InstallResult = {
      packageDir: "/tmp/test/node_modules/test",
      packageJson: { name: "test", version: "1.0.0" },
      binShims: [],
    };
    const results = validateInstall(manifest, installResult, false);
    expect(results.some((r) => r.id === "install.success")).toBe(true);
    expect(results.some((r) => r.id === "install.metadata" && r.status === "pass")).toBe(true);
  });

  it("reports fail with mismatched metadata", () => {
    const manifest: PackageManifest = { name: "test", version: "1.0.0" };
    const installResult: InstallResult = {
      packageDir: "/tmp/test/node_modules/test",
      packageJson: { name: "test", version: "2.0.0" },
      binShims: [],
    };
    const results = validateInstall(manifest, installResult, false);
    const metadataCheck = results.find((r) => r.id === "install.metadata");
    expect(metadataCheck!.status).toBe("fail");
  });
});
