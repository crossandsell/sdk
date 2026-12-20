# Cross&Sell SDK: ortak kurallar (Codex ve Claude için)

Bu repo **açık kaynak** ve GitHub'da: [`bugraceeylan/sellcross-sdk`](https://github.com/bugraceeylan/sellcross-sdk). Cross&Sell Mağaza API'sine (`https://api.crossandsell.com/v1`) bağlanan iki npm paketi ve bir CS-Cart eklentisi var. Tanıtım ve hızlı başlangıç: [`README.md`](README.md).

| Klasör | npm adı | Ne işe yarar |
|---|---|---|
| `packages/sdk` | `crossandsell` | İstemci kütüphanesi: geliştirici kendi kodunda `new CrossSell({ apiKey })` der, 10 API ucunu tipli fonksiyonlarla çağırır. Ayrıca `npx crossandsell check` komutu. |
| `packages/create` | `create-crossandsell` | Kurulum sihirbazı: `npm create crossandsell@latest` ile çalışır, soruları sorar, projeye hazır dosyaları yazar, `crossandsell` paketini kurar. |
| `cs-cart` | — | CS-Cart / Multi-Vendor 4.18.1+ eklentisi (PHP 7.4–8.3): ürün eşitleme, teklif bloğu, sipariş ve iade bildirimi. Paket `./build.sh` ile `crossandsell.tgz`. |

API tanımı: `openapi/store-v1.json` (tek kaynak; ana projeden `pnpm openapi:sync` ile kopyalanır, elle düzenlenmez).

## Çalışma kuralları
- Önce `~/.claude/skills/bugra-style/SKILL.md` (Codex: `~/.codex/skills/bugra-style`) oku ve uygula. Kısa, Türkçe rapor; önce sonuç.
- **Yalnız sana verilen paket klasöründe** çalış. Kök dosyalarına (`package.json`, `pnpm-workspace.yaml`, `.github/`, `AGENTS.md`) ve diğer pakete dokunma; gerekirse raporunda yaz, planlayan (Claude, /beyin-kontrol oturumu) ekler. İstisna: brief'in açıkça verdiği dosyalar.
- **Commit atma, push yapma, npm'e yayınlama.** Planlayan kontrol edip commit'ler; push ve yayın Buğra'da.
- **Commit mesajına `Co-Authored-By` satırı eklenmez** (Buğra'nın kararı, yalnız bu repo). Yazar yalnız Buğra görünür.
- Sır yok: API anahtarı koda, teste, loga, README örneğine gerçek değerle girmez. Örnekte `cs_store_test_xxx`. Anahtar hiçbir çıktıda yazdırılmaz (hata mesajı dahil).
- Gerçek API'ye istek atan test yok; testler sahte `fetch` ile.
- Bağımlılık az: `crossandsell` çalışma zamanında **sıfır bağımlılık** (Node 18.18+ yerleşik `fetch`). `create-crossandsell` en fazla `@clack/prompts` ve `picocolors`.
- TypeScript strict, ESM + CJS çift çıktı (`tsup`), `exports` alanı doğru, `types` var. Test `vitest`.
- Metinler (README, CLI çıktısı) Türkçe ve İngilizce. CLI dili `LANG`'a göre (tr ise Türkçe, değilse İngilizce).
- "AI" / "yapay zekâ" yazma; sağlayıcı adı (OpenAI, Neon, Vercel) yazma.

## Ortak sözleşme: `crossandsell` paketinin herkese açık yüzü
İki ajan bu arayüze göre paralel çalışır. Değiştirmek gerekirse önce planlayana yaz.

```ts
import { CrossSell, CrossSellError } from 'crossandsell';
import type { Store, Product, ProductInput, SelectionInput, Selection, Offer, OrderInput } from 'crossandsell';

const cs = new CrossSell({
  apiKey: process.env.CROSSANDSELL_API_KEY!, // zorunlu; cs_store_ ile başlamalı
  baseUrl?: string,        // varsayılan https://api.crossandsell.com/v1
  fetch?: typeof fetch,    // test için
  timeoutMs?: number,      // varsayılan 15000
  maxRetries?: number,     // varsayılan 2 (429 → Retry-After, 5xx/ağ hatası → üstel bekleme)
});

cs.store.get(): Promise<Store>                                 // GET /store
cs.products.upsert(products: ProductInput[]): Promise<...>     // PUT /products (yanıt tipi OpenAPI'den)
cs.products.list(params?): Promise<...>                        // GET /products
cs.products.delete(id: string): Promise<...>                   // DELETE /products/{id}
cs.selection.set(input: SelectionInput): Promise<Selection>    // PUT /products/selection
cs.offers.list(params: { product_id: string; visitor: string; placement?: 'product_page' | 'cart_drawer' | 'cart_page' | 'checkout' | 'thank_you'; demo?: boolean }): Promise<...> // GET /offers
cs.orders.create(input: OrderInput): Promise<...>              // POST /orders
cs.orders.refund(id: string, input?): Promise<...>             // POST /orders/{id}/refund
cs.events.impression(params): Promise<...>                     // GET /events/impression
cs.domain.verify(): Promise<...>                               // POST /domain/verify

class CrossSellError extends Error { status: number; type: string; code?: string; requestId?: string; retryAfter?: number }
```
- Tarayıcıda `new CrossSell` hata fırlatır (anahtar sunucu tarafında kalmalı), `dangerouslyAllowBrowser: true` verilmedikçe.
- Parametre ve yanıt alan adları **OpenAPI'deki gibi**; uydurma alan yok.

## Bitti sayılması (her paket)
`pnpm --filter <paket> build`, `test`, `typecheck` geçer; README TR + EN; raporda değişen dosyalar ve doğrulanmayanlar.

## Bu SDK'yı bir mağazaya kurarken (entegrasyon kuralları)
Bir mağazanın kendi kodunda Cross&Sell kuruyorsan (README'deki "Building with a coding agent" brief'i):
- Anahtar yalnız sunucuda: `CROSSANDSELL_API_KEY` ortam değişkeni. Tarayıcıya gönderilmez, yazdırılmaz.
- Ürünler `products.upsert` (https, mağazanın alan adında), teklif açma `selection.set`.
- Teklifler sunucu ucundan: `offers.list({ product_id, visitor })`; `visitor` kalıcı, anonim kimlik; yanıt `no-store`, hata ya da zaman aşımında blok gizlenir.
- Kart görünür olunca `impression_url` bir kez çağrılır; tıklama `click_url`'e gider.
- Adresteki `cs_click` 7 günlük birinci taraf çerezine yazılır; ödenen siparişte `orders.create` ile `clickId` olarak gider. Satır fiyatı: indirim sonrası, vergi dahil, kargo hariç. Para birimi TRY ya da TCMB kuru olan bir kod.
- Tam iade / iptalde `orders.refund`. Siparişte kişisel veri (ad, e-posta, telefon, adres, ödeme) gönderilmez.
- Bitince `npx crossandsell check`.
