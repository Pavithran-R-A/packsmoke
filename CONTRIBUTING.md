# Contributing to PackSmoke

Thank you for considering contributing to PackSmoke.

## Development Setup

```bash
git clone <repo-url>
cd packsmoke
npm install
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
| `npm test` | Run tests |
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

When adding new checks:
1. Add the check logic in the appropriate `src/*.ts` module
2. Add unit tests in `tests/*.test.ts`
3. Add integration tests in `tests/integration.test.ts`
4. Create or update fixtures in `tests/fixtures/` if needed

## Pull Requests

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Ensure `npm test` passes
5. Submit a pull request

## Reporting Issues

Please use the GitHub issue tracker to report bugs or request features.
