import { existsSync } from "node:fs";
import { join } from "node:path";
import type { CheckResult, PackageManifest, NormalizedFile } from "./types.js";

export function validateEntries(
  manifest: PackageManifest,
  packedFiles: NormalizedFile[],
  targetDir: string,
): CheckResult[] {
  const results: CheckResult[] = [];
  const packedPaths = new Set(packedFiles.map((f) => f.path));

  // main
  if (manifest.main && typeof manifest.main === "string") {
    const normalized = manifest.main.replace(/^\.\//, "");
    if (packedPaths.has(normalized)) {
      results.push({
        id: "entry.main.exists",
        category: "ENTRY POINTS",
        status: "pass",
        message: `main -> ${manifest.main}`,
      });
    } else {
      results.push({
        id: "entry.main.exists",
        category: "ENTRY POINTS",
        status: "fail",
        message: `main -> ${manifest.main} is missing from packed artifact`,
      });
    }
  }

  // types
  const typesField = manifest.types ?? manifest.typings;
  if (typesField && typeof typesField === "string") {
    const normalized = typesField.replace(/^\.\//, "");
    if (packedPaths.has(normalized)) {
      results.push({
        id: "entry.types.exists",
        category: "ENTRY POINTS",
        status: "pass",
        message: `types -> ${typesField}`,
      });
    } else {
      results.push({
        id: "entry.types.exists",
        category: "ENTRY POINTS",
        status: "fail",
        message: `types -> ${typesField} is missing from packed artifact`,
      });
    }
  }

  // README check (if source has one)
  const readmePatterns = [
    "README",
    "README.md",
    "README.markdown",
    "README.txt",
    "readme",
    "readme.md",
  ];
  const hasSourceReadme = readmePatterns.some((name) =>
    existsSync(join(targetDir, name)),
  );
  if (hasSourceReadme) {
    const packedReadme = readmePatterns.some((name) => packedPaths.has(name));
    if (packedReadme) {
      results.push({
        id: "doc.readme.exists",
        category: "ENTRY POINTS",
        status: "pass",
        message: "README-like file is packed",
      });
    } else {
      results.push({
        id: "doc.readme.exists",
        category: "ENTRY POINTS",
        status: "warn",
        message: "source has README but it is not in packed artifact",
      });
    }
  }

  // LICENSE check (if source has one)
  const licensePatterns = [
    "LICENSE",
    "LICENSE.md",
    "LICENSE.txt",
    "LICENCE",
    "LICENCE.md",
    "LICENCE.txt",
    "license",
  ];
  const hasSourceLicense = licensePatterns.some((name) =>
    existsSync(join(targetDir, name)),
  );
  if (hasSourceLicense) {
    const packedLicense = licensePatterns.some((name) => packedPaths.has(name));
    if (packedLicense) {
      results.push({
        id: "doc.license.exists",
        category: "ENTRY POINTS",
        status: "pass",
        message: "LICENSE-like file is packed",
      });
    } else {
      results.push({
        id: "doc.license.exists",
        category: "ENTRY POINTS",
        status: "warn",
        message: "source has LICENSE but it is not in packed artifact",
      });
    }
  }

  return results;
}
