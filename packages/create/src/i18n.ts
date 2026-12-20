/** CLI metinleri. Dil `LC_ALL` / `LC_MESSAGES` / `LANG` ile seçilir: `tr` ile başlıyorsa Türkçe, değilse İngilizce. */
export type Lang = 'tr' | 'en';

export function detectLang(env: NodeJS.ProcessEnv): Lang {
  const value = env.LC_ALL || env.LC_MESSAGES || env.LANG || '';
  return value.toLowerCase().startsWith('tr') ? 'tr' : 'en';
}

const tr = {
  intro: 'Cross&Sell kurulumu',
  noPackageJson: 'Bu klasörde package.json yok. Sihirbaz var olan bir projeye kurar: projenizin kök klasöründe çalıştırın.',
  badPackageJson: 'package.json okunamadı (geçerli JSON değil).',
  detected: (framework: string, pm: string, ts: boolean) => `Algılanan: ${framework}, ${pm}, ${ts ? 'TypeScript' : 'JavaScript'}`,
  frameworkQuestion: 'Proje türü',
  frameworkNames: { next: 'Next.js (App Router)', express: 'Express', node: 'Diğer Node' },
  keyQuestion: 'API anahtarı (cs_store_…)',
  keyHint: 'Anahtarı panelden alın: https://app.crossandsell.com/panel',
  keyRequired: 'Anahtar gerekli.',
  keyPrefix: 'Anahtar cs_store_ ile başlamalı.',
  keyMissingEnv: '--yes ile anahtar CROSSANDSELL_API_KEY ortam değişkeninden okunur; değişken boş.',
  keyChecking: 'Anahtar denetleniyor',
  keyOk: (name: string, mode: string) => `Bağlandı: ${name} (${mode})`,
  modeTest: 'Test modu',
  modeLive: 'Canlı',
  unnamedStore: 'Adsız mağaza',
  keyInvalid: 'Anahtar geçersiz ya da iptal edilmiş (401). Panelden yeni anahtar oluşturun.',
  keyRateLimited: 'Çok fazla istek (429). Biraz bekleyip yeniden deneyin.',
  keyNetwork: 'API\'ye bağlanılamadı. İnternet bağlantınızı kontrol edin.',
  keyFailed: (detail: string) => `Anahtar denetlenemedi: ${detail}`,
  keyRetry: 'Başka bir anahtar girmek ister misiniz?',
  envExists: (file: string) => `${file} dosyasında CROSSANDSELL_API_KEY zaten var. Yenisiyle değiştirilsin mi?`,
  envKept: (file: string) => `${file}: var olan CROSSANDSELL_API_KEY korundu`,
  overwrite: (file: string) => `${file} zaten var. Üzerine yazılsın mı?`,
  installQuestion: (cmd: string) => `@crossandsell/sdk paketi kurulsun mu? (${cmd})`,
  installing: (cmd: string) => `Kuruluyor: ${cmd}`,
  installFailed: (cmd: string) => `Kurulum başarısız. Elle çalıştırın: ${cmd}`,
  installSkipped: (cmd: string) => `Paket kurulmadı. Sonra çalıştırın: ${cmd}`,
  alreadyInstalled: '@crossandsell/sdk zaten bağımlılıklarda.',
  dryRunTitle: 'Deneme (--dry-run): hiçbir şey yazılmadı. Yapılacaklar:',
  doneTitle: 'Dosyalar',
  status: { create: 'oluşturuldu', update: 'güncellendi', skip: 'atlandı (zaten var)', same: 'değişmedi' },
  dryStatus: { create: 'oluşturulacak', update: 'güncellenecek', skip: 'atlanacak (zaten var)', same: 'değişmeyecek' },
  wouldInstall: (cmd: string) => `Kurulacak: ${cmd}`,
  domainTitle: 'Alan adı doğrulaması',
  domainNext: 'public/.well-known/crossandsell-verification.txt Next.js tarafından otomatik sunulur.',
  domainExpress: 'Express\'te public klasörünü sunun: app.use(express.static(\'public\'))',
  domainNode: 'Bu dosyayı sitenizin kökünden sunun: https://<alan-adınız>/.well-known/crossandsell-verification.txt',
  domainAfter: 'Doğrulamak için deploy edin, sonra panelden ya da npx @crossandsell/sdk check ile kontrol edin.',
  envLoadNode: 'Node .env dosyasını kendiliğinden okumaz: node --env-file=.env (Node 20.6+) ya da dotenv kullanın.',
  expressMount: (path: string) => `Uygulamanıza bağlayın: app.use(crossSellRouter) (${path})`,
  nextStepsTitle: 'Sıradaki adımlar',
  nextSteps: (framework: string) => [
    'Ürünlerinizi gönderin: syncProducts(urunler) (crossandsell/sync-products içinde toProductInput eşlemesini doldurun)',
    'Panelde ürün seçin ya da crossSell().selection.set({ selected_ids, offer_ids }) çağırın',
    framework === 'next'
      ? 'Ürün sayfasına koyun: <CrossSellOffers productId={urun.id} />'
      : 'Ürün sayfasına koyun: crossandsell/offers-snippet.html (data-product-id ile)',
  ],
  nodeOffers: 'Teklifleri sunucunuzdan alın: crossSell().offers.list({ product_id, visitor })',
  checkCommand: 'Kurulumu denetleyin: npx @crossandsell/sdk check',
  docs: 'Belgeler: https://crossandsell.com/developer-docs',
  cancelled: 'İptal edildi.',
  outro: 'Hazır.',
  offersTitle: 'Bunlar da ilginizi çekebilir',
  help: `Kullanım: npm create @crossandsell/app@latest [-- seçenekler]

Var olan Node.js projenize Cross&Sell Mağaza API'sini kurar: anahtarı denetler,
ortam dosyasına yazar, hazır dosyaları oluşturur ve @crossandsell/sdk paketini ekler.

Seçenekler:
  --yes                      Soru sormaz; anahtarı CROSSANDSELL_API_KEY ortam değişkeninden alır,
                             var olan dosyaların üzerine yazmaz
  --framework <ad>           next | express | node (algılamayı geçersiz kılar)
  --no-install               @crossandsell/sdk paketini kurmaz
  --dry-run                  Hiçbir şey yazmaz; yapılacakları listeler
  --help                     Bu yardımı gösterir

Belgeler: https://crossandsell.com/developer-docs`,
  unknownFlag: (flag: string) => `Bilinmeyen seçenek: ${flag} (--help)`,
  badFramework: (value: string) => `Geçersiz --framework: ${value} (next | express | node)`,
};

