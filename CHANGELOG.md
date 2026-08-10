# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

## [0.1.0] - 2026-08-09

### Added
- `npm pack` execution with JSON output parsing
- Packed file normalization and inspection
- Entry point validation (main, types, typings)
- Bin validation with shebang checking
- Dependency hygiene (file:, link:, workspace: detection)
- Sensitive filename detection (.env, .pem, .key, etc.)
- Clean consumer installation with temp directory
- npm bin shim verification (Windows .cmd support)
- JSON output mode (`--json`)
- Pretty terminal reporter
- `--no-install` flag
- Deterministic exit codes (0, 1, 2)
- Temp file cleanup in finally blocks
- Shell-free npm subprocess invocation (avoids DEP0190 on Node >= 22)
- npm CLI resolution via `npm_execpath`, bundled `npm-cli.js`, or POSIX fallback
- Windows-safe subprocess handling (no `.cmd` fallback)
- Cross-platform `clean` script for deterministic builds
- npm >= 11 runtime requirement with fail-closed version guard
- Lifecycle script safety tests (prepack, prepare, postinstall)
