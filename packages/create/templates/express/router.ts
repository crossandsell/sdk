// GET /crossandsell/offers?product_id=…&visitor=…[&placement=…]
// Partner tekliflerini sunucudan alır; offers-snippet.html bu ucu çağırır. Hata olursa boş liste döner (sayfa tekliflersiz açılır).
// Fetches partner offers on the server; offers-snippet.html calls this route. On error it returns an empty list.
// Bağlama / Mount: app.use(crossSellRouter)
import { Router, type Request, type Response } from 'express';
import { crossSell } from './client{{IMPORT_EXT}}';

const PLACEMENTS = ['product_page', 'cart_drawer', 'cart_page', 'checkout', 'thank_you'] as const;
type Placement = (typeof PLACEMENTS)[number];

export const crossSellRouter = Router();

crossSellRouter.get('/crossandsell/offers', async (req: Request, res: Response) => {
  // Her `impression_url` tek ziyaretçiye bağlı: paylaşılan önbelleğe alınmaz. / Each `impression_url` belongs to one visitor: never cache it in a shared cache.
  res.set('Cache-Control', 'private, no-store');
  const productId = typeof req.query.product_id === 'string' ? req.query.product_id : '';
  const visitor = typeof req.query.visitor === 'string' ? req.query.visitor : '';
  const placement: Placement = PLACEMENTS.find((item) => item === req.query.placement) ?? 'product_page';
  if (!productId || !visitor || productId.length > 128 || visitor.length > 128) {
    res.status(400).json({ data: [] });
    return;
  }
  try {
    const result = await crossSell().offers.list({ product_id: productId, visitor, placement });
    res.json({ data: result.data });
  } catch {
    res.json({ data: [] });
  }
});
