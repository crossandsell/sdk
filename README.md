<p align="center">
  <img src="docs/assets/banner.svg" alt="Cross&Sell SDK: complementary stores show each other's products" width="100%">
</p>

<p align="center">
  <a href="https://github.com/crossandsell/sdk/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/crossandsell/sdk/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://www.npmjs.com/package/@crossandsell/sdk"><img alt="@crossandsell/sdk on npm" src="https://img.shields.io/npm/v/@crossandsell/sdk"></a>
  <a href="https://www.npmjs.com/package/@crossandsell/create-app"><img alt="@crossandsell/create-app on npm" src="https://img.shields.io/npm/v/@crossandsell/create-app"></a>
  <img alt="Node.js 18.18+" src="https://img.shields.io/badge/node-%E2%89%A518.18-22B58C">
  <img alt="TypeScript types included" src="https://img.shields.io/badge/types-included-4C9BFF">
  <img alt="Zero runtime dependencies" src="https://img.shields.io/badge/runtime%20deps-0-9B7BFF">
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-93A0B4"></a>
</p>

<p align="center">
  <b>English</b> · <a href="#türkçe">Türkçe</a> ·
  <a href="https://app.crossandsell.com/developer-docs">Docs</a> ·
  <a href="openapi/store-v1.json">OpenAPI</a> ·
  <a href="https://app.crossandsell.com/developers">Get an API key</a>
</p>

---

**Cross&Sell** matches stores that sell complementary (not competing) products. Your product page shows a partner's product as an offer, the partner's page shows yours, and commission is charged only when a click turns into a sale.

