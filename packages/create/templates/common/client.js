// Cross&Sell istemcisi: uygulama boyunca tek örnek. Anahtar yalnız sunucuda kalır, tarayıcıya gönderilmez.
// Cross&Sell client: one instance for the whole app. The key stays on the server, never in the browser.
import { CrossSell } from '@crossandsell/sdk';

/** @type {CrossSell | undefined} */
let client;

/** İlk çağrıda oluşturulur; anahtar CROSSANDSELL_API_KEY ortam değişkeninden okunur. / Created on first use from CROSSANDSELL_API_KEY. */
export function crossSell() {
  if (!client) {
    const apiKey = process.env.CROSSANDSELL_API_KEY;
    if (!apiKey) throw new Error('CROSSANDSELL_API_KEY is not set');
    client = new CrossSell({ apiKey });
  }
  return client;
}
