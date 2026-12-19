# Cross&Sell SDK

Tools for connecting a custom store to the [Cross&Sell Store API](https://app.crossandsell.com/developers).

| Package | What it does |
|---|---|
| [`crossandsell`](packages/sdk) | JavaScript / TypeScript client for the Store API (server-side, zero dependencies) |
| [`create-crossandsell`](packages/create) | `npm create crossandsell` setup wizard for Next.js, Express and Node projects |
| [`cs-cart/`](cs-cart) | Add-on for CS-Cart and CS-Cart Multi-Vendor |

```bash
npm create crossandsell@latest
```

API reference: [`openapi/store-v1.json`](openapi/store-v1.json) · Docs: https://app.crossandsell.com/developer-docs

Türkçe: Özel altyapılı mağazayı Cross&Sell Mağaza API'sine bağlayan SDK, kurulum sihirbazı ve CS-Cart eklentisi.

## Development

```bash
pnpm install
pnpm build
pnpm test
```

Releases: push a `v*` tag; GitHub Actions publishes both npm packages (needs the `NPM_TOKEN` secret).

MIT License
