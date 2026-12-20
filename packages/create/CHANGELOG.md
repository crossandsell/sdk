# Changelog

## 0.1.2 — 2026-12-20

- Publish from GitHub Actions with npm Trusted Publishing; provenance is attached to the package.
- Fix the `bin` path so `npm create @crossandsell/app` runs the wizard.

## 0.1.0 — 2026-12-20

- Setup wizard for existing Node.js projects: `npm create @crossandsell/app@latest`.
- Detects Next.js (App Router), Express or plain Node, the package manager, TypeScript and a `src/` layout.
- Checks the API key, writes it to the env file and keeps that file in `.gitignore`.
- Creates the client, product sync, order report and offer display files without overwriting existing ones unasked.
- Installs `@crossandsell/sdk`.
- `--yes`, `--framework`, `--no-install` and `--dry-run` options; Turkish and English output.
