// GET /api/crossandsell/offers?product_id=…&visitor=…[&placement=…]
// Partner tekliflerini sunucudan alır; CrossSellOffers bileşeni bu ucu çağırır. Hata olursa boş liste döner (sayfa tekliflersiz açılır).
// Fetches partner offers on the server; the CrossSellOffers component calls this route. On error it returns an empty list.
import { NextResponse, type NextRequest } from 'next/server';
import { crossSell } from '{{CLIENT_PATH}}';

export const dynamic = 'force-dynamic';

const PLACEMENTS = ['product_page', 'cart_drawer', 'cart_page', 'checkout', 'thank_you'] as const;
type Placement = (typeof PLACEMENTS)[number];
// Her `impression_url` tek ziyaretçiye bağlı: paylaşılan önbelleğe alınmaz. / Each `impression_url` belongs to one visitor: never cache it in a shared cache.
const HEADERS = { 'Cache-Control': 'private, no-store' };

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const productId = params.get('product_id') ?? '';
  const visitor = params.get('visitor') ?? '';
  const placement: Placement = PLACEMENTS.find((item) => item === params.get('placement')) ?? 'product_page';
  if (!productId || !visitor || productId.length > 128 || visitor.length > 128) {
    return NextResponse.json({ data: [] }, { status: 400, headers: HEADERS });
  }
  try {
    const result = await crossSell().offers.list({ product_id: productId, visitor, placement });
    return NextResponse.json({ data: result.data }, { headers: HEADERS });
  } catch {
    return NextResponse.json({ data: [] }, { headers: HEADERS });
  }
}
