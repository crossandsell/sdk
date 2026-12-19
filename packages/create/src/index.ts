#!/usr/bin/env node
import { parseArgs } from './args.js';
import { detectLang, MESSAGES } from './i18n.js';
import { clackPrompter } from './prompter.js';
import { run } from './run.js';

const t = MESSAGES[detectLang(process.env)];
const parsed = parseArgs(process.argv.slice(2));

if (!parsed.ok) {
  console.error(parsed.error === 'unknown' ? t.unknownFlag(parsed.flag) : t.badFramework(parsed.value));
  process.exit(1);
} else if (parsed.options.help) {
  console.log(t.help);
} else {
  run(parsed.options, { cwd: process.cwd(), env: process.env, prompter: clackPrompter }).then(
    (code) => process.exit(code),
    (error: unknown) => {
      // Beklenmeyen hata: yalnız mesaj; anahtar hiçbir yerde taşınmaz (ortamdan okunur, mesaja konmaz).
      const key = process.env.CROSSANDSELL_API_KEY;
      const message = error instanceof Error ? error.message : String(error);
      console.error(key ? message.split(key).join('cs_store_•••') : message);
      process.exit(1);
    },
  );
}
