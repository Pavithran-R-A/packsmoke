import type { CheckResult, NormalizedFile } from "./types.js";

const SENSITIVE_PATTERNS: Array<{ pattern: RegExp; description: string }> = [
  { pattern: /^\.env$/, description: ".env file" },
  { pattern: /^\.env\.\w+$/, description: ".env.* file" },
  { pattern: /^\.npmrc$/, description: ".npmrc file" },
  { pattern: /^id_rsa$/, description: "RSA private key" },
  { pattern: /^id_dsa$/, description: "DSA private key" },
  { pattern: /^id_ed25519$/, description: "Ed25519 private key" },
  { pattern: /^id_ecdsa$/, description: "ECDSA private key" },
  { pattern: /^\.env\.local$/, description: ".env.local file" },
  { pattern: /^\.env\.production$/, description: ".env.production file" },
  { pattern: /^\.env\.development$/, description: ".env.development file" },
  { pattern: /^\.env\.test$/, description: ".env.test file" },
];

const SENSITIVE_EXTENSIONS: Array<{ pattern: RegExp; description: string }> = [
  { pattern: /\.pem$/, description: "PEM file" },
  { pattern: /\.key$/, description: "private key file" },
];

function isSensitiveFilename(path: string): { match: boolean; desc: string } {
  // Get just the filename (basename)
  const parts = path.split("/");
  const filename = parts[parts.length - 1] ?? path;

  // Check exact filename patterns
  for (const { pattern, description } of SENSITIVE_PATTERNS) {
    if (pattern.test(filename)) {
      return { match: true, desc: description };
    }
  }

  // Check extension patterns (basename only, not full path)
  for (const { pattern, description } of SENSITIVE_EXTENSIONS) {
    if (pattern.test(filename)) {
      return { match: true, desc: description };
    }
  }

  return { match: false, desc: "" };
}

export function validateSensitiveFiles(
  packedFiles: NormalizedFile[],
): CheckResult[] {
  const results: CheckResult[] = [];
  const found: Array<{ file: string; desc: string }> = [];

  for (const file of packedFiles) {
    const { match, desc } = isSensitiveFilename(file.path);
    if (match) {
      found.push({ file: file.path, desc });
    }
  }

  if (found.length === 0) {
    results.push({
      id: "sensitive.clean",
      category: "HYGIENE",
      status: "pass",
      message: "no sensitive packed files detected",
    });
  } else {
    for (const { file, desc } of found) {
      results.push({
        id: `sensitive.${file.replace(/[/\\]/g, ".")}`,
        category: "HYGIENE",
        status: "fail",
        message: `sensitive file "${file}" (${desc}) should not be packed`,
      });
    }
  }

  return results;
}
