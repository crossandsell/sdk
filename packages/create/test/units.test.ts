import { describe, expect, it } from 'vitest';
import { parseArgs } from '../src/args.js';
import { DetectError, detectFramework, detectPackageManager, detectProject, installCommand } from '../src/detect.js';
import { addIgnore, hasApiKey, isIgnored, setApiKey } from '../src/env-file.js';
import { detectLang } from '../src/i18n.js';
import { relativeImport, siteUrl } from '../src/plan.js';
import { errorKind } from '../src/sdk.js';
import { project } from './helpers.js';

describe('algılama', () => {
  it('framework: next > express > node', () => {
    expect(detectFramework({ dependencies: { next: '15', express: '5' } })).toBe('next');
    expect(detectFramework({ devDependencies: { express: '4' } })).toBe('express');
    expect(detectFramework({ dependencies: { fastify: '5' } })).toBe('node');
    expect(detectFramework({})).toBe('node');
  });

  it('paket yöneticisi kilit dosyasından, yoksa user agent, yoksa npm', () => {
    expect(detectPackageManager(project({ 'pnpm-lock.yaml': '' }), {})).toBe('pnpm');
    expect(detectPackageManager(project({ 'yarn.lock': '' }), {})).toBe('yarn');
    expect(detectPackageManager(project({ 'bun.lockb': '' }), {})).toBe('bun');
    expect(detectPackageManager(project({ 'bun.lock': '' }), {})).toBe('bun');
    expect(detectPackageManager(project({ 'package-lock.json': '' }), {})).toBe('npm');
    expect(detectPackageManager(project({}), { npm_config_user_agent: 'pnpm/9.15.0 npm/? node/v22' })).toBe('pnpm');
    expect(detectPackageManager(project({}), { npm_config_user_agent: 'yarn/1.22.0' })).toBe('yarn');
    expect(detectPackageManager(project({}), {})).toBe('npm');
  });

  it('TypeScript, src düzeni ve var olan bağımlılık', () => {
    const next = detectProject(project({ 'package.json': { dependencies: { next: '15', '@crossandsell/sdk': '^0.1.0' } }, 'tsconfig.json': '{}', 'src/app/page.tsx': '' }), {});
    expect(next).toMatchObject({ framework: 'next', typescript: true, srcDir: true, hasCrossSellDependency: true });
    const nextRoot = detectProject(project({ 'package.json': { dependencies: { next: '15' } }, 'app/page.jsx': '', 'src/lib/x.js': '' }), {});
    expect(nextRoot).toMatchObject({ typescript: false, srcDir: false, hasCrossSellDependency: false });
    const express = detectProject(project({ 'package.json': { dependencies: { express: '5' } }, 'src/index.ts': '' }), {});
    expect(express).toMatchObject({ framework: 'express', srcDir: true });
  });

  it('package.json yoksa ya da bozuksa açık hata', () => {
    expect(() => detectProject(project({}), {})).toThrow(DetectError);
    try {
      detectProject(project({ 'package.json': '{ bozuk' }), {});
    } catch (error) {
      expect((error as DetectError).reason).toBe('bad-package-json');
    }
  });

  it('kurulum komutu', () => {
    expect(installCommand('npm')).toEqual(['npm', ['install', '@crossandsell/sdk']]);
    expect(installCommand('pnpm')).toEqual(['pnpm', ['add', '@crossandsell/sdk']]);
    expect(installCommand('yarn')).toEqual(['yarn', ['add', '@crossandsell/sdk']]);
    expect(installCommand('bun')).toEqual(['bun', ['add', '@crossandsell/sdk']]);
  });
});

describe('ortam dosyası ve .gitignore', () => {
  it('anahtarı ekler, varsa yerinde değiştirir, gerisine dokunmaz', () => {
    expect(setApiKey('', 'cs_store_a')).toBe('CROSSANDSELL_API_KEY=cs_store_a\n');
    expect(setApiKey('A=1', 'cs_store_a')).toBe('A=1\nCROSSANDSELL_API_KEY=cs_store_a\n');
    expect(setApiKey('A=1\r\nCROSSANDSELL_API_KEY=old\r\nB=2\r\n', 'cs_store_b')).toBe('A=1\r\nCROSSANDSELL_API_KEY=cs_store_b\r\nB=2\r\n');
    expect(hasApiKey('export CROSSANDSELL_API_KEY=x')).toBe(true);
    expect(hasApiKey('# CROSSANDSELL_API_KEY=x\nOTHER_CROSSANDSELL_API_KEY=y')).toBe(false);
  });

  it('desenler ve olumsuzlama', () => {
    expect(isIgnored('.env', '.env')).toBe(true);
    expect(isIgnored('.env*', '.env.local')).toBe(true);
    expect(isIgnored('.env*.local', '.env.local')).toBe(true);
    expect(isIgnored('/.env.local', '.env.local')).toBe(true);
    expect(isIgnored('.env.*\n!.env.local', '.env.local')).toBe(false);
    expect(isIgnored('# .env\nnode_modules', '.env')).toBe(false);
    expect(isIgnored('config/.env', '.env')).toBe(false);
  });

  it('kapsanmıyorsa ekler, kapsanıyorsa aynı bırakır', () => {
    expect(addIgnore('', '.env')).toBe('# Cross&Sell API key\n.env\n');
    expect(addIgnore('node_modules', '.env')).toBe('node_modules\n\n# Cross&Sell API key\n.env\n');
    expect(addIgnore('.env*\n', '.env.local')).toBe('.env*\n');
  });
});

describe('küçük yardımcılar', () => {
  it('dil LANG ile', () => {
    expect(detectLang({ LANG: 'tr_TR.UTF-8' })).toBe('tr');
    expect(detectLang({ LC_ALL: 'tr_TR.UTF-8', LANG: 'en_US.UTF-8' })).toBe('tr');
    expect(detectLang({ LANG: 'en_US.UTF-8' })).toBe('en');
    expect(detectLang({})).toBe('en');
  });

  it('bayraklar', () => {
    expect(parseArgs(['--', '--yes', '--framework', 'express', '--no-install', '--dry-run'])).toEqual({ ok: true, options: { yes: true, framework: 'express', install: false, dryRun: true, help: false } });
    expect(parseArgs(['--framework=next', '-h'])).toEqual({ ok: true, options: { yes: false, framework: 'next', install: true, dryRun: false, help: true } });
    expect(parseArgs(['--framework', 'remix'])).toEqual({ ok: false, error: 'framework', value: 'remix' });
    expect(parseArgs(['--key', 'x'])).toEqual({ ok: false, error: 'unknown', flag: '--key' });
  });

  it('göreli içe aktarma ve site adresi', () => {
    expect(relativeImport('app/api/crossandsell/offers/route.ts', 'crossandsell/client')).toBe('../../../../crossandsell/client');
    expect(relativeImport('src/app/api/crossandsell/offers/route.ts', 'src/crossandsell/client')).toBe('../../../../crossandsell/client');
    expect(relativeImport('crossandsell/router.ts', 'crossandsell/client')).toBe('./client');
    expect(siteUrl('ornek.com')).toBe('https://ornek.com');
    expect(siteUrl('https://www.ornek.com/')).toBe('https://www.ornek.com');
    expect(siteUrl(null)).toBe('https://magazaniz.com');
  });

  it('hata sınıfı', () => {
    expect(errorKind({ status: 401 })).toBe('unauthorized');
    expect(errorKind({ status: 429 })).toBe('rate-limited');
    expect(errorKind(new TypeError('fetch failed'))).toBe('network');
    expect(errorKind({ status: 500 })).toBe('other');
  });
});
