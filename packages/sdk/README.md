# Cross&Sell SDK

[Türkçe](#türkçe) · [English](#english)

## Türkçe

Cross&Sell Mağaza API’si için TypeScript istemcisi. Node.js 18.18 ve üzerini destekler. API anahtarını sunucuda `CROSSANDSELL_API_KEY` ortam değişkeninde saklayın.

```sh
npm install @crossandsell/sdk
```

### Dört adımda başla

```ts
import { CrossSell } from '@crossandsell/sdk';

const cs = new CrossSell({ apiKey: process.env.CROSSANDSELL_API_KEY! });

// 1. Ürünü gönder.
await cs.products.upsert([
  { id: 'sku-1', title: 'Keten çanta', url: 'https://magaza.example/urun/keten-canta' },
]);

// 2. Ürünü seç ve iş ortağı tekliflerini aç.
await cs.selection.set({ selected_ids: ['sku-1'], offer_ids: ['sku-1'] });

// 3. Bu ziyaretçiye gösterilecek teklifleri sunucuda al.
const { data: offers } = await cs.offers.list({
  product_id: 'sku-1',
  visitor: 'visitor-123',
});
// Teklif görünür olduğunda tarayıcıdan impression_url adresini çağır.
// Alıcıyı click_url adresine yönlendir.

// 4. Ödemesi tamamlanan siparişi bildir.
await cs.orders.create({
  id: 'order-123',
  createdAt: new Date().toISOString(),
  lines: [{ productId: 'sku-1', quantity: 1, unitPrice: 450 }],
});
```

Açılış adresinde `cs_click` varsa siparişle ilişkilendirin ve `orders.create` çağrısında `clickId` olarak gönderin. `currency` varsayılanı TRY; TCMB'nin günlük kur yayımladığı her para birimi (EUR, USD…) kabul edilir, komisyon sipariş gününün kuruyla TL'ye çevrilir. Kur o an alınamazsa `503 fx_unavailable` döner: aynı siparişi sonra yeniden gönderin, yeni kayıt oluşmaz. Alan adınızı doğrulamak için `store.get()` ile aldığınız `verificationCode` değerini alan adınızda `/.well-known/crossandsell-verification.txt` dosyasına koyup `domain.verify()` çağırın.

### Hata yakalama

```ts
import { CrossSellError } from '@crossandsell/sdk';

try {
  await cs.store.get();
} catch (error) {
  if (!(error instanceof CrossSellError)) throw error;
  console.error(error.status, error.code, error.requestId);
}
```

İstemci, geçici hatalarda varsayılan olarak en fazla iki kez yeniden dener. Sipariş oluşturma isteği yalnızca HTTP 429 yanıtında yeniden denenir.

### Kurulumu kontrol et

```sh
npx @crossandsell/sdk check
```

Komut anahtarı `CROSSANDSELL_API_KEY` ortam değişkeninden veya çalışma klasöründeki `.env` dosyasından okur. Çıktı `LANG` değerine göre Türkçe veya İngilizcedir. Sipariş adımını panelden kontrol edin. Komut, API üzerinden kontrol edilen adımların tamamı geçtiğinde `0`, aksi durumda `1` döndürür.

[Geliştirici belgeleri](https://app.crossandsell.com/developer-docs)

## English

TypeScript client for the Cross&Sell Store API. Supports Node.js 18.18 and later. Store your API key in the server-side `CROSSANDSELL_API_KEY` environment variable.

```sh
npm install @crossandsell/sdk
```

### Quick start in four steps

```ts
import { CrossSell } from '@crossandsell/sdk';

const cs = new CrossSell({ apiKey: process.env.CROSSANDSELL_API_KEY! });

// 1. Send a product.
await cs.products.upsert([
  { id: 'sku-1', title: 'Linen bag', url: 'https://shop.example/products/linen-bag' },
]);

// 2. Select the product and enable partner offers.
await cs.selection.set({ selected_ids: ['sku-1'], offer_ids: ['sku-1'] });

// 3. Fetch offers for this visitor from your server.
const { data: offers } = await cs.offers.list({
  product_id: 'sku-1',
  visitor: 'visitor-123',
});
// Call impression_url from the browser when the offer becomes visible.
// Send shoppers to click_url.

// 4. Report the paid order.
await cs.orders.create({
  id: 'order-123',
  createdAt: new Date().toISOString(),
  lines: [{ productId: 'sku-1', quantity: 1, unitPrice: 450 }],
});
```

If the landing URL contains `cs_click`, associate it with the order and pass it as `clickId` to `orders.create`. `currency` defaults to TRY; any currency with a daily Central Bank of Türkiye (TCMB) rate (EUR, USD…) is accepted and commission is converted to TRY at the order date's rate. If rates are briefly unavailable you get `503 fx_unavailable`: resend the same order later, nothing is duplicated. To verify your domain, put the `verificationCode` returned by `store.get()` in `/.well-known/crossandsell-verification.txt` on your domain, then call `domain.verify()`.

### Handle errors

```ts
import { CrossSellError } from '@crossandsell/sdk';

try {
  await cs.store.get();
} catch (error) {
  if (!(error instanceof CrossSellError)) throw error;
  console.error(error.status, error.code, error.requestId);
}
```

By default, the client retries transient failures up to twice. Order creation retries only on HTTP 429.

### Check your setup

```sh
npx @crossandsell/sdk check
```

The command reads your key from the `CROSSANDSELL_API_KEY` environment variable or the `.env` file in the current directory. Output is Turkish or English according to `LANG`. Verify the order step in the dashboard. The command exits with `0` when all API checks pass and `1` otherwise.

[Developer documentation](https://app.crossandsell.com/developer-docs)
