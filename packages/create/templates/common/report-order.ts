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
import type { OrderInput } from 'crossandsell';
import { crossSell } from './client{{IMPORT_EXT}}';

// TODO: Kendi sipariş modelinize göre değiştirin. / Replace with your own order model.
export interface PaidOrder {
  id: string | number;
  number?: string | null;
  /** Sipariş zamanı: gelecekte olamaz, 8 günden eski olamaz. / Not in the future, not older than 8 days. */
  createdAt: Date;
  clickId?: string | null;
  lines: Array<{
    productId: string | number;
    quantity: number;
    /** Ödenen birim fiyat: indirim sonrası, vergi dahil, kargo hariç. / Paid unit price: after discount, tax included, shipping excluded. */
    unitPrice: number;
  }>;
}

export function clickIdFromCookie(cookieHeader: string | null | undefined): string | null {
  const match = /(?:^|;\s*)cs_click=([^;]+)/.exec(cookieHeader ?? '');
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

export async function reportOrder(order: PaidOrder) {
  const input: OrderInput = {
    id: String(order.id),
    number: order.number ?? null,
    createdAt: order.createdAt.toISOString(),
    currency: 'TRY',
    clickId: order.clickId ?? null,
    lines: order.lines.map((line) => ({ productId: String(line.productId), quantity: line.quantity, unitPrice: line.unitPrice })),
  };
  return crossSell().orders.create(input);
}
