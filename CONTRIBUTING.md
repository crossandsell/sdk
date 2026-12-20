# Contributing

Use Node.js 18.18 or later and the pnpm version pinned in `package.json`. From the repository root, run:

```sh
pnpm install
pnpm -r build
pnpm typecheck
pnpm test
```

Use fake `fetch` in npm package tests and keep all tests offline from the Store API. For CS-Cart checks, follow the [add-on test instructions](cs-cart/README.md#tests--testler).

1. Fork the repository, then create a topic branch from `main`.
2. Use [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/), such as `fix(sdk): handle an empty offer list`.
3. Open a pull request against `main` with a summary, test results and any English and Turkish documentation updates. Follow [AGENTS.md](AGENTS.md) for project conventions.

## Releases

Maintainers update each affected `CHANGELOG.md` and the npm package versions before tagging a release. Use a `v`-prefixed semantic version tag, such as `v0.1.0`. The [release workflow](.github/workflows/release.yml) runs on pushed `v*` tags and publishes the npm packages publicly through npm Trusted Publishing (OIDC). No npm token is stored in the repository; provenance is attached automatically.
