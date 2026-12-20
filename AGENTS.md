# Cross&Sell SDK contribution guide

This open-source repository connects stores to the Cross&Sell Store API at `https://api.crossandsell.com/v1`. See the [README](README.md) for a quick start and [CONTRIBUTING.md](CONTRIBUTING.md) for the pull request and release process.

| Directory | Package | Purpose |
|---|---|---|
| `packages/sdk` | `@crossandsell/sdk` | Typed Store API client and the `npx @crossandsell/sdk check` command |
| `packages/create` | `@crossandsell/create-app` | Setup wizard invoked with `npm create @crossandsell/app@latest`. Detects the framework, writes integration files and installs the SDK. |
| `cs-cart` | — | Add-on for CS-Cart and Multi-Vendor 4.18.1+ on PHP 7.4–8.3. Run `./build.sh` in this directory to produce `crossandsell.tgz`. |

## Development checks

Run `pnpm install`, `pnpm -r build`, `pnpm typecheck` and `pnpm test` from the root. For a single package, use `pnpm --filter <package> <script>`. Build the SDK before testing the wizard's generated templates. See the [add-on guide](cs-cart/README.md#tests--testler) for CS-Cart tests.

- Use fake `fetch` in unit tests and keep tests offline from the real Store API.
- Keep API keys out of source, examples, tests, logs and error messages. Use `cs_store_test_xxx` in examples.
- Keep the SDK at zero runtime dependencies and use Node.js 18.18+ built-in `fetch`. Keep the wizard's dependencies limited to the SDK and prompt or color helpers (`@clack/prompts`, `picocolors`).
- Use strict TypeScript in both packages. Keep the SDK's ESM and CommonJS outputs, export maps and type declarations in sync. Use Vitest for npm package tests.
- Keep READMEs and CLI output in Turkish and English. The CLI uses Turkish when `LANG` starts with `tr` and English otherwise.
- Don't call the product 'AI'-powered or name hosting or model providers in user-facing text.
- Treat `openapi/store-v1.json` as the source of truth for request and response fields. Refresh it from the upstream project with `pnpm openapi:sync`. Keep the schema copy and generated types in sync.
- Update the runnable examples in `examples/` when adding a Store API endpoint.
- After each npm release, add a note to the Cross&Sell release notes page (crossandsell.com/surum-notlari) with the same content as the `CHANGELOG.md` entry.

## Public SDK contract

```ts
import { CrossSell, CrossSellError } from '@crossandsell/sdk';
import type { Store, Product, ProductInput, SelectionInput, Selection, Offer, OrderInput } from '@crossandsell/sdk';

const cs = new CrossSell({ apiKey: process.env.CROSSANDSELL_API_KEY! });
```

The key is required and starts with `cs_store_`. Optional settings are `baseUrl` (defaults to `https://api.crossandsell.com/v1`), `fetch` (inject for tests), `timeoutMs` (15,000 ms per attempt) and `maxRetries` (2). Retries honor `Retry-After` for 429s and use exponential backoff for server and network failures. Order creation retries only on 429. Browser construction throws unless `dangerouslyAllowBrowser: true` is supplied. Store integrations must keep the key on the server.

| Client method | Endpoint | Result |
|---|---|---|
| `cs.store.get()` | `GET /store` | `Promise<Store>` |
| `cs.products.upsert(products: ProductInput[])` | `PUT /products` | `Promise<UpsertProductsResult>` |
| `cs.products.list(params?: ListProductsParams)` | `GET /products` | `Promise<ProductList>` |
| `cs.products.delete(id: string)` | `DELETE /products/{id}` | `Promise<DeleteProductResult>` |
| `cs.selection.set(input: SelectionInput)` | `PUT /products/selection` | `Promise<Selection>` |
| `cs.offers.list(params: ListOffersParams)` | `GET /offers` | `Promise<OfferList>` |
| `cs.orders.create(input: OrderInput)` | `POST /orders` | `Promise<CreateOrderResult>` |
| `cs.orders.refund(id: string, input?: RefundInput)` | `POST /orders/{id}/refund` | `Promise<RefundOrderResult>` |
| `cs.events.impression(params: ImpressionParams)` | `GET /events/impression` | `Promise<void>` |
| `cs.domain.verify()` | `POST /domain/verify` | `Promise<VerifyDomainResult>` |

`ListOffersParams` requires `product_id` and `visitor` strings and accepts an optional boolean `demo` and an optional `placement` of `product_page`, `cart_drawer`, `cart_page`, `checkout` or `thank_you`.

`CrossSellError` extends `Error` and exposes `status: number`, `type: string`, `code?: string`, `requestId?: string` and `retryAfter?: number`.

## Store integration

Follow the [integration brief](README.md#building-with-a-coding-agent) when setting up Cross&Sell in a store.

- Read `CROSSANDSELL_API_KEY` on the server. Keep it out of browser responses and logs.
- Sync products with `products.upsert` using HTTPS URLs on the store domain. Enable offers with `selection.set`.
- Call `offers.list({ product_id, visitor })` on the server with a stable anonymous visitor ID. Respond with `Cache-Control: no-store` and hide the block on errors or timeouts.
- Call `impression_url` once when a card becomes visible and link the card to `click_url`.
- Store the landing URL’s `cs_click` in a seven-day first-party cookie. Pass it as `clickId` to `orders.create` once the order is paid. Use discounted, tax-inclusive unit prices excluding shipping. Use TRY or a currency with a Central Bank of Türkiye rate.
- Call `orders.refund` for full refunds and cancellations. Keep names, emails, phone numbers, addresses and payment details out of order requests.
- Finish by running `npx @crossandsell/sdk check`.

Maintainers: internal workflow notes live in `docs/internal/` (not published).
