# @crossandsell/create-app

**Türkçe** · [English](#english)

Var olan Node.js projenize [Cross&Sell Mağaza API'sini](https://crossandsell.com/developer-docs) birkaç soruda kurar.

```bash
npm create @crossandsell/app@latest
# pnpm create @crossandsell/app · yarn create @crossandsell/app · bun create @crossandsell/app
```

Projenizin kök klasöründe (package.json'un olduğu yerde) çalıştırın.

## Ne yapar

1. **Algılar:** proje türü (Next.js App Router, Express ya da diğer Node), paket yöneticisi (kilit dosyasından), TypeScript (`tsconfig.json`), `src/` düzeni.
2. **Sorar:** proje türünü onaylatır ve API anahtarınızı ister (gizli giriş; `cs_store_` ile başlamalı). Anahtarı panelden alın: https://app.crossandsell.com/panel
3. **Anahtarı denetler:** mağaza adını ve modu (Test / Canlı) gösterir. Anahtar hiçbir çıktıda yazdırılmaz.
4. **Ortam dosyasına yazar:** Next.js'te `.env.local`, diğerlerinde `.env` → `CROSSANDSELL_API_KEY=…`. Değişken zaten varsa sorar; dosya `.gitignore`'da değilse ekler.
5. **Dosyaları oluşturur** (TypeScript projesinde `.ts`/`.tsx`, değilse `.js`/`.jsx` (Next.js) ya da `.mjs`). Var olan bir dosyanın üzerine sormadan yazmaz.
6. **`@crossandsell/sdk` paketini kurar** (onay sorar).
7. **Sıradaki adımları** gösterir.

## Oluşan dosyalar

| Dosya | Ne işe yarar |
|---|---|
| `crossandsell/client` | Tek `CrossSell` örneği (`crossSell()`); anahtar ortamdan okunur |
| `crossandsell/sync-products` | `toProductInput(urun)` eşleme şablonu (TODO yorumlarıyla) ve `syncProducts(liste)` (500'lük gruplar) |
| `crossandsell/report-order` | Ödeme tamamlanınca `reportOrder(siparis)`; `cs_click` değerini çerezden okumak için `clickIdFromCookie` |
| **Next.js:** `app/api/crossandsell/offers/route` | `GET` teklif ucu (`product_id`, `visitor`), yanıt `no-store`, hatada boş liste |
| **Next.js:** `components/CrossSellOffers` | İstemci bileşeni: teklifleri çeker, kartları çizer, kart görününce `impression_url`'i bir kez çağırır, tıklamada `click_url`'e gider |
| **Express:** `crossandsell/router` | Aynı `GET /crossandsell/offers` ucu; `app.use(crossSellRouter)` |
| **Express:** `crossandsell/offers-snippet.html` | Aynı davranışın düz JS sürümü (ürün sayfası şablonuna) |
| `public/.well-known/crossandsell-verification.txt` | Alan adınız henüz doğrulanmadıysa doğrulama kodu |

`src/` klasörü varsa kod oraya yazılır. Teklif bileşeni ve parçacık, adreste `cs_click` varsa onu 7 günlük `cs_click` çerezine kaydeder; siparişte `reportOrder`'a `clickId` olarak verin.

## Seçenekler

```bash
npm create @crossandsell/app@latest -- --yes --framework express --no-install
```

| Seçenek | Anlamı |
|---|---|
| `--yes` | Soru sormaz; anahtarı `CROSSANDSELL_API_KEY` ortam değişkeninden alır; var olan dosyaların üzerine yazmaz |
| `--framework next\|express\|node` | Algılanan proje türünü geçersiz kılar |
| `--no-install` | `@crossandsell/sdk` paketini kurmaz |
| `--dry-run` | Hiçbir şey yazmaz; yapılacakları listeler |
| `--help` | Yardım |

Dil `LANG` ortam değişkenine göre seçilir (`tr…` ise Türkçe, değilse İngilizce).

## Sonra

1. Ürünlerinizi gönderin: `syncProducts(urunler)`.
2. Panelde ürün seçin ya da `crossSell().selection.set({ selected_ids, offer_ids })`.
3. Ürün sayfasına teklifleri koyun: `<CrossSellOffers productId={urun.id} />` (Express'te `offers-snippet.html`).
4. Kurulumu denetleyin: `npx @crossandsell/sdk check`.

Express ve düz Node `.env` dosyasını kendiliğinden okumaz: `node --env-file=.env` (Node 20.6+) ya da `dotenv` kullanın.

Belgeler: https://crossandsell.com/developer-docs · Lisans: MIT

---

## English

Sets up the [Cross&Sell Store API](https://crossandsell.com/developer-docs) in your existing Node.js project in a few questions.

```bash
npm create @crossandsell/app@latest
# pnpm create @crossandsell/app · yarn create @crossandsell/app · bun create @crossandsell/app
```

Run it in your project root (where package.json is).

### What it does

1. **Detects** the project type (Next.js App Router, Express or other Node), package manager (from the lockfile), TypeScript (`tsconfig.json`) and a `src/` layout.
2. **Asks** you to confirm the project type and enter your API key (hidden input; must start with `cs_store_`). Get your key in the panel: https://app.crossandsell.com/panel
3. **Checks the key** and shows your store name and mode (Test / Live). The key is never printed.
4. **Writes your env file:** `.env.local` for Next.js, `.env` otherwise → `CROSSANDSELL_API_KEY=…`. Asks if the variable already exists; adds the file to `.gitignore` if it is not covered.
5. **Creates files** (`.ts`/`.tsx` in TypeScript projects, otherwise `.js`/`.jsx` (Next.js) or `.mjs`). Never overwrites an existing file without asking.
6. **Installs the `@crossandsell/sdk` package** (asks first).
7. **Shows the next steps.**

### Files

| File | Purpose |
|---|---|
| `crossandsell/client` | A single `CrossSell` instance (`crossSell()`); the key comes from the environment |
| `crossandsell/sync-products` | `toProductInput(product)` mapping template (with TODO comments) and `syncProducts(list)` (batches of 500) |
| `crossandsell/report-order` | `reportOrder(order)` once the order is paid; `clickIdFromCookie` reads the `cs_click` value from the cookie |
| **Next.js:** `app/api/crossandsell/offers/route` | `GET` offers route (`product_id`, `visitor`), `no-store` response, empty list on error |
| **Next.js:** `components/CrossSellOffers` | Client component: fetches offers, renders cards, calls `impression_url` once when a card is visible, sends clicks to `click_url` |
| **Express:** `crossandsell/router` | The same `GET /crossandsell/offers` route; `app.use(crossSellRouter)` |
| **Express:** `crossandsell/offers-snippet.html` | The same behaviour in plain JS (for your product page template) |
| `public/.well-known/crossandsell-verification.txt` | Verification code, if your domain is not verified yet |

If a `src/` folder exists, code goes there. The offers component and snippet store a `cs_click` URL value in a 7-day `cs_click` cookie; pass it to `reportOrder` as `clickId`.

### Options

```bash
npm create @crossandsell/app@latest -- --yes --framework express --no-install
```

| Option | Meaning |
|---|---|
| `--yes` | No questions; reads the key from `CROSSANDSELL_API_KEY`; never overwrites existing files |
| `--framework next\|express\|node` | Overrides the detected project type |
| `--no-install` | Does not install the `@crossandsell/sdk` package |
| `--dry-run` | Writes nothing; lists the planned changes |
| `--help` | Help |

The language follows `LANG` (Turkish for `tr…`, English otherwise).

### Afterwards

1. Send your products: `syncProducts(products)`.
2. Select products in the panel or call `crossSell().selection.set({ selected_ids, offer_ids })`.
3. Show offers on your product page: `<CrossSellOffers productId={product.id} />` (`offers-snippet.html` for Express).
4. Check your setup: `npx @crossandsell/sdk check`.

Express and plain Node do not read `.env` on their own: use `node --env-file=.env` (Node 20.6+) or `dotenv`.

Docs: https://crossandsell.com/developer-docs · License: MIT
