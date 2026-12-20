import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { Framework } from '../src/detect.js';
import { planFiles } from '../src/plan.js';

/*
 * Üretilen dosyalar gerçek `@crossandsell/sdk` tiplerine karşı derlenir (Next.js, React, Express için küçük taslaklarla).
 * SDK henüz derlenmediyse (dist yok) atlanır; CI önce build çalıştırır.
 */
const pkgDir = fileURLToPath(new URL('..', import.meta.url));
const sdkTypes = join(pkgDir, 'node_modules/@crossandsell/sdk/dist/index.d.ts');
const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc');

const NODE_CASES: Array<[string, Framework, boolean]> = [['express-ts', 'express', true], ['express-js', 'express', false], ['node-ts', 'node', true], ['node-js', 'node', false]];
const NEXT_CASES: Array<[string, Framework, boolean]> = [['next-ts', 'next', true], ['next-js', 'next', false]];

function check(name: string, cases: Array<[string, Framework, boolean]>, module: Record<string, string>) {
  const dir = join(pkgDir, `.typecheck-${name}`);
  rmSync(dir, { recursive: true, force: true });
  try {
    for (const [folder, framework, typescript] of cases) {
      for (const file of planFiles({ project: { framework, typescript, srcDir: false }, lang: 'tr', domain: 'ornek.com' })) {
        const target = join(dir, folder, file.path);
        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, file.content);
      }
    }
    copyFileSync(join(pkgDir, 'test/fixtures/framework-stubs.d.ts'), join(dir, 'stubs.d.ts'));
    writeFileSync(
      join(dir, 'tsconfig.json'),
      JSON.stringify({
        compilerOptions: { target: 'ES2022', ...module, lib: ['ES2022', 'DOM', 'DOM.Iterable'], types: ['node'], typeRoots: [join(pkgDir, 'node_modules/@types')], strict: true, noEmit: true, allowJs: true, checkJs: true, jsx: 'preserve', skipLibCheck: true },
        include: ['stubs.d.ts', '*/**/*'],
      }),
    );
    return execFileSync(process.execPath, [tsc, '-p', join(dir, 'tsconfig.json')], { cwd: pkgDir, encoding: 'utf8' });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe.skipIf(!existsSync(sdkTypes))('üretilen kod SDK tipleriyle derlenir', () => {
  it('Express ve Node (NodeNext)', () => {
    expect(() => check('node', NODE_CASES, { module: 'NodeNext' })).not.toThrow();
  }, 60_000);
  it('Next.js (paketleyici çözümlemesi)', () => {
    expect(() => check('next', NEXT_CASES, { module: 'ESNext', moduleResolution: 'bundler' })).not.toThrow();
  }, 60_000);
});
