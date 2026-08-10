# AGENTS.md

## Project Overview

PackSmoke is a CLI tool that validates npm package artifacts before publication. It tests the package from the consumer's perspective: pack, inspect, install, verify.

## Architecture

```
src/
  cli.ts          # CLI entry point, argument parsing, exit codes
  index.ts        # Main orchestrator, runs all checks
  npm.ts          # npm subprocess invocation (shell-free, Node 22 compatible)
  types.ts        # TypeScript type definitions
  manifest.ts     # Package manifest loading and validation
  pack.ts         # npm pack execution and file normalization
  entries.ts      # Entry point validation (main, types, README, LICENSE)
  bins.ts         # Bin target and shebang validation
  dependencies.ts # Dependency hygiene checks
  sensitive.ts    # Sensitive filename detection
  install.ts      # Consumer installation and bin shim verification
  reporter.ts     # JSON and pretty output formatting
  temp.ts         # Temporary directory management
```

## Key Design Decisions

- **No runtime dependencies** — only Node.js built-ins
- **npm >= 11 required** — npm 10 does not reliably suppress lifecycle scripts during `npm pack --ignore-scripts`. PackSmoke fails closed when npm < 11 is detected.
- **Lifecycle scripts disabled** — `npm pack --ignore-scripts` and `npm install --ignore-scripts`
- **No shell — direct npm invocation** — `src/npm.ts` resolves npm-cli.js relative to `process.execPath` and runs `node <npm-cli.js> ...` with `shell: false`. This avoids `DEP0190` deprecation (Node >=22), avoids shell quoting vulnerabilities, and works on Windows, Linux, and macOS without `shell: true`.
- **Normalized paths** — all packed file paths use forward slashes
- **Deterministic exit codes** — 0=pass, 1=fail, 2=error (config/fatal)

## Running Tests

```bash
npm test
```

Integration tests run real npm commands and require npm in PATH.

## Fixture Packages

Fixtures in `tests/fixtures/` are minimal packages used for testing:
- `good-cli` — valid CLI with main, types, bin, shebang
- `missing-bin` — bin declared but target missing
- `self-file-dependency` — self-referencing file: dependency
- `file-dependency` — file: dependency (not self)
- `sensitive-file` — package with .env file
- `missing-entry` — main declared but file missing
- `missing-types` — types declared but file missing
- `no-identity` — missing name/version
- `lifecycle` — has prepack/postinstall scripts that create sentinel files
