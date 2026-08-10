# Contributing to PackSmoke

Thank you for considering contributing to PackSmoke.

## Requirements

- Node.js >= 22
- npm >= 11

## Development Setup

```bash
git clone https://github.com/Pavithran-R-A/packsmoke.git
cd packsmoke
npm ci
npm run build
npm test
```

## Scripts

| Script | Description |
|--------|-------------|
| `npm run clean` | Remove `dist/` directory |
| `npm run build` | Clean and compile TypeScript |
| `npm run typecheck` | Type-check without emitting |
| `npm run lint` | Run ESLint |
| `npm test` | Run all tests |
| `npm run test:watch` | Run tests in watch mode |

## Code Style

- TypeScript strict mode
- ESM only
- No runtime dependencies (devDependencies only)
- Node.js >= 22
- npm >= 11

## Testing

Tests use Vitest. Run `npm test` to execute all tests.

Integration tests run real `npm pack` and `npm install` commands. They require npm to be available in PATH.

### Fixtures

Test fixtures live in `tests/fixtures/`. Each fixture is a minimal npm package used for a specific test scenario:

- `good-cli` — valid CLI package
- `missing-bin` — bin declared but target missing
- `self-file-dependency` — self-referencing `file:` dependency
- `sensitive-file` — package with sensitive filename
- `missing-entry` — main declared but file missing
- `missing-types` — types declared but file missing
- `no-identity` — missing name/version
- `lifecycle` — scripts that create sentinel files

### Adding New Checks

1. Add the check logic in the appropriate `src/*.ts` module
2. Add unit tests in `tests/*.test.ts`
3. Add integration tests in `tests/integration.test.ts`
4. Create or update fixtures in `tests/fixtures/` if needed

## Pull Requests

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Ensure `npm test`, `npm run typecheck`, and `npm run lint` pass
5. Submit a pull request

Release and publishing actions are maintainer-only.

## Reporting Issues

Please use the GitHub issue tracker to report bugs or request features.

For security vulnerabilities, see [SECURITY.md](SECURITY.md).
