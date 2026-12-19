# İş 2: `create-crossandsell` kurulum sihirbazı (`packages/create`)

Önce `AGENTS.md`'yi oku; sözleşme ve kurallar orada. `crossandsell` paketini başka bir ajan aynı anda yazıyor: **sözleşmedeki arayüze göre kodla**, onun klasörüne dokunma. Bağımlılık `"crossandsell": "workspace:^"`.

## Kullanıcı ne yaşar
Mağazanın yazılımcısı kendi projesinin kökünde şunu çalıştırır:
```
npm create crossandsell@latest
```
1. **Algılama:** `package.json` var mı, framework (`next` → Next.js App Router, `express` → Express, yoksa "Diğer Node"), paket yöneticisi (kilit dosyasından: pnpm/yarn/bun/npm), TypeScript mi (`tsconfig.json`). `package.json` yoksa açık bir mesajla çıkar (bu sihirbaz var olan projeye kurar).
2. **Sorular** (`@clack/prompts`): framework onayı; API anahtarı (şifre girişi, `cs_store_` öneki denetimi; panelden alınacağı adres: https://app.crossandsell.com/panel).
3. **Anahtar denetimi:** `new CrossSell({ apiKey }).store.get()` → mağaza adı ve mod (Test / Canlı) yazılır. Hata olursa anlaşılır mesaj, anahtar ekrana basılmaz.
4. **Ortam dosyası:** Next.js'te `.env.local`, diğerlerinde `.env` → `CROSSANDSELL_API_KEY=...`. Değişken zaten varsa sorar. `.gitignore`'da yoksa ekler.
5. **Dosyalar** (TS projesinde `.ts`/`.tsx`, değilse `.mjs`/`.jsx`; var olan dosyanın üstüne **asla** sormadan yazmaz):
   - `crossandsell/client` : tek `CrossSell` örneği.
   - `crossandsell/sync-products` : `toProductInput(urun)` eşleme şablonu (TODO yorumlarıyla, alanlar OpenAPI `ProductInput`'tan) ve `syncProducts(liste)`.
   - `crossandsell/report-order` : ödeme tamamlanınca çağrılacak `reportOrder(...)`; `clickId`'nin `cs_click` sorgu parametresinden ya da çerezinden nasıl alınacağı yorumda (OpenAPI `OrderInput` ve `/orders` açıklamasına göre).
   - **Next.js:** `app/api/crossandsell/offers/route.ts` (`product_id` + `visitor` ile `cs.offers.list`, yanıt `no-store`; hata olursa boş liste) ve `components/CrossSellOffers.tsx` (istemci bileşeni: uçtan çeker, kartları çizer, kart görünür olunca `impression_url`'i bir kez çağırır (IntersectionObserver), tıklamada `click_url`'e gider; ziyaretçi kimliği `localStorage`'da rastgele).
   - **Express:** `crossandsell/router` (aynı `GET /crossandsell/offers` ucu) ve `crossandsell/offers-snippet.html` (aynı davranışın düz JS sürümü).
   - **Alan adı:** `store.get()` `domainVerified: false` ve `verificationCode` dönerse `public/.well-known/crossandsell-verification.txt` dosyasına yazar (Next.js `public/` otomatik sunar; Express'te `express.static('public')` gerektiğini söyler), sonra "Doğrulamak için deploy edip panelden ya da `npx crossandsell check` ile kontrol edin" der.
6. **Kurulum:** algılanan paket yöneticisiyle `crossandsell` eklenir (onay sorar).
7. **Son ekran:** oluşturulan dosyalar listesi, sıradaki 3 adım (ürünleri `syncProducts` ile gönder, panelde ürün seç ya da `cs.selection.set`, sayfaya `<CrossSellOffers productId=... />` koy), `npx crossandsell check`.

## Bayraklar
`--yes` (soru sormaz; anahtarı `CROSSANDSELL_API_KEY` ortam değişkeninden alır), `--framework next|express|node`, `--no-install`, `--dry-run` (hiçbir şey yazmaz, yazacaklarını listeler), `--help`. Dil `LANG`'a göre TR/EN.

## Kalite
- Şablonlar `templates/` altında düz dosyalar; üretilen kod çalışır ve tipleri doğru (Next.js 14/15, Express 4/5).
- Testler (`vitest`, geçici klasörler, sahte `fetch`): framework/paket yöneticisi/TS algılama; her framework için oluşan dosya listesi ve içerik anlık görüntüsü; üstüne yazmama; `.gitignore` eklemesi; `--dry-run` hiçbir şey yazmaz; anahtar hiçbir çıktıda yok; `--yes` yolu.
- `packages/create/README.md`: TR üstte, EN altta; ne yaptığı, bayraklar, oluşan dosyalar.
- `package.json`: ad `create-crossandsell`, sürüm `0.1.0`, MIT, `bin: { "create-crossandsell": "./dist/index.js" }`, `files: ["dist","templates","README.md"]`, `engines.node >=18.18`, `repository` (directory `packages/create`).

## Yapma
`packages/sdk`, kök dosyaları ve `.github/` dokunma. Commit, push, `npm publish` yok.

## Rapor
Değişen dosyalar, build/test/typecheck özeti, doğrulanmayanlar. Türkçe, kısa. Raporu Claude'un `/beyin-kontrol [123781]` oturumuna gönder.
