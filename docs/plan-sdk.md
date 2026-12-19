# İş 1: `crossandsell` istemci paketi (`packages/sdk`)

Önce `AGENTS.md`'yi oku; sözleşme ve kurallar orada.

## Yapılacak
1. `packages/sdk/package.json`: ad `crossandsell`, sürüm `0.1.0`, `license: MIT`, `repository: github:bugraceeylan/crossandsell-sdk` (directory `packages/sdk`), `engines.node >=18.18`, `bin: { "crossandsell": "./dist/cli.js" }`, `exports` (import/require/types), `files: ["dist","README.md"]`, scriptler `build` (tsup), `test` (vitest run), `typecheck` (tsc --noEmit), `gen`.
2. `gen`: `openapi-typescript ../../openapi/store-v1.json -o src/schema.ts` (devDependency). Oluşan `src/schema.ts` commit'lenir. Herkese açık tipler (`Store`, `Product`, `ProductInput`, `SelectionInput`, `Selection`, `Offer`, `OrderInput`) bu dosyadan türetilir.
3. `src/client.ts`: `CrossSell` sınıfı ve kaynaklar (`store`, `products`, `selection`, `offers`, `orders`, `events`, `domain`), sözleşmedeki imzalarla. `Authorization: Bearer <apiKey>`, `User-Agent: crossandsell-node/<sürüm>`. Sorgu parametreleri OpenAPI adlarıyla.
   - Zaman aşımı `AbortController` ile.
   - Yeniden deneme: 429'da `Retry-After` saniyesi kadar (üst sınır 30 sn), 5xx ve ağ hatasında 0,5 → 1 sn üstel; `maxRetries` kadar. POST `/orders` yalnız 429'da yeniden denenir (çift sipariş riski).
   - Hata gövdesi OpenAPI `Error` şemasına göre `CrossSellError`'a çevrilir; `requestId` yanıt başlığından (varsa).
   - Anahtar `cs_store_` ile başlamıyorsa kurucu açık bir hata verir. Anahtar hiçbir hata mesajında görünmez.
   - Tarayıcı koruması (`typeof window !== 'undefined'` ve `dangerouslyAllowBrowser` yoksa hata).
4. `src/cli.ts` → `npx crossandsell check`:
   - Anahtarı `CROSSANDSELL_API_KEY` ortam değişkeninden ya da çalışma klasöründeki `.env`'den okur (basit ayrıştırma, bağımlılık yok); `--key` bayrağı yok (kabuk geçmişine düşmesin).
   - `GET /store` çağırır, mod (test/canlı) ve mağaza adını yazar, sonra kurulum adımlarını ✓ / ✗ ile listeler: Anahtar, Alan adı (`domainVerified`), Ürünler (`catalogCount > 0`), Seçim (`selectedCount > 0`), Vitrin (`scriptInstalled`), Sipariş ("panelden kontrol edin": API bunu döndürmüyor). Alan adı doğrulanmadıysa `/.well-known/crossandsell-verification.txt` dosyasına `verificationCode` değerinin konacağını söyler.
   - Çıkış kodu: hepsi tamamsa 0, değilse 1. Dil `LANG`'a göre TR/EN.
5. Testler (`vitest`, sahte `fetch`): her uç doğru yöntem/yol/gövde; sorgu parametreleri; 429 + Retry-After; 5xx yeniden deneme; POST /orders 5xx'te yeniden denenmez; zaman aşımı; hata dönüşümü; anahtar hata mesajında yok; tarayıcı koruması; CLI çıktısı (TR ve EN) ve çıkış kodu.
6. `packages/sdk/README.md`: kurulum, 4 adımlık hızlı başlangıç (ürün gönder → seç → teklif göster → sipariş bildir), hata yakalama, `check` komutu. Üstte TR, altta EN. Belgeler: https://crossandsell.com/developer-docs
7. **Bu iş için izinli kök dosyalar:** `.github/workflows/ci.yml` (push/PR'da Node 18 ve 22 ile `pnpm install --frozen-lockfile`, build, typecheck, test) ve `.github/workflows/release.yml` (`v*` etiketinde iki paketi `pnpm -r publish --access public --provenance --no-git-checks` ile yayınlar; `NPM_TOKEN` sırrı, `id-token: write` izni). `pnpm-lock.yaml` oluşur, o da kalır.

## Yapma
`packages/create` klasörüne dokunma (başka ajan çalışıyor). Commit, push, `npm publish` yok.

## Rapor
Değişen dosyalar, komut çıktılarının özeti (build/test/typecheck), doğrulanmayanlar. Türkçe, kısa.
