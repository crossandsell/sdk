import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { Options } from '../src/args.js';
import { planFiles } from '../src/plan.js';
import { run, type Exec } from '../src/run.js';
import { fakeClient, FakeCrossSellError, fakePrompter, KEY, project, STORE, tree } from './helpers.js';

const YES: Options = { yes: true, install: true, dryRun: false, help: false };
const ASK: Options = { yes: false, install: true, dryRun: false, help: false };
const TR = { LANG: 'tr_TR.UTF-8' };
const EN = { LANG: 'en_US.UTF-8' };
const okExec = () => vi.fn<Exec>(async () => true);

const nextTs = () => project({ 'package.json': { dependencies: { next: '15.0.0', react: '19.0.0' } }, 'tsconfig.json': '{}', 'pnpm-lock.yaml': '', 'app/page.tsx': '' });
const expressJs = () => project({ 'package.json': { type: 'module', dependencies: { express: '5.0.0' } }, 'package-lock.json': '{}' });

describe('oluşan dosyalar (anlık görüntü)', () => {
  const cases = [
    ['next-ts', { framework: 'next', typescript: true, srcDir: false }],
    ['next-js', { framework: 'next', typescript: false, srcDir: false }],
    ['next-ts-src', { framework: 'next', typescript: true, srcDir: true }],
    ['express-ts', { framework: 'express', typescript: true, srcDir: false }],
    ['express-js', { framework: 'express', typescript: false, srcDir: false }],
    ['node-js', { framework: 'node', typescript: false, srcDir: false }],
  ] as const;
  for (const [name, proj] of cases) {
    it(name, () => {
      const files = planFiles({ project: proj, lang: 'tr', domain: 'ornek.com' });
      expect(files.map((file) => file.path)).toMatchSnapshot();
      for (const file of files) {
        expect(file.content, file.path).not.toMatch(/\{\{[A-Z_]+\}\}/);
        expect(file.content).toMatchSnapshot(file.path);
      }
    });
  }

  it('alan adı yoksa yer tutucu adres, İngilizce başlık', () => {
    const files = planFiles({ project: { framework: 'next', typescript: true, srcDir: false }, lang: 'en', domain: null });
    expect(files.find((file) => file.path.endsWith('sync-products.ts'))?.content).toContain("const SITE_URL = 'https://magazaniz.com';");
    expect(files.find((file) => file.path.endsWith('CrossSellOffers.tsx'))?.content).toContain("title = 'You may also like'");
  });

  it('Next.js ucu doğru istemciyi içe aktarır, JS projesinde uzantılar doğru', () => {
    const ts = planFiles({ project: { framework: 'next', typescript: true, srcDir: false }, lang: 'tr' });
    expect(ts.find((file) => file.path === 'app/api/crossandsell/offers/route.ts')?.content).toContain("from '../../../../crossandsell/client';");
    const js = planFiles({ project: { framework: 'express', typescript: false, srcDir: false }, lang: 'tr' });
    expect(js.find((file) => file.path === 'crossandsell/router.mjs')?.content).toContain("from './client.mjs';");
    const expressTs = planFiles({ project: { framework: 'express', typescript: true, srcDir: true }, lang: 'tr' });
    expect(expressTs.find((file) => file.path === 'src/crossandsell/router.ts')?.content).toContain("from './client.js';");
  });
});

