'use client';

// Partner tekliflerini ürün sayfanızda gösterir. / Shows partner offers on your product page.
// Kullanım / Usage: <CrossSellOffers productId={product.id} />
// - Teklifleri /api/crossandsell/offers ucundan alır; teklif yoksa hiçbir şey çizmez.
// - Kart ekranda görünür olunca `impression_url` bir kez çağrılır; tıklama `click_url`'e gider.
// - Ziyaretçi kimliği localStorage'da rastgele üretilir (`cs_visitor`).
// - Adreste `cs_click` varsa 7 günlük `cs_click` çerezine yazılır; siparişte reportOrder'a `clickId` olarak verin.
// Görünümü kendi tasarımınıza göre değiştirin. / Restyle it to match your design.
import { useEffect, useRef, useState } from 'react';

const VISITOR_KEY = 'cs_visitor';
const seen = new Set();

function randomId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
}

/** @returns {string} */
function visitorId() {
  try {
    let id = localStorage.getItem(VISITOR_KEY);
    if (!id) {
      id = randomId();
      localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch {
    return randomId();
  }
}

function keepClickId() {
  const clickId = new URLSearchParams(window.location.search).get('cs_click');
  if (!clickId) return;
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `cs_click=${encodeURIComponent(clickId)}; Max-Age=${7 * 24 * 60 * 60}; Path=/; SameSite=Lax${secure}`;
}

/** @param {number | null} price @param {string | null} currency */
function formatPrice(price, currency) {
  if (price == null) return '';
  try {
    return new Intl.NumberFormat('{{LOCALE}}', { style: 'currency', currency: currency ?? 'TRY' }).format(price);
  } catch {
    return `${price} ${currency ?? ''}`.trim();
  }
}

/** @param {{ productId: string | number, placement?: 'product_page' | 'cart_drawer' | 'cart_page' | 'checkout' | 'thank_you', title?: string }} props */
export default function CrossSellOffers({ productId, placement = 'product_page', title = '{{OFFERS_TITLE}}' }) {
  const [offers, setOffers] = useState(/** @type {import('@crossandsell/sdk').Offer[]} */ ([]));

  useEffect(() => {
    keepClickId();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams({ product_id: String(productId), visitor: visitorId(), placement });
    fetch(`/api/crossandsell/offers?${query}`, { signal: controller.signal, cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : { data: [] }))
      .then((body) => setOffers(Array.isArray(body.data) ? body.data : []))
      .catch(() => undefined);
    return () => controller.abort();
  }, [productId, placement]);

  if (offers.length === 0) return null;
  return (
    <section aria-label={title} style={{ margin: '32px 0' }}>
      <h2 style={{ fontSize: 18, fontWeight: 600, margin: '0 0 12px' }}>{title}</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 12 }}>
        {offers.map((offer) => (
          <OfferCard key={offer.id} offer={offer} />
        ))}
      </div>
    </section>
  );
}

/** @param {{ offer: import('@crossandsell/sdk').Offer }} props */
function OfferCard({ offer }) {
  const ref = /** @type {{ current: HTMLAnchorElement | null }} */ (useRef(null));

  useEffect(() => {
    const element = ref.current;
    if (!element || seen.has(offer.impression_url)) return undefined;
    const send = () => {
      if (seen.has(offer.impression_url)) return;
      seen.add(offer.impression_url);
      fetch(offer.impression_url, { mode: 'no-cors', keepalive: true, credentials: 'omit' }).catch(() => undefined);
    };
    if (typeof IntersectionObserver === 'undefined') {
      send();
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          send();
          observer.disconnect();
        }
      },
      { threshold: 0.5 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [offer.impression_url]);

  return (
    <a
      ref={ref}
      href={offer.click_url}
      rel="sponsored noopener"
      style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: 12, border: '1px solid #e5e7eb', borderRadius: 12, color: 'inherit', textDecoration: 'none' }}
    >
      {offer.image_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={offer.image_url} alt="" loading="lazy" style={{ width: '100%', aspectRatio: '1 / 1', objectFit: 'cover', borderRadius: 8 }} />
      ) : null}
      <span style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.3 }}>{offer.title}</span>
      <span style={{ fontSize: 12, opacity: 0.7 }}>{offer.store_name}</span>
      <span style={{ fontSize: 14, fontWeight: 700 }}>{formatPrice(offer.price, offer.currency)}</span>
    </a>
  );
}
