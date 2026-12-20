import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { runCli } from '../src/cli.js';
import type { Store } from '../src/index.js';

const key = 'cs_store_test_xxx';
const readyStore: Store = {
  mode: 'test',
  storeName: 'Sample Shop',
  domainVerified: true,
  catalogCount: 3,
  selectedCount: 1,
  scriptInstalled: true,
};

const dirs: string[] = [];

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'crossandsell-cli-'));
  dirs.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(dirs.splice(0).map(dir => rm(dir, { recursive: true, force: true })));
});

async function check(options: Parameters<typeof runCli>[0] = {}) {
  const stdout: string[] = [];
  const stderr: string[] = [];
  const fetch = vi.fn<typeof globalThis.fetch>(async () =>
    new Response(JSON.stringify({ data: readyStore })));
  const exitCode = await runCli({
    args: ['check'],
    env: { LANG: 'en_US.UTF-8', CROSSANDSELL_API_KEY: key },
    fetch,
    stdout: message => stdout.push(message),
    stderr: message => stderr.push(message),
    ...options,
  });
  return { stdout, stderr, exitCode, fetch };
}

describe('crossandsell check', () => {
  it('reports everything available to check in English and exits zero', async () => {
    const result = await check();

    expect(result.exitCode).toBe(0);
    expect(result.stderr).toEqual([]);
    expect(result.stdout).toEqual([
      'Store: Sample Shop',
      'Mode: Test',
      '✓ API key',
      '✓ Domain',
      '✓ Products',
      '✓ Selection',
      '✓ Storefront',
      '— Order: check in the dashboard.',
    ]);
  });

  it('reports incomplete steps and gives domain verification instructions in Turkish', async () => {
    const result = await check({
      env: { LANG: 'tr_TR.UTF-8', CROSSANDSELL_API_KEY: key },
      fetch: async () => new Response(JSON.stringify({
        data: {
          ...readyStore,
          mode: 'live',
          domainVerified: false,
          catalogCount: 0,
          selectedCount: 0,
          scriptInstalled: false,
          verificationCode: 'verify-123',
        },
      })),
    });

    expect(result.exitCode).toBe(1);
    expect(result.stderr).toEqual([]);
    expect(result.stdout).toEqual([
      'Mağaza: Sample Shop',
      'Mod: Canlı',
      '✓ Anahtar',
      '✗ Alan adı',
      '✗ Ürünler',
      '✗ Seçim',
      '✗ Vitrin',
      '— Sipariş: panelden kontrol edin.',
      'Alan adınızda /.well-known/crossandsell-verification.txt dosyasına şu değeri koyun: verify-123',
    ]);
  });

  it('uses the environment key before reading .env', async () => {
    const cwd = await tempDir();
    await writeFile(join(cwd, '.env'), 'CROSSANDSELL_API_KEY=cs_store_test_dotenv\n');
    const result = await check({ cwd });

    expect(result.exitCode).toBe(0);
    const [, init] = result.fetch.mock.calls[0];
    expect(new Headers(init?.headers).get('authorization')).toBe(`Bearer ${key}`);
  });

  it.each(["'cs_store_test_xxx'", '"cs_store_test_xxx"', 'cs_store_test_xxx'])(
    'reads a .env assignment with a trailing comment',
    async (assignment) => {
      const cwd = await tempDir();
      await writeFile(join(cwd, '.env'),
        `# store settings\r\nOTHER_VAR=1\r\nexport CROSSANDSELL_API_KEY = ${assignment} # test\r\n`);

      const result = await check({ env: {}, cwd });

      expect(result.exitCode).toBe(0);
      const [, init] = result.fetch.mock.calls[0];
      expect(new Headers(init?.headers).get('authorization')).toBe(`Bearer ${key}`);
      expect(result.stdout.join('\n')).not.toContain(key);
    },
  );

  it('reports a missing key without sending a request', async () => {
    const result = await check({ env: {}, cwd: await tempDir() });

    expect(result.exitCode).toBe(1);
    expect(result.fetch).not.toHaveBeenCalled();
    expect(result.stderr[0]).toContain('Set CROSSANDSELL_API_KEY');
  });

  it('reports an unreadable .env file without sending a request', async () => {
    const cwd = await tempDir();
    await mkdir(join(cwd, '.env'));
    const result = await check({ env: {}, cwd });

    expect(result.exitCode).toBe(1);
    expect(result.fetch).not.toHaveBeenCalled();
    expect(result.stderr).toEqual(['✗ API key — Could not read the .env file.']);
  });

  it.each([
    ['en_US.UTF-8', 'Usage: npx @crossandsell/sdk check'],
    ['tr_TR.UTF-8', 'Kullanım: npx @crossandsell/sdk check'],
  ])('rejects --key without printing its argument or sending a request (%s)', async (LANG, usage) => {
    const result = await check({ args: ['check', '--key', key], env: { LANG, CROSSANDSELL_API_KEY: key } });

    expect(result.exitCode).toBe(1);
    expect(result.fetch).not.toHaveBeenCalled();
    expect(result.stderr).toEqual([usage]);
  });

  it('keeps a rejected key out of the error output', async () => {
    const result = await check({
      fetch: async () => new Response(JSON.stringify({
        error: {
          message: `Rejected: ${key}`,
          type: 'authentication_error',
          code: 'invalid_key',
          param: null,
        },
      }), { status: 401 }),
    });

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toEqual([]);
    expect(result.stderr.join('\n')).toContain('CROSSANDSELL_API_KEY is invalid');
    expect(result.stderr.join('\n')).not.toContain(key);
  });

  it('returns an error when the store response is empty', async () => {
    const result = await check({
      fetch: async () => new Response(JSON.stringify({ data: null })),
    });

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toEqual([]);
    expect(result.stderr).toEqual([
      '✗ API key — Could not load store details. Check your connection and try again.',
    ]);
  });

  it('redacts a key echoed in the store name and verification code', async () => {
    const result = await check({
      fetch: async () => new Response(JSON.stringify({
        data: { ...readyStore, storeName: key, domainVerified: false, verificationCode: key },
      })),
    });

    expect(result.exitCode).toBe(1);
    expect(result.stdout.join('\n')).not.toContain(key);
    expect(result.stdout.join('\n')).toContain('[REDACTED]');
  });
});
