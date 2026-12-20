/**
 * `@crossandsell/sdk` paketinin sihirbazın kullandığı küçük yüzü (AGENTS.md sözleşmesi: `new CrossSell({ apiKey }).store.get()`).
 * Paket çalışma anında yüklenir; testler sahte bir `createClient` verir.
 */
export interface StoreSummary {
  mode?: 'test' | 'live';
  storeName?: string | null;
  domain?: string | null;
  domainVerified?: boolean;
  verificationCode?: string | null;
}

export interface WizardClient {
  store: { get(): Promise<StoreSummary> };
}

export type CreateClient = (apiKey: string) => WizardClient | Promise<WizardClient>;

export const loadClient: CreateClient = async (apiKey) => {
  const name = '@crossandsell/sdk';
  const sdk = (await import(name)) as { CrossSell: new (options: { apiKey: string }) => WizardClient };
  return new sdk.CrossSell({ apiKey });
};

/** SDK hatasından (`CrossSellError`: `status`, `type`) ya da ağ hatasından sınıf. */
export function errorKind(error: unknown): 'unauthorized' | 'rate-limited' | 'network' | 'other' {
  const status = typeof error === 'object' && error !== null && 'status' in error ? (error as { status: unknown }).status : undefined;
  if (status === 401 || status === 403) return 'unauthorized';
  if (status === 429) return 'rate-limited';
  if (typeof status !== 'number' || status === 0) return 'network';
  return 'other';
}