const en: typeof tr = {
  intro: 'Cross&Sell setup',
  noPackageJson: 'No package.json in this folder. The wizard sets up an existing project: run it in your project root.',
  badPackageJson: 'Could not read package.json (not valid JSON).',
  detected: (framework, pm, ts) => `Detected: ${framework}, ${pm}, ${ts ? 'TypeScript' : 'JavaScript'}`,
  frameworkQuestion: 'Project type',
  frameworkNames: { next: 'Next.js (App Router)', express: 'Express', node: 'Other Node' },
  keyQuestion: 'API key (cs_store_…)',
  keyHint: 'Get your key in the panel: https://app.crossandsell.com/panel',
  keyRequired: 'A key is required.',
  keyPrefix: 'The key must start with cs_store_.',
  keyMissingEnv: 'With --yes the key is read from the CROSSANDSELL_API_KEY environment variable; it is empty.',
  keyChecking: 'Checking the key',
  keyOk: (name, mode) => `Connected: ${name} (${mode})`,
  modeTest: 'Test mode',
  modeLive: 'Live',
  unnamedStore: 'Unnamed store',
  keyInvalid: 'The key is invalid or revoked (401). Create a new key in the panel.',
  keyRateLimited: 'Too many requests (429). Wait a moment and try again.',
  keyNetwork: 'Could not reach the API. Check your internet connection.',
  keyFailed: (detail) => `Could not check the key: ${detail}`,
  keyRetry: 'Do you want to enter another key?',
  envExists: (file) => `${file} already has CROSSANDSELL_API_KEY. Replace it with the new one?`,
  envKept: (file) => `${file}: kept the existing CROSSANDSELL_API_KEY`,
  overwrite: (file) => `${file} already exists. Overwrite it?`,
  installQuestion: (cmd) => `Install the @crossandsell/sdk package? (${cmd})`,
  installing: (cmd) => `Installing: ${cmd}`,
  installFailed: (cmd) => `Install failed. Run it yourself: ${cmd}`,
  installSkipped: (cmd) => `Package not installed. Run later: ${cmd}`,
  alreadyInstalled: '@crossandsell/sdk is already a dependency.',
  dryRunTitle: 'Dry run (--dry-run): nothing was written. Planned changes:',
  doneTitle: 'Files',
  status: { create: 'created', update: 'updated', skip: 'skipped (already exists)', same: 'unchanged' },
  dryStatus: { create: 'would create', update: 'would update', skip: 'would skip (already exists)', same: 'unchanged' },
  wouldInstall: (cmd) => `Would install: ${cmd}`,
  domainTitle: 'Domain verification',
  domainNext: 'Next.js serves public/.well-known/crossandsell-verification.txt automatically.',
  domainExpress: 'In Express, serve the public folder: app.use(express.static(\'public\'))',
  domainNode: 'Serve this file from your site root: https://<your-domain>/.well-known/crossandsell-verification.txt',
  domainAfter: 'To verify, deploy, then check in the panel or with npx @crossandsell/sdk check.',
  envLoadNode: 'Node does not read .env on its own: use node --env-file=.env (Node 20.6+) or dotenv.',
  expressMount: (path) => `Mount it in your app: app.use(crossSellRouter) (${path})`,
  nextStepsTitle: 'Next steps',
  nextSteps: (framework) => [
    'Send your products: syncProducts(products) (fill in the toProductInput mapping in crossandsell/sync-products)',
    'Select products in the panel or call crossSell().selection.set({ selected_ids, offer_ids })',
    framework === 'next'
      ? 'Add to your product page: <CrossSellOffers productId={product.id} />'
      : 'Add to your product page: crossandsell/offers-snippet.html (with data-product-id)',
  ],
  nodeOffers: 'Fetch offers on your server: crossSell().offers.list({ product_id, visitor })',
  checkCommand: 'Check your setup: npx @crossandsell/sdk check',
  docs: 'Docs: https://crossandsell.com/developer-docs',
  cancelled: 'Cancelled.',
  outro: 'All set.',
  offersTitle: 'You may also like',
  help: `Usage: npm create @crossandsell/app@latest [-- options]

Sets up the Cross&Sell Store API in your existing Node.js project: checks the key,
writes it to your env file, creates ready-made files and adds the @crossandsell/sdk package.

Options:
  --yes                      No questions; reads the key from CROSSANDSELL_API_KEY,
                             never overwrites existing files
  --framework <name>         next | express | node (overrides detection)
  --no-install               Do not install the @crossandsell/sdk package
  --dry-run                  Write nothing; list the planned changes
  --help                     Show this help

Docs: https://crossandsell.com/developer-docs`,
  unknownFlag: (flag) => `Unknown option: ${flag} (--help)`,
  badFramework: (value) => `Invalid --framework: ${value} (next | express | node)`,
};

export const MESSAGES = { tr, en };
export type Messages = typeof tr;