describe('--yes yolu', () => {
  it('Next.js TS: anahtar .env.local\'e, dosyalar, .gitignore, doğrulama dosyası, pnpm kurulumu', async () => {
    const cwd = nextTs();
    const prompter = fakePrompter();
    const { createClient, keys } = fakeClient();
    const exec = okExec();
    const code = await run(YES, { cwd, env: { ...TR, CROSSANDSELL_API_KEY: KEY }, prompter, createClient, exec });

    expect(code).toBe(0);
    expect(prompter.asked).toEqual([]);
    expect(keys).toEqual([KEY]);
    const files = tree(cwd);
    expect(Object.keys(files).sort()).toEqual(
      [
        '.env.local',
        '.gitignore',
        'app/api/crossandsell/offers/route.ts',
        'app/page.tsx',
        'components/CrossSellOffers.tsx',
        'crossandsell/client.ts',
        'crossandsell/report-order.ts',
        'crossandsell/sync-products.ts',
        'package.json',
        'pnpm-lock.yaml',
        'public/.well-known/crossandsell-verification.txt',
        'tsconfig.json',
      ].sort(),
    );
    expect(files['.env.local']).toBe(`CROSSANDSELL_API_KEY=${KEY}\n`);
    expect(files['.gitignore']).toContain('.env.local');
    expect(files['public/.well-known/crossandsell-verification.txt']).toBe('cs-verify-abc123');
    expect(files['crossandsell/sync-products.ts']).toContain("const SITE_URL = 'https://ornek.com';");
    expect(exec).toHaveBeenCalledWith('pnpm', ['add', '@crossandsell/sdk'], cwd);
    expect(prompter.output.join('\n')).toContain('Bağlandı: Örnek Mağaza (Test modu)');
    expect(prompter.output.join('\n')).toContain('npx @crossandsell/sdk check');
  });

  it('Express JS: .env, .mjs dosyaları, npm kurulumu, Express notları', async () => {
    const cwd = expressJs();
    const prompter = fakePrompter();
    const exec = okExec();
    const code = await run(YES, { cwd, env: { ...EN, CROSSANDSELL_API_KEY: KEY }, prompter, createClient: fakeClient({ ...STORE, domainVerified: true, verificationCode: null }).createClient, exec });

    expect(code).toBe(0);
    const files = tree(cwd);
    expect(Object.keys(files).filter((path) => path.startsWith('crossandsell/')).sort()).toEqual([
      'crossandsell/client.mjs',
      'crossandsell/offers-snippet.html',
      'crossandsell/report-order.mjs',
      'crossandsell/router.mjs',
      'crossandsell/sync-products.mjs',
    ]);
    expect(files['.env']).toBe(`CROSSANDSELL_API_KEY=${KEY}\n`);
    expect(files['public/.well-known/crossandsell-verification.txt']).toBeUndefined();
    expect(exec).toHaveBeenCalledWith('npm', ['install', '@crossandsell/sdk'], cwd);
    const out = prompter.output.join('\n');
    expect(out).toContain('app.use(crossSellRouter)');
    expect(out).toContain('--env-file=.env');
  });

  it('--framework algılamayı geçersiz kılar, --no-install kurmaz', async () => {
    const cwd = expressJs();
    const exec = okExec();
    await run({ ...YES, framework: 'node', install: false }, { cwd, env: { ...EN, CROSSANDSELL_API_KEY: KEY }, prompter: fakePrompter(), createClient: fakeClient().createClient, exec });
    const files = tree(cwd);
    expect(files['crossandsell/router.mjs']).toBeUndefined();
    expect(files['crossandsell/client.mjs']).toBeDefined();
    expect(exec).not.toHaveBeenCalled();
  });

  it('@crossandsell/sdk zaten bağımlılıksa kurmaz', async () => {
    const cwd = project({ 'package.json': { dependencies: { '@crossandsell/sdk': '^0.1.0' } } });
    const exec = okExec();
    await run(YES, { cwd, env: { ...EN, CROSSANDSELL_API_KEY: KEY }, prompter: fakePrompter(), createClient: fakeClient().createClient, exec });
    expect(exec).not.toHaveBeenCalled();
  });

  it('anahtar ortamda yoksa ya da öneki yanlışsa çıkar (1), hiçbir şey yazmaz', async () => {
    for (const env of [{ ...TR }, { ...TR, CROSSANDSELL_API_KEY: 'sk_live_x' }]) {
      const cwd = nextTs();
      const before = tree(cwd);
      const prompter = fakePrompter();
      expect(await run(YES, { cwd, env, prompter, createClient: fakeClient().createClient, exec: okExec() })).toBe(1);
      expect(tree(cwd)).toEqual(before);
    }
  });

  it('anahtar reddedilirse (401) anlaşılır mesaj, çıkış 1, dosya yok', async () => {
    const cwd = nextTs();
    const before = tree(cwd);
    const prompter = fakePrompter();
    const code = await run(YES, { cwd, env: { ...TR, CROSSANDSELL_API_KEY: KEY }, prompter, createClient: fakeClient(new FakeCrossSellError(401, 'Invalid API key')).createClient, exec: okExec() });
    expect(code).toBe(1);
    expect(prompter.output.join('\n')).toContain('Anahtar geçersiz');
    expect(tree(cwd)).toEqual(before);
  });

  it('package.json yoksa açık mesajla çıkar', async () => {
    const prompter = fakePrompter();
    expect(await run(YES, { cwd: project({}), env: { ...TR, CROSSANDSELL_API_KEY: KEY }, prompter, exec: okExec() })).toBe(1);
    expect(prompter.output.join('\n')).toContain('package.json yok');
  });
});

