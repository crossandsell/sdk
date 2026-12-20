#!/usr/bin/env node
import { realpathSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CrossSell, CrossSellError } from './index.js';
import type { Store } from './index.js';

const verificationPath = '/.well-known/crossandsell-verification.txt';

const messages = {
  tr: {
    usage: 'Kullanım: npx @crossandsell/sdk check',
    missingKey: 'CROSSANDSELL_API_KEY değerini ortam değişkeninde veya .env dosyasında ayarlayın.',
    badKey: 'CROSSANDSELL_API_KEY geçersiz. Paneldeki mağaza anahtarını kontrol edin.',
    readError: '.env dosyası okunamadı.',
    requestError: 'Mağaza bilgileri alınamadı. Bağlantıyı kontrol edip tekrar deneyin.',
    key: 'Anahtar',
    store: 'Mağaza',
    mode: 'Mod',
    test: 'Test',
    live: 'Canlı',
    unknown: 'Bilinmiyor',
    domain: 'Alan adı',
    products: 'Ürünler',
    selection: 'Seçim',
    storefront: 'Vitrin',
    order: 'Sipariş: panelden kontrol edin.',
    verification: (code?: string) => code
      ? `Alan adınızda ${verificationPath} dosyasına şu değeri koyun: ${code}`
      : `Paneldeki doğrulama kodunu alan adınızda ${verificationPath} dosyasına koyun.`,
  },
  en: {
    usage: 'Usage: npx @crossandsell/sdk check',
    missingKey: 'Set CROSSANDSELL_API_KEY in your environment or .env file.',
    badKey: 'CROSSANDSELL_API_KEY is invalid. Check the store key in your dashboard.',
    readError: 'Could not read the .env file.',
    requestError: 'Could not load store details. Check your connection and try again.',
    key: 'API key',
    store: 'Store',
    mode: 'Mode',
    test: 'Test',
    live: 'Live',
    unknown: 'Unknown',
    domain: 'Domain',
    products: 'Products',
    selection: 'Selection',
    storefront: 'Storefront',
    order: 'Order: check in the dashboard.',
    verification: (code?: string) => code
      ? `Put this value in ${verificationPath} on your domain: ${code}`
      : `Put the verification code from your dashboard in ${verificationPath} on your domain.`,
  },
};

async function readDotEnvKey(cwd: string): Promise<string | undefined> {
  let contents: string;
  try {
    contents = await readFile(join(cwd, '.env'), 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }

  let key: string | undefined;
  for (const line of contents.split(/\r?\n/u)) {
    const assignment = /^(?:export\s+)?CROSSANDSELL_API_KEY\s*=\s*(.*)$/u.exec(line.trim());
    if (!assignment) continue;
    const value = assignment[1];
    if (value.startsWith('"') || value.startsWith("'")) {
      const quoted = /^(['"])(.*?)\1\s*(?:#.*)?$/u.exec(value);
      key = quoted?.[2];
    } else {
      key = value.split('#', 1)[0].trim();
    }
  }
  return key;
}

interface CliOptions {
  args?: string[];
  env?: NodeJS.ProcessEnv;
  cwd?: string;
  fetch?: typeof fetch;
  stdout?: (message: string) => void;
  stderr?: (message: string) => void;
}

function display(value: string | null | undefined, apiKey: string): string | undefined {
  if (typeof value !== 'string') return undefined;
  return value.replaceAll(apiKey, '[REDACTED]').replace(/[\x00-\x1f\x7f-\x9f]/gu, ' ').trim()
    || undefined;
}

export async function runCli({
  args = process.argv.slice(2),
  env = process.env,
  cwd = process.cwd(),
  fetch,
  stdout = console.log,
  stderr = console.error,
}: CliOptions = {}): Promise<number> {
  const copy = /^tr(?:[._@-]|$)/i.test(env.LANG ?? '') ? messages.tr : messages.en;
  if (args.length === 1 && (args[0] === '--help' || args[0] === '-h')) {
    stdout(copy.usage);
    return 0;
  }
  if (args.length !== 1 || args[0] !== 'check') {
    stderr(copy.usage);
    return 1;
  }

  let apiKey: string | undefined;
  try {
    apiKey = env.CROSSANDSELL_API_KEY?.trim() || await readDotEnvKey(cwd);
  } catch {
    stderr(`✗ ${copy.key} — ${copy.readError}`);
    return 1;
  }
  if (!apiKey || !apiKey.startsWith('cs_store_')) {
    stderr(`✗ ${copy.key} — ${apiKey ? copy.badKey : copy.missingKey}`);
    return 1;
  }

  let store: Store;
  try {
    const client = new CrossSell({ apiKey, fetch });
    store = await client.store.get();
    if (!store || typeof store !== 'object' || Array.isArray(store)) {
      stderr(`✗ ${copy.key} — ${copy.requestError}`);
      return 1;
    }
  } catch (error) {
    const badKey = error instanceof CrossSellError && error.status === 401;
    stderr(`✗ ${copy.key} — ${badKey ? copy.badKey : copy.requestError}`);
    return 1;
  }

  const mode = store.mode === 'test' || store.mode === 'live' ? copy[store.mode] : copy.unknown;
  stdout(`${copy.store}: ${display(store.storeName, apiKey) ?? copy.unknown}`);
  stdout(`${copy.mode}: ${mode}`);

  const checks = [
    { label: copy.key, ok: true },
    { label: copy.domain, ok: store.domainVerified === true },
    { label: copy.products, ok: (store.catalogCount ?? 0) > 0 },
    { label: copy.selection, ok: (store.selectedCount ?? 0) > 0 },
    { label: copy.storefront, ok: store.scriptInstalled === true },
  ];
  for (const { label, ok } of checks) {
    stdout(`${ok ? '✓' : '✗'} ${label}`);
  }
  stdout(`— ${copy.order}`);
  if (store.domainVerified !== true) {
    stdout(copy.verification(display(store.verificationCode, apiKey)));
  }
  return checks.every(({ ok }) => ok) ? 0 : 1;
}

if (process.argv[1] && pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url) {
  process.exitCode = await runCli();
}
