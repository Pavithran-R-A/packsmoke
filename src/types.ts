export type CheckStatus = "pass" | "warn" | "fail" | "skip";

export interface CheckResult {
  id: string;
  category: string;
  status: CheckStatus;
  message: string;
  details?: string;
}

export interface PackageManifest {
  name: string;
  version: string;
  main?: string;
  types?: string;
  typings?: string;
  bin?: string | Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  files?: string[];
  [key: string]: unknown;
}

export interface PackResult {
  filename: string;
  files: Array<{ path: string; size: number }>;
  fileSize: number;
  unpackedSize: number;
  entryCount: number;
}

export interface NormalizedFile {
  path: string;
  size: number;
}

export interface TarballInfo {
  filename: string;
  files: NormalizedFile[];
  fileCount: number;
  totalSize: number;
}

export interface InstallResult {
  consumerDir: string;
  packageDir: string;
  packageJson: PackageManifest;
  binShims: string[];
}

export interface SmokeResult {
  package: { name: string; version: string };
  tarball: { filename: string; files: number; size: number };
  checks: CheckResult[];
  summary: {
    passed: number;
    warnings: number;
    failed: number;
    skipped: number;
  };
  result: "pass" | "fail";
  configError?: boolean;
}

export interface SmokeOptions {
  targetDir: string;
  json?: boolean;
  noInstall?: boolean;
}
