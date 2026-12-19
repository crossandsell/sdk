import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Options } from './args.js';
import { DetectError, detectProject, installCommand, type Framework } from './detect.js';
import { addIgnore, hasApiKey, setApiKey } from './env-file.js';
import { detectLang, MESSAGES, type Messages } from './i18n.js';
import { envFileName, planFiles, VERIFICATION_PATH } from './plan.js';
import { CancelledError, type Prompter } from './prompter.js';
import { errorKind, loadClient, type CreateClient, type StoreSummary } from './sdk.js';

export type Exec = (command: string, args: string[], cwd: string) => Promise<boolean>;

export interface Deps {
  cwd: string;
  env: NodeJS.ProcessEnv;
  prompter: Prompter;
  createClient?: CreateClient;
  exec?: Exec;
}

type Status = 'create' | 'update' | 'skip' | 'same';
interface Change {
  path: string;
  content: string;
  status: Status;
}

const defaultExec: Exec = (command, args, cwd) =>
  new Promise((resolve) => {
    const child = spawn(command, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' });
    child.on('error', () => resolve(false));
    child.on('close', (code) => resolve(code === 0));
  });

/** Anahtarın hiçbir çıktıya düşmemesi için: her mesajda anahtar maskelenir. */
function redactingPrompter(prompter: Prompter, secret: () => string | undefined): Prompter {
  const clean = (text: string) => {
    const key = secret();
    return key ? text.split(key).join('cs_store_•••') : text;
  };
  return {
    ...prompter,
    intro: (m) => prompter.intro(clean(m)),
    outro: (m) => prompter.outro(clean(m)),
    info: (m) => prompter.info(clean(m)),
    success: (m) => prompter.success(clean(m)),
    warn: (m) => prompter.warn(clean(m)),
    error: (m) => prompter.error(clean(m)),
    note: (body, title) => prompter.note(clean(body), clean(title)),
    spinner: () => {
      const spin = prompter.spinner();
      return { start: (m) => spin.start(clean(m)), stop: (m, failed) => spin.stop(clean(m), failed) };
    },
  };
}

function validateKey(t: Messages, value: string): string | undefined {
  const key = value.trim();
  if (!key) return t.keyRequired;
  if (!key.startsWith('cs_store_')) return t.keyPrefix;
  return undefined;
}

function read(path: string): string | undefined {
  return existsSync(path) ? readFileSync(path, 'utf8') : undefined;
}

export async function run(options: Options, deps: Deps): Promise<number> {
  const lang = detectLang(deps.env);
  const t = MESSAGES[lang];
  let apiKey: string | undefined;
  const ui = redactingPrompter(deps.prompter, () => apiKey);
  const createClient = deps.createClient ?? loadClient;
  const exec = deps.exec ?? defaultExec;
  const interactive = !options.yes;

  try {
    ui.intro(t.intro);

    // 1. Algılama
    let project;
    try {
      project = detectProject(deps.cwd, deps.env);
    } catch (error) {
      if (error instanceof DetectError) {
        ui.error(error.reason === 'no-package-json' ? t.noPackageJson : t.badPackageJson);
        return 1;
      }
      throw error;
    }
    ui.info(t.detected(t.frameworkNames[project.framework], project.packageManager, project.typescript));

    // 2. Proje türü
    let framework: Framework = options.framework ?? project.framework;
    if (interactive && !options.framework) {
      framework = await ui.select<Framework>({
        message: t.frameworkQuestion,
        initialValue: project.framework,
        options: (['next', 'express', 'node'] as const).map((value) => ({ value, label: t.frameworkNames[value] })),
      });
    }
    project = { ...project, framework };

    // 3. Anahtar ve denetim
    let store: StoreSummary | undefined;
    if (!interactive) {
      apiKey = deps.env.CROSSANDSELL_API_KEY?.trim();
      if (!apiKey) {
        ui.error(t.keyMissingEnv);
        return 1;
      }
      const invalid = validateKey(t, apiKey);
      if (invalid) {
        ui.error(invalid);
        return 1;
      }
    } else {
      ui.info(t.keyHint);
    }
    while (!store) {
      if (interactive) {
        apiKey = (await ui.password({ message: t.keyQuestion, validate: (value) => validateKey(t, value) })).trim();
      }
      const key = apiKey as string;
      const spin = ui.spinner();
      spin.start(t.keyChecking);
      try {
        const client = await createClient(key);
        store = await client.store.get();
        spin.stop(t.keyOk(store.storeName || t.unnamedStore, store.mode === 'live' ? t.modeLive : t.modeTest));
      } catch (error) {
        const kind = errorKind(error);
        const detail = error instanceof Error ? error.message : String(error);
        spin.stop(
          kind === 'unauthorized' ? t.keyInvalid : kind === 'rate-limited' ? t.keyRateLimited : kind === 'network' ? t.keyNetwork : t.keyFailed(detail),
          true,
        );
        if (!interactive || !(await ui.confirm({ message: t.keyRetry, initialValue: true }))) return 1;
      }
    }
    const verifiedKey = apiKey as string;

    // 4–5. Yapılacak değişiklikler (henüz hiçbir şey yazılmadı)
    const changes: Change[] = [];
    const decide = async (path: string, content: string, ask: (path: string) => string = t.overwrite): Promise<void> => {
      const existing = read(join(deps.cwd, path));
      if (existing === undefined) return void changes.push({ path, content, status: 'create' });
      if (existing === content) return void changes.push({ path, content, status: 'same' });
      const overwrite = interactive && !options.dryRun ? await ui.confirm({ message: ask(path), initialValue: false }) : false;
      changes.push({ path, content, status: overwrite ? 'update' : 'skip' });
    };

    const envFile = envFileName(framework);
    const envExisting = read(join(deps.cwd, envFile));
    if (envExisting === undefined) {
      changes.push({ path: envFile, content: setApiKey('', verifiedKey), status: 'create' });
    } else if (!hasApiKey(envExisting)) {
      changes.push({ path: envFile, content: setApiKey(envExisting, verifiedKey), status: 'update' });
    } else {
      const next = setApiKey(envExisting, verifiedKey);
      const replace = next !== envExisting && interactive && !options.dryRun ? await ui.confirm({ message: t.envExists(envFile), initialValue: false }) : false;
      changes.push({ path: envFile, content: next, status: next === envExisting ? 'same' : replace ? 'update' : 'skip' });
      if (next !== envExisting && !replace) ui.info(t.envKept(envFile));
    }

    const gitignore = read(join(deps.cwd, '.gitignore'));
    const ignored = addIgnore(gitignore ?? '', envFile);
    if (ignored !== (gitignore ?? '')) changes.push({ path: '.gitignore', content: ignored, status: gitignore === undefined ? 'create' : 'update' });

    for (const file of planFiles({ project, lang, domain: store.domain })) await decide(file.path, file.content);

    const needsVerification = store.domainVerified === false && Boolean(store.verificationCode);
    if (needsVerification) await decide(VERIFICATION_PATH, store.verificationCode as string);

    const [command, commandArgs] = installCommand(project.packageManager);
    const installLine = [command, ...commandArgs].join(' ');
    const wantsInstall = options.install && !project.hasCrossSellDependency;

    // --dry-run: yalnız listele
    if (options.dryRun) {
      const lines = changes.map((change) => `${change.path}  (${t.dryStatus[change.status]})`);
      if (wantsInstall) lines.push(t.wouldInstall(installLine));
      ui.note(lines.join('\n'), t.dryRunTitle);
      ui.outro(t.outro);
      return 0;
    }

    // Yazma
    for (const change of changes) {
      if (change.status !== 'create' && change.status !== 'update') continue;
      const target = join(deps.cwd, change.path);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, change.content);
    }

    // 6. Paket kurulumu
    if (!options.install) ui.info(t.installSkipped(installLine));
    else if (project.hasCrossSellDependency) ui.info(t.alreadyInstalled);
    else if (!interactive || (await ui.confirm({ message: t.installQuestion(installLine), initialValue: true }))) {
      ui.info(t.installing(installLine));
      if (!(await exec(command, commandArgs, deps.cwd))) ui.warn(t.installFailed(installLine));
    } else ui.info(t.installSkipped(installLine));

    // 7. Son ekran
    ui.note(changes.map((change) => `${change.path}  (${t.status[change.status]})`).join('\n'), t.doneTitle);
    if (needsVerification) {
      const how = framework === 'next' ? t.domainNext : framework === 'express' ? t.domainExpress : t.domainNode;
      ui.note(`${VERIFICATION_PATH}\n${how}\n${t.domainAfter}`, t.domainTitle);
    }
    if (framework === 'express') {
      const router = changes.find((change) => change.path.includes('crossandsell/router.'));
      if (router) ui.info(t.expressMount(router.path));
    }
    if (framework !== 'next') ui.info(t.envLoadNode);
    const steps = t.nextSteps(framework);
    if (framework === 'node') steps[2] = t.nodeOffers;
    ui.note([...steps.map((step, index) => `${index + 1}. ${step}`), '', t.checkCommand, t.docs].join('\n'), t.nextStepsTitle);
    ui.outro(t.outro);
    return 0;
  } catch (error) {
    if (error instanceof CancelledError) {
      ui.outro(t.cancelled);
      return 130;
    }
    throw error;
  }
}
