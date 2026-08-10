import type { CheckResult, PackageManifest } from "./types.js";

type DepField =
  | "dependencies"
  | "devDependencies"
  | "optionalDependencies"
  | "peerDependencies";

const DEP_FIELDS: DepField[] = [
  "dependencies",
  "devDependencies",
  "optionalDependencies",
  "peerDependencies",
];

export function validateDependencies(
  manifest: PackageManifest,
): CheckResult[] {
  const results: CheckResult[] = [];

  for (const field of DEP_FIELDS) {
    const deps = manifest[field];
    if (!deps || typeof deps !== "object") continue;

    for (const [name, range] of Object.entries(deps)) {
      if (typeof range !== "string") continue;

      // file: protocol — always a blocker
      if (range.startsWith("file:")) {
        // Self-reference is even worse
        if (name === manifest.name) {
          results.push({
            id: `dep.${field}.${name}.self-file`,
            category: "DEPENDENCIES",
            status: "fail",
            message: `dependency "${name}" in ${field} uses self-referencing file: protocol (${range})`,
          });
        } else {
          results.push({
            id: `dep.${field}.${name}.file`,
            category: "DEPENDENCIES",
            status: "fail",
            message: `dependency "${name}" in ${field} uses file: protocol (${range})`,
          });
        }
        continue;
      }

      // link: protocol — warning, may need release-context review
      if (range.startsWith("link:")) {
        results.push({
          id: `dep.${field}.${name}.link`,
          category: "DEPENDENCIES",
          status: "warn",
          message: `dependency "${name}" in ${field} uses link: protocol (${range}) — may require release-context review`,
        });
        continue;
      }

      // workspace: protocol — warning
      if (range.startsWith("workspace:")) {
        results.push({
          id: `dep.${field}.${name}.workspace`,
          category: "DEPENDENCIES",
          status: "warn",
          message: `dependency "${name}" in ${field} uses workspace: protocol (${range}) — may require release-context review`,
        });
        continue;
      }
    }
  }

  return results;
}
