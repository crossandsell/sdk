import * as clack from '@clack/prompts';

export class CancelledError extends Error {
  constructor() {
    super('cancelled');
  }
}

export interface Spinner {
  start(message: string): void;
  stop(message: string, failed?: boolean): void;
}

/** Sihirbazın konuştuğu yüz: gerçekte @clack/prompts, testte kayıt tutan sahte. */
export interface Prompter {
  intro(message: string): void;
  outro(message: string): void;
  info(message: string): void;
  success(message: string): void;
  warn(message: string): void;
  error(message: string): void;
  note(body: string, title: string): void;
  select<T extends string>(options: { message: string; options: Array<{ value: T; label: string }>; initialValue: T }): Promise<T>;
  password(options: { message: string; validate: (value: string) => string | undefined }): Promise<string>;
  confirm(options: { message: string; initialValue: boolean }): Promise<boolean>;
  spinner(): Spinner;
}

function unwrap<T>(value: T | symbol): T {
  if (clack.isCancel(value)) throw new CancelledError();
  return value as T;
}

export const clackPrompter: Prompter = {
  intro: (message) => clack.intro(message),
  outro: (message) => clack.outro(message),
  info: (message) => clack.log.info(message),
  success: (message) => clack.log.success(message),
  warn: (message) => clack.log.warn(message),
  error: (message) => clack.log.error(message),
  note: (body, title) => clack.note(body, title),
  select: async (options) => unwrap(await clack.select(options as Parameters<typeof clack.select>[0])) as typeof options.initialValue,
  password: async ({ message, validate }) => unwrap(await clack.password({ message, mask: '•', validate: (value) => validate(value ?? '') })),
  confirm: async (options) => unwrap(await clack.confirm(options)),
  spinner: () => {
    const spin = clack.spinner();
    return { start: (message) => spin.start(message), stop: (message, failed) => spin.stop(message, failed ? 1 : 0) };
  },
};