describe('üstüne yazmama', () => {
  it('--yes: farklı içerikli dosyayı ve var olan anahtarı korur', async () => {
    const cwd = project({ 'package.json': { dependencies: { next: '15' } }, 'tsconfig.json': '{}', 'crossandsell/client.ts': '// benim\n', '.env.local': 'CROSSANDSELL_API_KEY=cs_store_eski\n', '.gitignore': '.env*\n' });
    const prompter = fakePrompter();
    await run(YES, { cwd, env: { ...TR, CROSSANDSELL_API_KEY: KEY }, prompter, createClient: fakeClient().createClient, exec: okExec() });
    const files = tree(cwd);
    expect(files['crossandsell/client.ts']).toBe('// benim\n');
    expect(files['.env.local']).toBe('CROSSANDSELL_API_KEY=cs_store_eski\n');
    expect(files['.gitignore']).toBe('.env*\n');
    expect(prompter.output.join('\n')).toContain('crossandsell/client.ts  (atlandı (zaten var))');
  });

  it('soru sorulur; hayır denirse dokunulmaz, evet denirse yazılır', async () => {
    const cwd = project({ 'package.json': { dependencies: { next: '15' } }, 'tsconfig.json': '{}', 'crossandsell/client.ts': '// benim\n', 'crossandsell/report-order.ts': '// benim\n', '.env.local': 'A=1\nCROSSANDSELL_API_KEY=cs_store_eski\n' });
    // framework, anahtar, .env.local değişsin mi (evet), client.ts (hayır), report-order.ts (evet), kurulum (hayır)
    const prompter = fakePrompter(['next', KEY, true, false, true, false]);
    const code = await run(ASK, { cwd, env: TR, prompter, createClient: fakeClient().createClient, exec: okExec() });
    expect(code).toBe(0);
    const files = tree(cwd);
    expect(files['crossandsell/client.ts']).toBe('// benim\n');
    expect(files['crossandsell/report-order.ts']).toContain('reportOrder');
    expect(files['.env.local']).toBe(`A=1\nCROSSANDSELL_API_KEY=${KEY}\n`);
    expect(prompter.asked.filter((question) => question.includes('Üzerine yazılsın mı'))).toEqual([
      'crossandsell/client.ts zaten var. Üzerine yazılsın mı?',
      'crossandsell/report-order.ts zaten var. Üzerine yazılsın mı?',
    ]);
  });

  it('aynı içerikli dosya için soru sorulmaz ("değişmedi")', async () => {
    const content = planFiles({ project: { framework: 'node', typescript: false, srcDir: false }, lang: 'en', domain: STORE.domain })[0]!;
    const cwd = project({ 'package.json': {}, [content.path]: content.content });
    const prompter = fakePrompter();
    await run(YES, { cwd, env: { ...EN, CROSSANDSELL_API_KEY: KEY }, prompter, createClient: fakeClient().createClient, exec: okExec() });
    expect(prompter.output.join('\n')).toContain(`${content.path}  (unchanged)`);
  });
});

