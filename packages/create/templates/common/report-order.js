// Ödeme tamamlanınca siparişi bildirir; satış, ziyaretçinin geldiği tıklamaya bağlanır.
// Reports an order once it is paid; the sale is linked to the click the shopper came from.
//
// cs_click: Ziyaretçi bir partner teklifinden geldiğinde ürün sayfanızın adresinde `?cs_click=…` olur.
// Bu değeri ilk gelişte saklayın (CrossSellOffers bileşeni / teklif parçacığı bunu `cs_click` çerezine 7 gün yazar)
// ve ödemede `clickId` olarak gönderin. Sunucuda çerezden okumak için `clickIdFromCookie(cookieBaşlığı)`.
// `clickId` olmadan gelen sipariş kabul edilir ama satış sayılmaz; neden yanıttaki `reason` alanında.
// Aynı sipariş yeniden gönderilirse yeni kayıt oluşmaz. Para birimi TRY ya da TCMB'nin kur yayımladığı bir kod (EUR, USD…); komisyon sipariş gününün kuruyla TL'ye çevrilir.
//
// cs_click: When a shopper comes from a partner offer, your product page URL has `?cs_click=…`.
// Keep it on arrival (the CrossSellOffers component / offers snippet stores it in a `cs_click` cookie for 7 days)
// and send it as `clickId` with the paid order. To read it from the cookie on the server: `clickIdFromCookie(cookieHeader)`.
// An order without `clickId` is accepted but not credited; the response `reason` says why.
// Sending the same order again creates nothing new. Currency is TRY or any code with a TCMB daily rate (EUR, USD…); commission is converted to TRY at the order date's rate.
import { crossSell } from './client{{IMPORT_EXT}}';

// TODO: Mağazanızın ana para birimi. / Your store's primary currency.
export const STORE_CURRENCY = 'TRY';

/** @param {string | null | undefined} cookieHeader */
export function clickIdFromCookie(cookieHeader) {
  const match = /(?:^|;\s*)cs_click=([^;]+)/.exec(cookieHeader ?? '');
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

/**
 * TODO: Kendi sipariş modelinize göre eşleyin. / Map from your own order model.
 * createdAt: gelecekte olamaz, 8 günden eski olamaz / not in the future, not older than 8 days.
 * currency: ISO 4217 (TRY, EUR, USD…), yoksa STORE_CURRENCY / defaults to STORE_CURRENCY.
 * unitPrice: ödenen birim fiyat; indirim sonrası, vergi dahil, kargo hariç / paid unit price; after discount, tax included, shipping excluded.
 * @param {{ id: string | number, number?: string | null, createdAt: Date, currency?: string | null, clickId?: string | null, lines: { productId: string | number, quantity: number, unitPrice: number }[] }} order
 */
export async function reportOrder(order) {
  /** @type {import('@crossandsell/sdk').OrderInput} */
  const input = {
    id: String(order.id),
    number: order.number ?? null,
    createdAt: order.createdAt.toISOString(),
    currency: order.currency ?? STORE_CURRENCY,
    clickId: order.clickId ?? null,
    lines: order.lines.map((line) => ({ productId: String(line.productId), quantity: line.quantity, unitPrice: line.unitPrice })),
  };
  return crossSell().orders.create(input);
}