This repository has everything you need to plug a **custom-built store** into the network through the [Store API](https://app.crossandsell.com/developer-docs):

| | Package | What you get |
|---|---|---|
| 📦 | [`@crossandsell/sdk`](packages/sdk) | Typed client for every Store API endpoint. Zero runtime dependencies, ESM + CJS, retries and timeouts built in, `npx @crossandsell/sdk check` |
| ✨ | [`@crossandsell/create-app`](packages/create) | `npm create @crossandsell/app@latest` wizard: detects Next.js / Express / Node, checks your key, writes ready-to-edit files |
| 🛒 | [`cs-cart/`](cs-cart) | Free add-on for **CS-Cart** and **Multi-Vendor** 4.18.1+: product sync, offer block, order and refund reporting |

## How it works

```mermaid
flowchart LR
  A["🛍️ Your store"] -- "1 · send products" --> API(("Cross&Sell<br/>Store API"))
  API -- "2 · partner offers" --> A
  A -- "3 · shopper clicks" --> P["🤝 Partner store"]
  P -- "4 · paid order + clickId" --> API
  API -. "commission on that sale only" .-> P
```

1. **Send your products** and pick which ones may show partner offers.
2. **Show offers** on your product page. Fetch them on your server and count an impression when the card is visible.
3. **Shoppers click through** to the partner. The landing URL carries a `cs_click` id.
4. **Report paid orders** with that `clickId`. Commission is calculated from that sale alone.

## Quick start

### Option A · Let the wizard do it

Run it in the root of an existing project (where `package.json` lives):

```bash
npm create @crossandsell/app@latest
# pnpm create @crossandsell/app · yarn create @crossandsell/app · bun create @crossandsell/app
```

<p align="center">
  <img src="docs/assets/wizard.svg" alt="The setup wizard detects the project, checks the key and writes files" width="720">
</p>

It never prints your key, never overwrites a file without asking, and supports `--dry-run`, `--yes`, `--framework next|express|node` and `--no-install`. [Full guide →](packages/create)

### Option B · Use the client directly

```bash
npm install @crossandsell/sdk
```

```ts
import { CrossSell } from '@crossandsell/sdk';

const cs = new CrossSell({ apiKey: process.env.CROSSANDSELL_API_KEY! }); // server-side only

// 1. Send products
await cs.products.upsert([
  { id: 'sku-1', title: 'Linen bag', url: 'https://shop.example/products/linen-bag', price: 450, currency: 'TRY' },
]);

// 2. Select them and enable partner offers
await cs.selection.set({ selected_ids: ['sku-1'], offer_ids: ['sku-1'] });

// 3. Get offers for a visitor (call impression_url when the card is visible, link to click_url)
const { data: offers } = await cs.offers.list({ product_id: 'sku-1', visitor: 'visitor-123' });

// 4. Report the paid order with the cs_click id from the landing URL
await cs.orders.create({
  id: 'order-123',
  createdAt: new Date().toISOString(),
  currency: 'EUR',
  clickId: clickIdFromLandingUrl,
  lines: [{ productId: 'sku-1', quantity: 1, unitPrice: 24.9 }],
});
```

Then check everything end to end:

```bash
npx @crossandsell/sdk check
```

[Client reference, error handling and retries →](packages/sdk)

### Option C · CS-Cart

Upload `crossandsell.tgz` under **Add-ons → Manage add-ons**, paste your store key, verify your domain and send your products. [Add-on guide →](cs-cart)

### Runnable examples

The [Examples](examples/) cover the Node.js SDK and direct REST calls in cURL, Python, PHP, Go, Java, C#, Ruby and Dart.

## Good to know

| | |
|---|---|
| 🔐 **Keys stay on the server** | `new CrossSell()` refuses to run in a browser. Store keys start with `cs_store_`; nothing in this repo logs or prints them. |
| 🧪 **Test mode first** | New stores start in test mode and see only test partners. Go live from the panel once every setup step is green. |
| 💱 **Any major currency** | Orders can be in TRY or any currency with a daily Central Bank of Türkiye (TCMB) rate. Commission is converted to TRY at the order date's buying rate. |
| 🔁 **Safe to resend** | Sending the same order again creates nothing new. If rates are briefly unavailable you get `503 fx_unavailable`; just retry. |
| 🙈 **No personal data** | Orders carry ids, quantities and prices only. No names, emails, phones, addresses or payment details. |
| 🌐 **Domain check** | Put the `verificationCode` from `store.get()` at `/.well-known/crossandsell-verification.txt`, then call `domain.verify()`. |

## Building with a coding agent

This repo ships an [`AGENTS.md`](AGENTS.md) (imported by [`CLAUDE.md`](CLAUDE.md)), so coding agents that open the repository pick up its rules automatically: the public client contract, no secrets in code or logs, zero runtime dependencies, tests with a fake `fetch`, bilingual docs.

Integrating Cross&Sell into **your own** store with an agent? Give it this brief:

```text
Add Cross&Sell to this project with the `@crossandsell/sdk` npm package (docs: https://app.crossandsell.com/developer-docs).
- Read the key from the CROSSANDSELL_API_KEY environment variable; never send it to the browser or print it.
- Sync products with products.upsert (https URLs on our domain) and enable offers with selection.set.
- Add a server route that calls offers.list({ product_id, visitor }) with a stable anonymous visitor id; respond no-store.
- On the product page, render the offers, call impression_url once when a card becomes visible, link each card to click_url.
- Store the cs_click query value in a 7-day first-party cookie; on paid orders call orders.create with it as clickId,
  our order id, createdAt, currency and lines (unit price after discount, tax included, shipping excluded).
- On full refunds or cancellations call orders.refund. Finish by running `npx @crossandsell/sdk check`.
```

## Repository layout

```text
.
├── packages/
│   ├── sdk/          @crossandsell/sdk · client + check CLI
│   └── create/       @crossandsell/create-app · setup wizard + templates
├── cs-cart/          CS-Cart / Multi-Vendor add-on (PHP)
├── examples/         runnable SDK and REST API examples
├── openapi/          store-v1.json · single source for types (pnpm openapi:sync)
├── docs/assets/      README graphics
└── AGENTS.md         rules for contributors and coding agents
```

## Contributing

```bash
pnpm install
pnpm build
pnpm test        # vitest, fake fetch only, never the real API
pnpm typecheck
```

Releases are tag-driven: pushing a `v*` tag runs [`release.yml`](.github/workflows/release.yml), which publishes both npm packages through npm Trusted Publishing, with provenance and no stored token. Please read [`AGENTS.md`](AGENTS.md) before opening a pull request.

---

## Türkçe

**Cross&Sell**, birbirini tamamlayan (rakip olmayan) mağazaları eşleştirir. Sizin ürün sayfanızda partnerin ürünü teklif olarak görünür, partnerinkinde sizinki. Komisyon yalnızca tıklama satışa dönünce alınır.

Bu repo, **kendi altyapısıyla** çalışan mağazayı [Mağaza API'si](https://app.crossandsell.com/developer-docs) üzerinden ağa bağlamak için gereken her şeyi içerir:

| | Paket | Ne işe yarar |
|---|---|---|
| 📦 | [`@crossandsell/sdk`](packages/sdk) | Bütün API uçları için tipli istemci. Çalışırken sıfır bağımlılık, yeniden deneme ve zaman aşımı hazır, `npx @crossandsell/sdk check` |
| ✨ | [`@crossandsell/create-app`](packages/create) | `npm create @crossandsell/app@latest` sihirbazı: Next.js / Express / Node'u algılar, anahtarı denetler, düzenlenmeye hazır dosyaları yazar |
| 🛒 | [`cs-cart/`](cs-cart) | **CS-Cart** ve **Multi-Vendor** 4.18.1+ için ücretsiz eklenti: ürün eşitleme, teklif bloğu, sipariş ve iade bildirimi |

### Dört adımda

1. **Ürünlerinizi gönderin**, hangilerinde partner teklifi görüneceğini seçin.
2. **Teklifleri gösterin**: sunucunuzdan çekin, kart görününce gösterimi sayın.
3. **Ziyaretçi tıklar**, partnerin sayfasına gider. Adreste `cs_click` kimliği olur.
4. **Ödenen siparişi** bu `clickId` ile bildirin. Komisyon yalnız o satıştan hesaplanır.

### Başlangıç

```bash
npm create @crossandsell/app@latest   # sihirbaz
npm install @crossandsell/sdk        # ya da yalnız istemci
npx @crossandsell/sdk check          # kurulumu denetle
```

Node.js SDK ve REST API için [çalışan örnekler](examples/) bölümüne bakın.

### Bilmeniz gerekenler

- 🔐 **Anahtar sunucuda kalır.** `new CrossSell()` tarayıcıda çalışmaz. Mağaza anahtarı `cs_store_` ile başlar; bu repodaki hiçbir kod onu yazdırmaz.
- 🧪 **Önce test modu.** Yeni mağaza test modunda başlar ve yalnız test partnerlerini görür. Kurulum adımları tamamlanınca panelden canlıya geçilir.
- 💱 **Para birimi.** Sipariş TRY ya da TCMB'nin günlük kur yayımladığı bir para birimiyle gelebilir. Komisyon, sipariş gününün TCMB döviz alış kuruyla TL'ye çevrilir.
- 🔁 **Yeniden göndermek güvenli.** Aynı sipariş ikinci kez kayıt açmaz. Kur o an alınamazsa `503 fx_unavailable` döner, sonra yeniden gönderin.
- 🙈 **Kişisel veri yok.** Siparişte yalnız kimlik, adet ve fiyat gider; ad, e-posta, telefon, adres ve ödeme bilgisi gitmez.

### Kodlama ajanıyla çalışıyorsanız

Repodaki [`AGENTS.md`](AGENTS.md) ([`CLAUDE.md`](CLAUDE.md) de bu dosyayı içe aktarır) kodlama ajanlarına bu reponun kurallarını verir: herkese açık istemci sözleşmesi, kodda ve logda sır yok, çalışırken sıfır bağımlılık, sahte `fetch` ile test, iki dilli belge. Kendi mağazanıza Cross&Sell kurduracaksanız yukarıdaki İngilizce brief'i ajana verebilirsiniz.

### Katkı

`pnpm install`, `pnpm build`, `pnpm test`, `pnpm typecheck`. Yayın `v*` etiketiyle otomatik yapılır (npm Trusted Publishing, jeton saklanmaz).

---

<p align="center"><a href="SECURITY.md">Security</a> · <a href="CONTRIBUTING.md">Contributing</a> · <a href="CODE_OF_CONDUCT.md">Code of Conduct</a></p>

<p align="center"><sub>MIT © 2026 KLC Yazılım (Cross&Sell) · <a href="https://crossandsell.com">crossandsell.com</a></sub></p>
