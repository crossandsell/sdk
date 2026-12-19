# Cross&Sell · CS-Cart / Multi-Vendor 1.0.0

[English](#english) · [Hook Database](#hooks) · [MIT](app/addons/crossandsell/LICENSE)

## Türkçe

Ücretsiz eklenti CS-Cart 4.18.1 ve sonrası, PHP 7.4–8.3 ve Responsive teması için hazırlanmıştır. HTTPS ve [Cross&Sell hesabı](https://app.crossandsell.com/panel) gerekir. Tek bağlantıyı kök yönetici yönetir. Multi-Vendor satıcılarının ayrı anahtarı yoktur.

### Kurulum ve ayarlar

1. Kaynak koddan kuruyorsanız bu klasörde `./build.sh` çalıştırın. Yönetim panelinde **Eklentiler → Eklentileri yönet → Eklenti yükle** yoluyla `crossandsell.tgz` dosyasını yükleyip Cross&Sell’i etkinleştirin.
2. Tüm mağazalar görünümünde eklenti ayarlarını açın. Panelden aldığınız mağaza anahtarını parola alanına yapıştırıp kaydedin. Bağlantı sınaması başarılıysa mağaza adı ve **Test** ya da **Canlı** görünür. Anahtar şifreli saklanır. Boş bırakmak mevcut anahtarı korur. Hatalı yeni anahtar önceki bağlantıyı değiştirmez.
3. Alan adı doğrulanmadıysa eklenti, kayıtlı alan adı mağazayla eşleştiğinde doğrulama kodunu mağaza kökündeki `/.well-known/crossandsell-verification.txt` dosyasına yazar. **Doğrula** düğmesine basın. Yazma izni yoksa, mağaza alt dizindeyse veya farklı içerikli bir dosya varsa paneldeki kodu alan adının HTTPS kökünde o adresten sunun. Dosya herkese açık olmalı. Eklenti başka bir dosyanın veya sembolik bağlantının üzerine yazmaz.
4. **Tüm ürünleri gönder** işlemi bitene kadar sekmeyi açık tutun. Ürünler 100’lük sayfalarla gönderilir. Hız sınırında aynı sayfa `Retry-After` süresinden sonra sınırlı sayıda tekrar denenir. Hata sonrası tekrar başlatabilirsiniz. Aynı kimlikteki kayıtlar güncellenir. Ürünleri [panelden](https://app.crossandsell.com/panel) seçip tekliflerini açın. API katalog sınırı 5.000 üründür.
5. Teklif bloğunu açıp kapatabilir, başlığı ve kart sayısını (1–6, varsayılan 3) seçebilirsiniz. Başlığı boş bırakırsanız çeviri kullanılır. CDN veya sayfa önbelleğinde `crossandsell.offers` isteklerini ve `cs_click` içeren ziyaretleri önbellek dışında tutun.
6. Mağaza tam iade için özel sipariş durumu kullanıyorsa onu seçin. Kısmi iadede kullanılan bir durumu seçmeyin. İptal (`I`) otomatik bildirilir. Ödeme alındı olarak işaretlenen durumlar (varsayılan `P`, `C`) siparişi bildirir. Başarılı gönderim ve tam iade sipariş başına birer kez işaretlenir. Bağlantı hatası sonrası uygun durum yeniden işlendiğinde tekrar denenebilir. Arka planda sürekli çalışan bir kuyruk yoktur.

### Gönderilen bilgiler ve gizlilik

- Yalnız herkese açık aktif ürünlerin kimliği, adı, HTTPS bağlantısı, varsa görsel bağlantısı, herkese açık fiyatı, para birimi ve etkinlik durumu gönderilir. Ürün kaydedilince güncellenir. Silinince veya kayıtta görünürlüğünü yitirince katalogdan kaldırma isteği yapılır. Kilitli teklifler için panelden işlem gerekebilir.
- Sunucu ürün kimliğini, `product_page` yerleşimini ve rastgele `cs_visitor` kimliğini gönderir. Bu birinci taraf çerezi 30 gün, bağlantıdan gelen `cs_click` çerezi 7 gün geçerlidir. İkisi de Secure, HttpOnly ve SameSite=Lax kullanır. Sipariş oluşturulurken tıklama kimliği gecikmeli ödeme için yerel kayda alınır ve başarılı bildirimde temizlenir.
- Teklif yanıtı ortak önbelleğe girmez. Hata veya iki saniyelik zaman aşımında blok gizlenir. Kart görünür olduğunda tarayıcı gösterim bağlantısını bir kez çağırır. Görsel, gösterim ve tıklama isteklerinde ilgili sunucu tarayıcının IP adresini görebilir. Mağazanızın çerez ve gizlilik bildirimlerini buna göre düzenleyin.
- Siparişte yalnız sipariş kimliği, oluşturulma zamanı, mağazanın ana para birimi, varsa tıklama kimliği ve satırların ürün kimliği, adedi ve indirim sonrası vergi dâhil birim fiyatı gönderilir. Kargo ve ödeme ek ücretleri hariçtir. Ad, e-posta, telefon, adres ve ödeme bilgileri gönderilmez. En fazla 8 günlük siparişler kabul edilir. Komisyon, sipariş gününün TCMB döviz alış kuruyla TL'ye çevrilir; TCMB'nin kur yayımlamadığı para birimleri kabul edilmez. Çok satıcılı siparişlerde ana kayıt atlanır. Kısmi iade desteklenmez.

## English

This free add-on targets CS-Cart and Multi-Vendor 4.18.1+, PHP 7.4–8.3 and the Responsive theme. It requires HTTPS and a [Cross&Sell account](https://app.crossandsell.com/panel). One root administrator manages a single connection for the installation. Vendors do not have separate keys.

### Installation and settings

1. From source, run `./build.sh` here. Upload `crossandsell.tgz` under **Add-ons → Manage add-ons → Upload add-on** and activate Cross&Sell.
2. In All stores mode, open the add-on settings, paste the store key from the panel into the password field and save. A successful check shows the store name and **Test** or **Live**. The key is encrypted at rest. Leave the field blank to keep it. An invalid replacement preserves the previous connection.
3. For an unverified store with a matching domain, the add-on writes the verification code to `/.well-known/crossandsell-verification.txt` under the store root. Click **Verify domain**. If permissions, a subdirectory installation or an existing file prevent publication, serve the code from the panel at that public HTTPS path on the domain root. The add-on avoids overwriting unrelated files and symlinks.
4. Click **Send all products** and keep the tab open. The add-on sends batches of 100 and retries a rate-limited page a limited number of times after `Retry-After`. Restarting updates existing IDs. The API catalogue limit is 5,000. Select products and enable offers in the [panel](https://app.crossandsell.com/panel).
5. Enable or disable the block, enter an optional heading and choose 1–6 cards (default 3). A blank heading uses the translation. Exclude `crossandsell.offers` and incoming `cs_click` visits from shared page caches and CDNs.
6. If your store uses a custom status exclusively for full refunds, select it. Never select a partial refund status. Cancellation (`I`) is automatic. Statuses marked payment received (normally `P`, `C`) trigger reporting. The add-on records a successful sale and reversal once per order. A later qualifying transition can retry a failed request. There is no background retry queue.

### Data and privacy

- Only active public products are sent, with ID, name, HTTPS link, available image URL, public price, currency and active flag. Saving a product syncs it. Deleting it or making it private on save requests removal. Locked offers may need attention in the panel.
- The server sends the product ID, `product_page` placement and a random first-party `cs_visitor` ID (30 days). The first-party `cs_click` cookie lasts 7 days. Both use Secure, HttpOnly and SameSite=Lax. Checkout saves the click ID locally for delayed payment and clears it after a successful report.
- Responses bypass shared caches. Errors or a two-second timeout leave the block hidden. The browser calls each visible card’s impression URL once. Image, impression and click servers can receive the browser IP address. Reflect these requests in your privacy and cookie notices.
- Orders contain only ID, creation time, the store's primary currency, optional click ID and line product IDs, quantities and discounted tax-inclusive unit prices. Shipping and payment surcharges are excluded. No customer name, email, phone, address or payment details are sent. Orders up to 8 days old are accepted. Commission is converted to TRY at the Central Bank of Türkiye (TCMB) buying rate of the order date; currencies without a TCMB rate are rejected. Parent orders are skipped for split orders. Partial refunds are unsupported.

## Tests / Testler

Run from this folder / Bu klasörde çalıştırın (PHPUnit 9.6, Node.js).

```sh
phpunit --do-not-cache-result tests
node --test tests/*.test.cjs
./build.sh
tar -tzf crossandsell.tgz
```

[Store API](https://crossandsell.com/developer-docs) · [OpenAPI](../openapi/store-v1.json) · [Scheme 3.0](https://docs.cs-cart.com/latest/developer_guide/addons/scheme/scheme3.0_structure.html) · [PHP hooks](https://docs.cs-cart.com/latest/developer_guide/addons/hooking/php_hooks.html) · [TPL hooks](https://docs.cs-cart.com/latest/developer_guide/addons/hooking/tpl_hooks.html)

## Hooks

| Hook | CS-Cart file | Hook Database 4.18.1 | Hook Database 4.22.1 |
|---|---|---|---|
| `before_dispatch` | `fn.control.php` | [431522](https://helpdesk.cs-cart.com/index.php?dispatch=hooks_base.hooks&file_id=431522&items_per_page=1000) | [460021](https://helpdesk.cs-cart.com/index.php?dispatch=hooks_base.hooks&file_id=460021&items_per_page=1000) |
| `settings_update_value_by_id_pre` | `Settings.php` | [430885](https://helpdesk.cs-cart.com/index.php?dispatch=hooks_base.hooks&file_id=430885&items_per_page=1000) | [459373](https://helpdesk.cs-cart.com/index.php?dispatch=hooks_base.hooks&file_id=459373&items_per_page=1000) |
| `update_addon_post` | `fn.addons.php` | [431516](https://helpdesk.cs-cart.com/index.php?dispatch=hooks_base.hooks&file_id=431516&items_per_page=1000) | [460015](https://helpdesk.cs-cart.com/index.php?dispatch=hooks_base.hooks&file_id=460015&items_per_page=1000) |
| `update_product_post` · `delete_product_post` | `fn.products.php` | [431536](https://helpdesk.cs-cart.com/index.php?dispatch=hooks_base.hooks&file_id=431536&items_per_page=1000) | [460036](https://helpdesk.cs-cart.com/index.php?dispatch=hooks_base.hooks&file_id=460036&items_per_page=1000) |
| `create_order_details_post` · `change_order_status_post` | `fn.cart.php` | [431517](https://helpdesk.cs-cart.com/index.php?dispatch=hooks_base.hooks&file_id=431517&items_per_page=1000) | [460016](https://helpdesk.cs-cart.com/index.php?dispatch=hooks_base.hooks&file_id=460016&items_per_page=1000) |
| `products:layout_content` | `views/products/view.tpl` | [432753](https://helpdesk.cs-cart.com/index.php?dispatch=hooks_base.hooks&file_id=432753&items_per_page=1000) | [461283](https://helpdesk.cs-cart.com/index.php?dispatch=hooks_base.hooks&file_id=461283&items_per_page=1000) |
