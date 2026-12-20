// Ürünlerinizi Cross&Sell'e gönderir. Aynı `id` gelirse ürün güncellenir; istek başına en fazla 500 ürün.
// Sends your products to Cross&Sell. The same `id` updates the product; at most 500 products per request.
import { crossSell } from './client{{IMPORT_EXT}}';

// TODO: Mağazanızın adresi (https, kayıtlı alan adınız). / Your store address (https, your registered domain).
const SITE_URL = '{{SITE_URL}}';
// TODO: Fiyatların para birimi (ISO 4217). / Currency of your prices (ISO 4217).
const STORE_CURRENCY = 'TRY';

/**
 * TODO: Alanları kendi ürün modelinize göre eşleyin. / Map the fields from your own product model.
 * @param {{ id: string | number, name: string, slug: string, image?: string | null, price?: number | null, discountedPrice?: number | null, stock?: number | null, categories?: string[], brand?: string | null, isActive?: boolean }} product
 * @returns {import('@crossandsell/sdk').ProductInput}
 */
export function toProductInput(product) {
  return {
    id: String(product.id), // zorunlu, en fazla 128 karakter / required, max 128 chars
    title: product.name, // zorunlu, en fazla 300 / required, max 300
    url: `${SITE_URL}/urun/${product.slug}`, // TODO: zorunlu; https, alan adınızda, ana sayfa değil / required; https, on your domain, not the home page
    imageUrl: product.image ?? null, // https
    price: product.price ?? null,
    salePrice: product.discountedPrice ?? null,
    currency: STORE_CURRENCY, // TODO: ürün fiyatının para birimi / currency of the product price
    stock: product.stock ?? null,
    categories: product.categories?.slice(0, 10) ?? null, // en fazla 10 / max 10
    brand: product.brand ?? null,
    active: product.isActive ?? true,
  };
}

/** @param {Parameters<typeof toProductInput>[0][]} products */
export async function syncProducts(products) {
  const results = [];
  for (let start = 0; start < products.length; start += 500) {
    results.push(await crossSell().products.upsert(products.slice(start, start + 500).map(toProductInput)));
  }
  return results;
}
