import { describe, it, expect } from "vitest";
import { validateSensitiveFiles } from "../src/sensitive.js";
import type { NormalizedFile } from "../src/types.js";

function files(...paths: string[]): NormalizedFile[] {
  return paths.map((path) => ({ path, size: 0 }));
}

describe("sensitive files", () => {
  it("passes when no sensitive files", () => {
    const packed = files("package.json", "dist/index.js", "README.md");
    const results = validateSensitiveFiles(packed);
    expect(results).toHaveLength(1);
    expect(results[0].status).toBe("pass");
  });

  it("flags .env", () => {
    const packed = files("package.json", ".env");
    const results = validateSensitiveFiles(packed);
    const envCheck = results.find((r) => r.id.includes(".env"));
    expect(envCheck).toBeDefined();
    expect(envCheck!.status).toBe("fail");
  });

  it("flags .env.local", () => {
    const packed = files("package.json", ".env.local");
    const results = validateSensitiveFiles(packed);
    const envCheck = results.find((r) => r.id.includes(".env.local"));
    expect(envCheck).toBeDefined();
    expect(envCheck!.status).toBe("fail");
  });

  it("flags .env.production", () => {
    const packed = files("package.json", ".env.production");
    const results = validateSensitiveFiles(packed);
    expect(results.some((r) => r.status === "fail")).toBe(true);
  });

  it("flags .npmrc", () => {
    const packed = files("package.json", ".npmrc");
    const results = validateSensitiveFiles(packed);
    const npmrcCheck = results.find((r) => r.id.includes(".npmrc"));
    expect(npmrcCheck).toBeDefined();
    expect(npmrcCheck!.status).toBe("fail");
  });

  it("flags .pem files", () => {
    const packed = files("package.json", "cert.pem");
    const results = validateSensitiveFiles(packed);
    const pemCheck = results.find((r) => r.id.includes("cert.pem"));
    expect(pemCheck).toBeDefined();
    expect(pemCheck!.status).toBe("fail");
  });

  it("flags .key files", () => {
    const packed = files("package.json", "server.key");
    const results = validateSensitiveFiles(packed);
    const keyCheck = results.find((r) => r.id.includes("server.key"));
    expect(keyCheck).toBeDefined();
    expect(keyCheck!.status).toBe("fail");
  });

  it("flags id_rsa", () => {
    const packed = files("package.json", "id_rsa");
    const results = validateSensitiveFiles(packed);
    const rsaCheck = results.find((r) => r.id.includes("id_rsa"));
    expect(rsaCheck).toBeDefined();
    expect(rsaCheck!.status).toBe("fail");
  });

  it("flags id_ed25519", () => {
    const packed = files("package.json", "id_ed25519");
    const results = validateSensitiveFiles(packed);
    const edCheck = results.find((r) => r.id.includes("id_ed25519"));
    expect(edCheck).toBeDefined();
    expect(edCheck!.status).toBe("fail");
  });

  it("does NOT flag monkey.ts as .key match", () => {
    const packed = files("package.json", "src/monkey.ts");
    const results = validateSensitiveFiles(packed);
    expect(results.every((r) => r.status === "pass")).toBe(true);
  });

  it("does NOT flag keyboard.ts as .key match", () => {
    const packed = files("package.json", "src/keyboard.ts");
    const results = validateSensitiveFiles(packed);
    expect(results.every((r) => r.status === "pass")).toBe(true);
  });

  it("does NOT flag package.json as sensitive", () => {
    const packed = files("package.json");
    const results = validateSensitiveFiles(packed);
    expect(results.every((r) => r.status === "pass")).toBe(true);
  });

  it("flags nested .env files", () => {
    const packed = files("package.json", "config/.env");
    const results = validateSensitiveFiles(packed);
    const envCheck = results.find((r) => r.status === "fail");
    expect(envCheck).toBeDefined();
  });
});
