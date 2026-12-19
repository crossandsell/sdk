import { readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Framework, Project } from './detect.js';
import type { Lang } from './i18n.js';
import { MESSAGES } from './i18n.js';

/** Paketle birlikte gelen şablon klasörü (`dist/` ve `src/` ikisinden de bir üst klasörde). */
export const TEMPLATES_DIR = fileURLToPath(new URL('../templates/', import.meta.url));

export interface PlannedFile {
  /** Proje köküne göre, `/` ayraçlı yol. */
  path: string;
  content: string;
}

export interface PlanInput {
  project: Pick<Project, 'framework' | 'typescript' | 'srcDir'>;
  lang: Lang;
  /** `store.get()`'ten gelen alan adı; yoksa şablonda yer tutucu kalır. */
  domain?: string | null;
}

export function readTemplate(name: string): string {
  return readFileSync(TEMPLATES_DIR + name, 'utf8');
}

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{\{([A-Z_]+)\}\}/g, (match, key: string) => values[key] ?? match);
}

/** `a/b/c.ts` → `a/b/c` dosyasından `x/y` modülüne göreli içe aktarma yolu (`./` ya da `../` ile başlar). */
export function relativeImport(fromFile: string, toModule: string): string {
  const path = posix.relative(posix.dirname(fromFile), toModule);
  return path.startsWith('.') ? path : `./${path}`;
}

export function siteUrl(domain: string | null | undefined): string {
  if (!domain) return 'https://magazaniz.com';
  const host = domain.replace(/^https?:\/\//, '').replace(/\/+$/, '');
  return `https://${host}`;
}

/** Çerçeveye ve dile göre yazılacak dosyalar. Next.js'te JS dosyaları `.js` (Next `.mjs` sayfa uzantısını tanımaz), diğerlerinde `.mjs`. */
export function planFiles({ project, lang, domain }: PlanInput): PlannedFile[] {
  const { framework, typescript, srcDir } = project;
  const base = srcDir ? 'src/' : '';
  const libDir = `${base}crossandsell`;
  const ext = typescript ? 'ts' : framework === 'next' ? 'js' : 'mjs';
  const tplExt = typescript ? 'ts' : 'js';
  // Next.js (paketleyici çözümlemesi) uzantısız; Node ESM ve NodeNext TS uzantı ister (TS `.js`'i `.ts`'ye eşler).
  const importExt = framework === 'next' ? '' : typescript ? '.js' : '.mjs';
  const values: Record<string, string> = {
    IMPORT_EXT: importExt,
    SITE_URL: siteUrl(domain),
    OFFERS_TITLE: MESSAGES[lang].offersTitle,
    LOCALE: lang === 'tr' ? 'tr-TR' : 'en-US',
  };

  const files: PlannedFile[] = ['client', 'sync-products', 'report-order'].map((name) => ({
    path: `${libDir}/${name}.${ext}`,
    content: fill(readTemplate(`common/${name}.${tplExt}`), values),
  }));

  if (framework === 'next') {
    const routePath = `${base}app/api/crossandsell/offers/route.${ext}`;
    files.push({ path: routePath, content: fill(readTemplate(`next/route.${tplExt}`), { ...values, CLIENT_PATH: relativeImport(routePath, `${libDir}/client`) }) });
    files.push({ path: `${base}components/CrossSellOffers.${typescript ? 'tsx' : 'jsx'}`, content: fill(readTemplate(`next/CrossSellOffers.${typescript ? 'tsx' : 'jsx'}`), values) });
  } else if (framework === 'express') {
    files.push({ path: `${libDir}/router.${ext}`, content: fill(readTemplate(`express/router.${tplExt}`), values) });
    files.push({ path: `${libDir}/offers-snippet.html`, content: fill(readTemplate('express/offers-snippet.html'), values) });
  }
  return files;
}

export const VERIFICATION_PATH = 'public/.well-known/crossandsell-verification.txt';

export function envFileName(framework: Framework): string {
  return framework === 'next' ? '.env.local' : '.env';
}