describe('--dry-run', () => {
  it('hiçbir şey yazmaz, kurmaz; yapılacakları listeler', async () => {
    const cwd = nextTs();
    const before = tree(cwd);
    const prompter = fakePrompter();
    const exec = okExec();
    const code = await run({ ...YES, dryRun: true }, { cwd, env: { ...TR, CROSSANDSELL_API_KEY: KEY }, prompter, createClient: fakeClient().createClient, exec });
    expect(code).toBe(0);
    expect(tree(cwd)).toEqual(before);
    expect(exec).not.toHaveBeenCalled();
    const out = prompter.output.join('\n');
    expect(out).toContain('hiçbir şey yazılmadı');
    expect(out).toContain('components/CrossSellOffers.tsx  (oluşturulacak)');
    expect(out).toContain('Kurulacak: pnpm add @crossandsell/sdk');
  });

  it('etkileşimli kipte de üstüne yazma sorusu sormaz', async () => {
    const cwd = project({ 'package.json': {}, 'crossandsell/client.mjs': '// benim\n' });
    const prompter = fakePrompter(['node', KEY]);
    await run({ ...ASK, dryRun: true }, { cwd, env: EN, prompter, createClient: fakeClient().createClient, exec: okExec() });
    expect(prompter.asked).toHaveLength(2);
    expect(prompter.output.join('\n')).toContain('crossandsell/client.mjs  (would skip (already exists))');
  });
});

describe('etkileşimli yol', () => {
  it('yanlış anahtar sonrası yeniden sorar; kurulumu onayla çalıştırır', async () => {
    const cwd = nextTs();
    let calls = 0;
    const createClient = (apiKey: string) => ({
      store: {
        get: async () => {
          calls += 1;
          if (apiKey !== KEY) throw new FakeCrossSellError(401, `bad key ${apiKey}`);
          return STORE;
        },
      },
    });
    const exec = okExec();
    const prompter = fakePrompter(['next', 'cs_store_wrong', true, KEY, true]);
    const code = await run(ASK, { cwd, env: TR, prompter, createClient, exec });
    expect(code).toBe(0);
    expect(calls).toBe(2);
    expect(exec).toHaveBeenCalledOnce();
    expect(readFileSync(join(cwd, '.env.local'), 'utf8')).toBe(`CROSSANDSELL_API_KEY=${KEY}\n`);
  });

  it('iptal 130 döner, dosya yazmaz', async () => {
    const cwd = nextTs();
    const before = tree(cwd);
    const prompter = fakePrompter(['next', 'cancel']);
    expect(await run(ASK, { cwd, env: TR, prompter, createClient: fakeClient().createClient, exec: okExec() })).toBe(130);
    expect(tree(cwd)).toEqual(before);
  });

  it('kurulum başarısızsa uyarır, elle komutu söyler', async () => {
    const cwd = expressJs();
    const prompter = fakePrompter(['express', KEY, true]);
    await run(ASK, { cwd, env: EN, prompter, createClient: fakeClient().createClient, exec: vi.fn<Exec>(async () => false) });
    expect(prompter.output.join('\n')).toContain('warn: Install failed. Run it yourself: npm install @crossandsell/sdk');
  });
});

describe('anahtar hiçbir çıktıda yok', () => {
  it('başarılı, hatalı ve dry-run yollarında çıktılar ve ortam dışı dosyalar anahtarı içermez', async () => {
    const runs = [
      { options: YES, client: fakeClient().createClient },
      { options: { ...YES, dryRun: true }, client: fakeClient().createClient },
      // SDK hatası anahtarı içerse bile maskelenir
      { options: YES, client: fakeClient(new FakeCrossSellError(500, `server error for ${KEY}`)).createClient },
      { options: YES, client: fakeClient(new Error(`boom ${KEY}`)).createClient },
    ];
    for (const { options, client } of runs) {
      for (const cwd of [nextTs(), expressJs()]) {
        const prompter = fakePrompter();
        await run(options, { cwd, env: { ...TR, CROSSANDSELL_API_KEY: KEY }, prompter, createClient: client, exec: okExec() });
        expect(prompter.output.join('\n')).not.toContain(KEY);
        expect(prompter.output.join('\n')).not.toContain('secret123');
        for (const [path, content] of Object.entries(tree(cwd))) {
          if (path === '.env' || path === '.env.local') continue;
          expect(content, path).not.toContain(KEY);
        }
      }
    }
  });
});
