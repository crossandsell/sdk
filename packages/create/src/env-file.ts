/** Ortam dosyası ve `.gitignore` için saf yardımcılar (dosya okuma/yazma `run.ts`'te). */

const KEY_LINE = /^\s*(?:export\s+)?CROSSANDSELL_API_KEY\s*=/;

export function hasApiKey(content: string): boolean {
  return content.split(/\r?\n/).some((line) => KEY_LINE.test(line));
}

/** Değişkeni ekler ya da (varsa) değerini değiştirir; dosyanın geri kalanına dokunmaz. */
export function setApiKey(content: string, apiKey: string): string {
  const line = `CROSSANDSELL_API_KEY=${apiKey}`;
  if (hasApiKey(content)) {
    return content
      .split(/(\r?\n)/)
      .map((part) => (KEY_LINE.test(part) ? line : part))
      .join('');
  }
  if (!content) return `${line}\n`;
  return `${content}${content.endsWith('\n') ? '' : '\n'}${line}\n`;
}

/** `.gitignore` deseninin dosya adını kapsayıp kapsamadığı: yalnız `*` ve baştaki `/` desteklenir (yeterli; şüphede ekleriz). */
function matches(pattern: string, name: string): boolean {
  const clean = pattern.replace(/^\//, '').replace(/\/$/, '');
  if (clean.includes('/')) return false;
  const regex = new RegExp(`^${clean.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`);
  return regex.test(name);
}

export function isIgnored(gitignore: string, name: string): boolean {
  let ignored = false;
  for (const raw of gitignore.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('!')) {
      if (matches(line.slice(1), name)) ignored = false;
    } else if (matches(line, name)) {
      ignored = true;
    }
  }
  return ignored;
}

export function addIgnore(gitignore: string, name: string): string {
  if (isIgnored(gitignore, name)) return gitignore;
  const block = `# Cross&Sell API key\n${name}\n`;
  if (!gitignore) return block;
  return `${gitignore}${gitignore.endsWith('\n') ? '' : '\n'}\n${block}`;
}
