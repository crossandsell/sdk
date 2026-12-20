import { mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { afterEach } from 'vitest';
import type { Prompter } from '../src/prompter.js';
import { CancelledError } from '../src/prompter.js';
import type { CreateClient, StoreSummary } from '../src/sdk.js';

export const KEY = 'cs_store_test_xxx_secret123';

const dirs: string[] = [];
afterEach(() => {
  while (dirs.length) rmSync(dirs.pop() as string, { recursive: true, force: true });
});

/** Geçici proje klasörü: `{ 'package.json': {...}, 'tsconfig.json': '{}' }`. */
export function project(files: Record<string, string | object>): string {
  const dir = mkdtempSync(join(tmpdir(), 'crossandsell-create-app-'));
  dirs.push(dir);
  for (const [path, content] of Object.entries(files)) {
    const target = join(dir, path);
    mkdirSync(dirname(target), { recursive: true });
    if (path.endsWith('/')) mkdirSync(target, { recursive: true });
    else writeFileSync(target, typeof content === 'string' ? content : JSON.stringify(content));
  }
  return dir;
}

/** Klasördeki bütün dosyalar (göreli yol → içerik). */
export function tree(dir: string): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (current: string) => {
    for (const name of readdirSync(current)) {
      const path = join(current, name);
      if (statSync(path).isDirectory()) walk(path);
      else out[relative(dir, path).split('\\').join('/')] = readFileSync(path, 'utf8');
    }
  };
  walk(dir);
  return out;
}

export interface FakePrompter extends Prompter {
  output: string[];
  asked: string[];
}

/** Sırayla verilen cevaplarla çalışan sahte; her çıktı `output`'a, her soru `asked`'e yazılır. `'cancel'` iptal eder. */
export function fakePrompter(answers: Array<string | boolean> = []): FakePrompter {
  const queue = [...answers];
  const output: string[] = [];
  const asked: string[] = [];
  const next = (message: string) => {
    asked.push(message);
    if (!queue.length) throw new Error(`Beklenmeyen soru: ${message}`);
    const answer = queue.shift() as string | boolean;
    if (answer === 'cancel') throw new CancelledError();
    return answer;
  };
  const log = (kind: string) => (message: string) => void output.push(`${kind}: ${message}`);
  return {
    output,
    asked,
    intro: log('intro'),
    outro: log('outro'),
    info: log('info'),
    success: log('success'),
    warn: log('warn'),
    error: log('error'),
    note: (body, title) => void output.push(`note[${title}]: ${body}`),
    select: async ({ message, options }) => {
      const answer = next(message) as string;
      const match = options.find((option) => option.value === answer);
      if (!match) throw new Error(`Seçenek yok: ${answer}`);
      return match.value;
    },
    password: async ({ message, validate }) => {
      const answer = next(message) as string;
      const error = validate(answer);
      if (error) throw new Error(`Doğrulama: ${error}`);
      return answer;
    },
    confirm: async ({ message }) => next(message) as boolean,
    spinner: () => ({ start: log('spin'), stop: (message, failed) => void output.push(`${failed ? 'spin-fail' : 'spin-ok'}: ${message}`) }),
  };
}

export const STORE: StoreSummary = { mode: 'test', storeName: 'Örnek Mağaza', domain: 'ornek.com', domainVerified: false, verificationCode: 'cs-verify-abc123' };

/** Sahte SDK: `store.get()` verilen özeti ya da hatayı döner; çağrılan anahtarlar `keys`'te. */
export function fakeClient(result: StoreSummary | Error = STORE) {
  const keys: string[] = [];
  const createClient: CreateClient = (apiKey) => {
    keys.push(apiKey);
    return { store: { get: async () => { if (result instanceof Error) throw result; return result; } } };
  };
  return { createClient, keys };
}

export class FakeCrossSellError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'CrossSellError';
  }
}
