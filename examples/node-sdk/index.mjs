import { CrossSell, CrossSellError } from '@crossandsell/sdk';

const apiKey = process.env.CROSSANDSELL_API_KEY?.trim();
if (!apiKey) {
  console.error('Set CROSSANDSELL_API_KEY to a key from a test-mode store.');
  process.exit(1);
}

const bagId = 'example-linen-bag';
const pouchId = 'example-canvas-pouch';

try {
  const cs = new CrossSell({ apiKey });

  const store = await cs.store.get();
  console.log(`Store: ${store.storeName ?? '(unnamed)'}`);
  if (store.mode !== 'test') throw new Error('This example requires a test-mode store.');
  if (!store.domain) throw new Error('Set a store domain in the dashboard first.');

  const products = await cs.products.upsert([
    { id: bagId, title: 'Linen bag', url: `https://${store.domain}/products/${bagId}`, price: 450, currency: 'TRY' },
    { id: pouchId, title: 'Canvas pouch', url: `https://${store.domain}/products/${pouchId}`, price: 250, currency: 'TRY' },
  ]);
  console.log(`Products upserted: ${products.upserted}`);

  const selection = await cs.selection.set({ selected_ids: [bagId, pouchId], offer_ids: [bagId] });
  console.log(`Products selected: ${selection.selected} (offers enabled: ${selection.offers})`);

  const { data: offers } = await cs.offers.list({ product_id: bagId, visitor: 'example-visitor' });
  console.log(`Offers found: ${offers.length}`);

  const order = await cs.orders.create({
    id: 'example-order-1',
    createdAt: new Date().toISOString(),
    currency: 'TRY',
    lines: [{ productId: bagId, quantity: 1, unitPrice: 450 }],
  });
  console.log(`Order accepted (attributed: ${order.attributed})`);
} catch (error) {
  if (error instanceof CrossSellError && error.status > 0) {
    console.error(`HTTP ${error.status} ${error.code ?? 'unknown_error'}: ${error.message}`);
  } else {
    console.error(error instanceof Error ? error.message.replaceAll(apiKey, '[redacted]') : 'Request failed.');
  }
  process.exitCode = 1;
}
