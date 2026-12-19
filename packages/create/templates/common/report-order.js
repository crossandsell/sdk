// Ödeme tamamlanınca siparişi bildirir; satış, ziyaretçinin geldiği tıklamaya bağlanır.
// Reports an order once it is paid; the sale is linked to the click the shopper came from.
//
// cs_click: Ziyaretçi bir partner teklifinden geldiğinde ürün sayfanızın adresinde `?cs_click=…` olur.
// Bu değeri ilk gelişte saklayın (CrossSellOffers bileşeni / teklif parçacığı bunu `cs_click` çerezine 7 gün yazar)
// ve ödemede `clickId` olarak gönderin. Sunucuda çerezden okumak için `clickIdFromCookie(cookieBaşlığı)`.
// `clickId` olmadan gelen sipariş kabul edilir ama satış sayılmaz; neden yanıttaki `reason` alanında.
// Aynı sipariş yeniden gönderilirse yeni kayıt oluşmaz. Beta'da yalnız TRY.
//
// cs_click: When a shopper comes from a partner offer, your product page URL has `?cs_click=…`.
// Keep it on arrival (the CrossSellOffers component / offers snippet stores it in a `cs_click` cookie for 7 days)
// and send it as `clickId` with the paid order. To read it from the cookie on the server: `clickIdFromCookie(cookieHeader)`.
// An order without `clickId` is accepted but not credited; the response `reason` says why.
// Sending the same order again creates nothing new. Only TRY in Beta.
import { crossSell } from './client{{IMPORT_EXT}}';

/** @param {string | null | undefined} cookieHeader */
export function clickIdFromCookie(cookieHeader) {
  const match = /(?:^|;\s*)cs_click=([^;]+)/.exec(cookieHeader ?? '');
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

/**
 * TODO: Kendi sipariş modelinize göre eşleyin. / Map from your own order model.
 * createdAt: gelecekte olamaz, 8 günden eski olamaz / not in the future, not older than 8 days.
 * unitPrice: ödenen birim fiyat; indirim sonrası, vergi dahil, kargo hariç / paid unit price; after discount, tax included, shipping excluded.
 * @param {{ id: string | number, number?: string | null, createdAt: Date, clickId?: string | null, lines: { productId: string | number, quantity: number, unitPrice: number }[] }} order
 */
export async function reportOrder(order) {
  /** @type {import('crossandsell').OrderInput} */
  const input = {
    id: String(order.id),
    number: order.number ?? null,
    createdAt: order.createdAt.toISOString(),
    currency: 'TRY',
    clickId: order.clickId ?? null,
    lines: order.lines.map((line) => ({ productId: String(line.productId), quantity: line.quantity, unitPrice: line.unitPrice })),
  };
  return crossSell().orders.create(input);
}
