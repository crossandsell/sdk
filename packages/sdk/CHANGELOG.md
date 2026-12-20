# Changelog

## 0.1.1 — 2026-12-20

- Publish from GitHub Actions with npm Trusted Publishing; provenance is attached to the package.
- Fix the `bin` path so the CLI is included in the package.

## 0.1.0 — 2026-12-20

- Add a typed client for all Cross&Sell Store API endpoints, including catalog sync, partner offers, orders and refunds.
- Include ESM and CommonJS builds with TypeScript declarations and zero runtime dependencies.
- Provide request timeouts, automatic retries and structured API errors.
- Add the bilingual `npx @crossandsell/sdk check` command for store integration checks.
