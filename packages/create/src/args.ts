import type { Framework } from './detect.js';

export interface Options {
  yes: boolean;
  framework?: Framework;
  install: boolean;
  dryRun: boolean;
  help: boolean;
}

export type ParseResult = { ok: true; options: Options } | { ok: false; error: 'unknown'; flag: string } | { ok: false; error: 'framework'; value: string };

const FRAMEWORKS: Framework[] = ['next', 'express', 'node'];

export function parseArgs(argv: string[]): ParseResult {
  const options: Options = { yes: false, install: true, dryRun: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i] ?? '';
    if (arg === '--') continue;
    if (arg === '--yes' || arg === '-y') options.yes = true;
    else if (arg === '--no-install') options.install = false;
    else if (arg === '--dry-run') options.dryRun = true;
    else if (arg === '--help' || arg === '-h') options.help = true;
    else if (arg === '--framework' || arg.startsWith('--framework=')) {
      const value = arg.includes('=') ? arg.slice('--framework='.length) : (argv[++i] ?? '');
      if (!FRAMEWORKS.includes(value as Framework)) return { ok: false, error: 'framework', value };
      options.framework = value as Framework;
    } else return { ok: false, error: 'unknown', flag: arg };
  }
  return { ok: true, options };
}
