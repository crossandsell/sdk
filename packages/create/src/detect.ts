import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

export type Framework = 'next' | 'express' | 'node';
export type PackageManager = 'pnpm' | 'yarn' | 'bun' | 'npm';

export interface Project {
  cwd: string;
  framework: Framework;
  packageManager: PackageManager;
  typescript: boolean;
  /** `src/` klasörü varsa kod oraya yazılır (Next.js `src/app` düzeni ve Express `rootDir: src` projeleri). */
  srcDir: boolean;
  hasCrossSellDependency: boolean;
}

export class DetectError extends Error {
  constructor(public readonly reason: 'no-package-json' | 'bad-package-json') {
    super(reason);
  }
}

interface PackageJson {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

const isDir = (path: string) => existsSync(path) && statSync(path).isDirectory();

export function detectFramework(pkg: PackageJson): Framework {
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  if (deps.next) return 'next';
  if (deps.express) return 'express';
  return 'node';
}

/** Kilit dosyasından; yoksa komutu çalıştıranın kullanıcı aracısından (`npm_config_user_agent`); o da yoksa npm. */
export function detectPackageManager(cwd: string, env: NodeJS.ProcessEnv): PackageManager {
  if (existsSync(join(cwd, 'pnpm-lock.yaml'))) return 'pnpm';
  if (existsSync(join(cwd, 'yarn.lock'))) return 'yarn';
  if (existsSync(join(cwd, 'bun.lockb')) || existsSync(join(cwd, 'bun.lock'))) return 'bun';
  if (existsSync(join(cwd, 'package-lock.json'))) return 'npm';
  const agent = env.npm_config_user_agent ?? '';
  if (agent.startsWith('pnpm')) return 'pnpm';
  if (agent.startsWith('yarn')) return 'yarn';
  if (agent.startsWith('bun')) return 'bun';
  return 'npm';
}

export function detectProject(cwd: string, env: NodeJS.ProcessEnv): Project {
  const pkgPath = join(cwd, 'package.json');
  if (!existsSync(pkgPath)) throw new DetectError('no-package-json');
  let pkg: PackageJson;
  try {
    pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) as PackageJson;
  } catch {
    throw new DetectError('bad-package-json');
  }
  const framework = detectFramework(pkg);
  const srcDir = framework === 'next' ? isDir(join(cwd, 'src', 'app')) && !isDir(join(cwd, 'app')) : isDir(join(cwd, 'src'));
  return {
    cwd,
    framework,
    packageManager: detectPackageManager(cwd, env),
    typescript: existsSync(join(cwd, 'tsconfig.json')),
    srcDir,
    hasCrossSellDependency: Boolean(pkg.dependencies?.['@crossandsell/sdk'] ?? pkg.devDependencies?.['@crossandsell/sdk']),
  };
}

export function installCommand(pm: PackageManager): [string, string[]] {
  return pm === 'npm' ? ['npm', ['install', '@crossandsell/sdk']] : [pm, ['add', '@crossandsell/sdk']];
}
