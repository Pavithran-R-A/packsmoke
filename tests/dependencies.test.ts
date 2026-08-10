import { describe, it, expect } from "vitest";
import { validateDependencies } from "../src/dependencies.js";
import type { PackageManifest } from "../src/types.js";

describe("dependencies", () => {
  it("does not flag ordinary semver dependencies", () => {
    const manifest: PackageManifest = {
      name: "test-pkg",
      version: "1.0.0",
      dependencies: { lodash: "^4.17.21" },
    };
    const results = validateDependencies(manifest);
    expect(results).toHaveLength(0);
  });

  it("flags file: dependency", () => {
    const manifest: PackageManifest = {
      name: "test-pkg",
      version: "1.0.0",
      dependencies: { "local-pkg": "file:../local-pkg" },
    };
    const results = validateDependencies(manifest);
    expect(results).toHaveLength(1);
    expect(results[0].status).toBe("fail");
    expect(results[0].id).toContain("file");
  });

  it("flags self-referencing file: dependency", () => {
    const manifest: PackageManifest = {
      name: "test-pkg",
      version: "1.0.0",
      dependencies: { "test-pkg": "file:test-pkg-1.0.0.tgz" },
    };
    const results = validateDependencies(manifest);
    expect(results).toHaveLength(1);
    expect(results[0].status).toBe("fail");
    expect(results[0].id).toContain("self-file");
    expect(results[0].message).toContain("self-referencing");
  });

  it("warns on link: dependency", () => {
    const manifest: PackageManifest = {
      name: "test-pkg",
      version: "1.0.0",
      dependencies: { "linked-pkg": "link:../linked-pkg" },
    };
    const results = validateDependencies(manifest);
    expect(results).toHaveLength(1);
    expect(results[0].status).toBe("warn");
    expect(results[0].message).toContain("link:");
  });

  it("warns on workspace: dependency", () => {
    const manifest: PackageManifest = {
      name: "test-pkg",
      version: "1.0.0",
      dependencies: { "ws-pkg": "workspace:*" },
    };
    const results = validateDependencies(manifest);
    expect(results).toHaveLength(1);
    expect(results[0].status).toBe("warn");
    expect(results[0].message).toContain("workspace:");
  });

  it("checks devDependencies too", () => {
    const manifest: PackageManifest = {
      name: "test-pkg",
      version: "1.0.0",
      devDependencies: { "local-dev": "file:../local-dev" },
    };
    const results = validateDependencies(manifest);
    expect(results).toHaveLength(1);
    expect(results[0].status).toBe("fail");
  });

  it("checks optionalDependencies", () => {
    const manifest: PackageManifest = {
      name: "test-pkg",
      version: "1.0.0",
      optionalDependencies: { "opt-pkg": "file:./opt-pkg.tgz" },
    };
    const results = validateDependencies(manifest);
    expect(results).toHaveLength(1);
    expect(results[0].status).toBe("fail");
  });

  it("checks peerDependencies", () => {
    const manifest: PackageManifest = {
      name: "test-pkg",
      version: "1.0.0",
      peerDependencies: { "peer-pkg": "file:../peer-pkg" },
    };
    const results = validateDependencies(manifest);
    expect(results).toHaveLength(1);
    expect(results[0].status).toBe("fail");
  });
});
