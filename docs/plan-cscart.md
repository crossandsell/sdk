# İş 3: CS-Cart eklentisi (`cs-cart/`)

Önce `AGENTS.md`'yi oku (kurallar; npm sözleşmesi bu iş için yalnız bilgi). Bu iş PHP: `cs-cart/` klasöründe çalış, başka klasöre dokunma. Commit, push, yayın yok.

## Amaç
CS-Cart (ve Multi-Vendor) mağazası Cross&Sell'e Mağaza API'si üzerinden bağlansın. Eklenti CS-Cart Marketplace'te **ücretsiz** yayınlanacak; mağaza Cross&Sell hesabını app.crossandsell.com/panel'de açar, oradan aldığı `cs_store_…` anahtarını eklenti ayarına yapıştırır. API tanımı: `openapi/store-v1.json`. Belgeler: https://crossandsell.com/developer-docs

## Eklenti ne yapar
1. **Ayarlar** (`addon.xml` `<settings>`): API anahtarı (`password`), teklif bloğu açık/kapalı, başlık metni, en fazla teklif sayısı (1–6). Kaydedince `GET /store` ile anahtarı dener; mağaza adı ve Test/Canlı modunu ayar sayfasında gösterir. Anahtar hiçbir logda, hata mesajında, şablonda görünmez.
2. **Ürün gönderme:** ürün eklenince/güncellenince ilgili ürünü `PUT /products` ile gönderir (alanlar OpenAPI `ProductInput`); ayrıca ayar sayfasında "Tüm ürünleri gönder" düğmesi (sayfalı, toplu, 429'da `Retry-After`'a uyar). Silinen ürün → `DELETE /products/{id}`. Ürün seçimi Cross&Sell panelinde yapılır.
3. **Ürün sayfası teklif bloğu:** ürün sayfasında (TPL hook) sunucu tarafında `GET /offers?product_id=…&visitor=…&placement=product_page`; `visitor` eklentinin koyduğu rastgele birinci taraf çerezi. Hata ya da zaman aşımında (≤2 sn) blok hiç çizilmez, sayfa bozulmaz. Kartlar: görsel, başlık, fiyat, partner mağaza adı; bağlantı `click_url`. Kart görünür olunca `impression_url` tarayıcıdan bir kez çağrılır (küçük JS, IntersectionObserver). Yanıt paylaşılan önbelleğe girmez (her `impression_url` ziyaretçiye bağlı).
4. **Tıklama kimliği:** partner teklifinden gelen ziyaretçinin URL'sindeki `cs_click` değeri 7 gün birinci taraf çerezde tutulur.
5. **Sipariş bildirimi:** sipariş ödendi durumuna geçince (doğru PHP hook'unu CS-Cart Hook Database'ten bul, tahmin etme) `POST /orders` (OpenAPI `OrderInput`; `clickId` çerezden). Tam iade/iptal → `POST /orders/{id}/refund`. Aynı sipariş iki kez bildirilmez (eklenti tablosunda işaret).
6. **Alan adı doğrulama:** `GET /store` `domainVerified: false` ve `verificationCode` dönerse `/.well-known/crossandsell-verification.txt` adresinden o içeriği sunar (dosya yazmak ya da yönlendirme kuralı, hangisi CS-Cart'ta güvenliyse), ayar sayfasında "Doğrula" düğmesi `POST /domain/verify` çağırır.
7. **Multi-Vendor:** mağaza düzeyinde tek anahtar (kök yönetici). Satıcı bazlı bağlantı bu sürümde yok; `addon.xml`'de `core_edition` hem ULTIMATE hem MULTIVENDOR.

## Teknik
- CS-Cart 4.18+ (güncel 4.22.x), PHP 7.4–8.3 uyumlu. Scheme 3.0 `addon.xml`, `init.php` (`fn_register_hooks`), `func.php` (`fn_crossandsell_<hook>`), `schemas/`, `design/themes/responsive/templates/addons/crossandsell/hooks/...`, dil değişkenleri **en, tr, ru** (`var/langs/<lang>/addons/crossandsell.po`).
- HTTP: CS-Cart'ın kendi `Tygh\Http` sınıfı; ayrı bağımlılık yok. Küçük bir `Crossandsell\Client` PHP sınıfı (ileride Composer paketi olacak; CS-Cart'a bağımlı olmasın).
- Kod kapalı değil (ionCube yok), MIT.
- Testler: `Client` ve saf yardımcılar için PHPUnit (sahte HTTP). CS-Cart'a bağlı kısımlar için kurulum yapılmadan doğrulanamayanları raporda açıkça yaz.
- Paket: `cs-cart/build.sh` → `crossandsell.tgz` (marketplace yüklemesi için; `addon.xml` sürüm `1.0.0`).
- `cs-cart/README.md` TR + EN: kurulum, ayarlar, ne gönderilir, gizlilik (yalnız vitrinde açık ürün bilgisi, müşteri kişisel verisi gönderilmez; siparişte yalnız sipariş no, ürün kimliği, tutar ve tıklama kimliği; OpenAPI'deki `OrderInput`'a göre doğrula).
- Hook adlarını, şablon hook yerlerini ve ayar tiplerini docs.cs-cart.com ve CS-Cart Hook Database'ten doğrula; raporda hangisini nereden doğruladığını yaz.

## Rapor
Değişen dosyalar, test çıktısı, gerçek CS-Cart kurulumu olmadan doğrulanamayanlar listesi. Türkçe, kısa.
