import pkg from '../package.json' with { type: 'json' };
import type { components, operations } from './schema.js';

// ---------------------------------------------------------------------------
// Types derived from the OpenAPI document (src/schema.ts, generated)
// ---------------------------------------------------------------------------

type Schemas = components['schemas'];
type Op = operations;

type JsonOf<R> = R extends { content: { 'application/json': infer B } } ? B : never;
type Ok<K extends keyof Op> = Op[K]['responses'] extends { 200: infer R } ? JsonOf<R> : never;
type DataOf<K extends keyof Op> = Ok<K> extends { data?: infer D } ? Exclude<D, undefined> : never;
type QueryOf<K extends keyof Op> = Op[K]['parameters'] extends { query?: infer Q } ? Exclude<Q, undefined> : never;
type BodyOf<K extends keyof Op> = Op[K] extends { requestBody?: infer B } ? JsonOf<Exclude<B, undefined>> : never;

export type Store = Schemas['Store'];
export type Product = Schemas['Product'];
export type ProductInput = Schemas['ProductInput'];
export type SelectionInput = Schemas['SelectionInput'];
export type Selection = Schemas['Selection'];
export type Offer = Schemas['Offer'];
export type OrderInput = Schemas['OrderInput'];
/** The `error` object of an API error response. */
export type ApiErrorBody = Schemas['Error']['error'];

export type UpsertProductsResult = DataOf<'upsertProducts'>;
export type ListProductsParams = QueryOf<'listProducts'>;
/** List page; keeps `object`, `has_more` and `next_cursor`. */
export type ProductList = Ok<'listProducts'>;
export type DeleteProductResult = DataOf<'deleteProduct'>;
export type Placement = NonNullable<QueryOf<'listOffers'>['placement']>;
export type ListOffersParams = Omit<QueryOf<'listOffers'>, 'demo'> & {
  /** Test mode only: sample offer when there is no real one. Sent as `demo=1` / `demo=0`. */
  demo?: boolean;
};
/** Offer list; keeps `object`, `demo`, `reason` and `message`. */
export type OfferList = Ok<'listOffers'>;
export type CreateOrderResult = DataOf<'createOrder'>;
export type RefundInput = BodyOf<'refundOrder'>;
export type RefundOrderResult = DataOf<'refundOrder'>;
export type ImpressionParams = QueryOf<'recordImpression'>;
export type VerifyDomainResult = DataOf<'verifyDomain'>;

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

export interface CrossSellErrorInit {
  status: number;
  type: string;
  code?: string;
  requestId?: string;
  retryAfter?: number;
  param?: string | null;
  details?: Record<string, unknown>;
}

/**
 * Every failure (HTTP, network, timeout, unreadable response) is a CrossSellError.
 * `status` is 0 when no HTTP response was received.
 */
export class CrossSellError extends Error {
  readonly status: number;
  readonly type: string;
  readonly code?: string;
  readonly requestId?: string;
  /** Seconds from `Retry-After` (429). */
  readonly retryAfter?: number;
  /** The field the error is about, if any. */
  readonly param?: string | null;
  /** The API's `error` object (extra fields such as `issues`, `ids`, `limit`). */
  readonly details?: Record<string, unknown>;

  constructor(message: string, init: CrossSellErrorInit) {
    super(message);
    this.name = 'CrossSellError';
    this.status = init.status;
    this.type = init.type;
    if (init.code !== undefined) this.code = init.code;
    if (init.requestId !== undefined) this.requestId = init.requestId;
    if (init.retryAfter !== undefined) this.retryAfter = init.retryAfter;
    if (init.param !== undefined) this.param = init.param;
    if (init.details !== undefined) this.details = init.details;
  }
}

// ---------------------------------------------------------------------------
// Client
// ---------------------------------------------------------------------------

export interface CrossSellOptions {
  /** `cs_store_…` key from the panel. Server-side only. */
  apiKey: string;
  /** Default `https://api.crossandsell.com/v1`. */
  baseUrl?: string;
  fetch?: typeof fetch;
  /** Per attempt, covers the request and reading the body. Default 15000. */
  timeoutMs?: number;
  /** Default 2. */
  maxRetries?: number;
  /** Allow use in a browser. The key would be visible to shoppers; do not. */
  dangerouslyAllowBrowser?: boolean;
}

export const DEFAULT_BASE_URL = 'https://api.crossandsell.com/v1';
export const VERSION: string = pkg.version;

const MAX_RETRY_AFTER_SECONDS = 30;
const BASE_BACKOFF_MS = 500;
const MAX_BACKOFF_MS = 8000;

type RetryPolicy = 'default' | 'rate_limit_only';

interface RequestOptions {
  query?: Record<string, string | number | boolean | null | undefined>;
  body?: unknown;
  auth?: boolean;
  expect?: 'json' | 'void';
  retry?: RetryPolicy;
}

interface RawResponse {
  status: number;
  headers: Headers;
  text: string;
}

class AttemptFailure {
  constructor(readonly kind: 'timeout' | 'network') {}
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function pathSegment(value: string, name: string): string {
  if (typeof value !== 'string' || value === '' || value === '.' || value === '..') {
    throw new TypeError(`crossandsell: invalid ${name}`);
  }
  // encodeURIComponent keeps dots; '.' and '..' are rejected above, so no segment can walk the path.
  return encodeURIComponent(value);
}

function parseRetryAfter(header: string | null): number | undefined {
  if (header == null) return undefined;
  const trimmed = header.trim();
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  const date = Date.parse(trimmed);
  if (!Number.isNaN(date)) return Math.max(0, Math.ceil((date - Date.now()) / 1000));
  return undefined;
}

function typeForStatus(status: number): string {
  if (status === 401 || status === 403) return 'authentication_error';
  if (status === 429) return 'rate_limit_error';
  if (status >= 400 && status < 500) return 'invalid_request_error';
  return 'api_error';
}

export class CrossSell {
  readonly #apiKey: string;
  readonly #baseUrl: string;
  readonly #fetch: typeof fetch;
  readonly #timeoutMs: number;
  readonly #maxRetries: number;

  readonly store = {
    /** GET /store */
    get: (): Promise<Store> => this.#data<Store>('GET', '/store'),
  };

  readonly products = {
    /** PUT /products */
    upsert: (products: ProductInput[]): Promise<UpsertProductsResult> =>
      this.#data('PUT', '/products', { body: { products } }),
    /** GET /products — one page, with `has_more` and `next_cursor`. */
    list: (params: ListProductsParams = {}): Promise<ProductList> =>
      this.#request<ProductList>('GET', '/products', { query: { cursor: params.cursor, limit: params.limit } }),
    /** DELETE /products/{id} */
    delete: async (id: string): Promise<DeleteProductResult> =>
      this.#data('DELETE', `/products/${pathSegment(id, 'product id')}`),
  };

  readonly selection = {
    /** PUT /products/selection */
    set: (input: SelectionInput): Promise<Selection> => this.#data('PUT', '/products/selection', { body: input }),
  };

  readonly offers = {
    /** GET /offers — keeps `demo`, `reason` and `message`. */
    list: (params: ListOffersParams): Promise<OfferList> =>
      this.#request<OfferList>('GET', '/offers', {
        query: {
          product_id: params.product_id,
          placement: params.placement,
          visitor: params.visitor,
          demo: params.demo === undefined ? undefined : params.demo ? '1' : '0',
        },
      }),
  };

  readonly orders = {
    /** POST /orders — retried only on 429, so an order is never sent twice after an unclear failure. */
    create: (input: OrderInput): Promise<CreateOrderResult> =>
      this.#data('POST', '/orders', { body: input, retry: 'rate_limit_only' }),
    /** POST /orders/{id}/refund — `status` defaults to `refunded`. */
    refund: async (id: string, input: RefundInput = { status: 'refunded' }): Promise<RefundOrderResult> =>
      this.#data('POST', `/orders/${pathSegment(id, 'order id')}/refund`, {
        body: { status: input.status },
      }),
  };

  readonly events = {
    /** GET /events/impression — no key is sent (the endpoint is public). */
    impression: (params: ImpressionParams): Promise<void> =>
      this.#request<void>('GET', '/events/impression', { query: { t: params.t }, auth: false, expect: 'void' }),
  };

  readonly domain = {
    /** POST /domain/verify */
    verify: (): Promise<VerifyDomainResult> => this.#data('POST', '/domain/verify'),
  };

  constructor(options: CrossSellOptions) {
    if (!isRecord(options)) throw new TypeError('crossandsell: options are required');
    const { apiKey } = options;
    if (typeof apiKey !== 'string' || apiKey === '') {
      throw new TypeError('crossandsell: apiKey is required (set CROSSANDSELL_API_KEY)');
    }
    if (!apiKey.startsWith('cs_store_')) {
      throw new TypeError('crossandsell: apiKey must start with "cs_store_" (store key from the panel)');
    }
    if (typeof window !== 'undefined' && !options.dangerouslyAllowBrowser) {
      throw new Error(
        'crossandsell: refusing to run in a browser, the store key would be exposed. ' +
          'Call the API from your server (or pass dangerouslyAllowBrowser: true).',
      );
    }
    const timeoutMs = options.timeoutMs ?? 15000;
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) throw new TypeError('crossandsell: timeoutMs must be > 0');
    const maxRetries = options.maxRetries ?? 2;
    if (!Number.isInteger(maxRetries) || maxRetries < 0) {
      throw new TypeError('crossandsell: maxRetries must be an integer >= 0');
    }
    const f = options.fetch ?? (typeof globalThis.fetch === 'function' ? globalThis.fetch.bind(globalThis) : undefined);
    if (!f) throw new Error('crossandsell: fetch is not available (Node 18.18+ required, or pass options.fetch)');

    this.#apiKey = apiKey;
    this.#baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, '');
    this.#fetch = f;
    this.#timeoutMs = timeoutMs;
    this.#maxRetries = maxRetries;
  }

  // -------------------------------------------------------------------------

  async #data<T>(method: string, path: string, opts: RequestOptions = {}): Promise<T> {
    const body = await this.#request<unknown>(method, path, opts);
    if (!isRecord(body) || body.data === undefined) {
      throw new CrossSellError('Unexpected response from the API', {
        status: 200,
        type: 'api_error',
        code: 'invalid_response',
      });
    }
    return body.data as T;
  }

  async #request<T>(method: string, path: string, opts: RequestOptions = {}): Promise<T> {
    const url = this.#url(path, opts.query);
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'User-Agent': `crossandsell-node/${VERSION}`,
    };
    if (opts.auth !== false) headers.Authorization = `Bearer ${this.#apiKey}`;
    let payload: string | undefined;
    if (opts.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(opts.body);
    }
    const policy = opts.retry ?? 'default';

    for (let attempt = 0; ; attempt++) {
      const canRetry = attempt < this.#maxRetries;
      let res: RawResponse;
      try {
        res = await this.#attempt(url, { method, headers, body: payload });
      } catch (e) {
        const kind = e instanceof AttemptFailure ? e.kind : 'network';
        if (canRetry && policy === 'default') {
          await sleep(this.#backoff(attempt));
          continue;
        }
        throw kind === 'timeout'
          ? new CrossSellError(`Request timed out after ${this.#timeoutMs} ms`, {
              status: 0,
              type: 'timeout_error',
              code: 'timeout',
            })
          : new CrossSellError('Network error: could not reach the Cross&Sell API', {
              status: 0,
              type: 'connection_error',
              code: 'network_error',
            });
      }

      const requestId = res.headers.get('x-request-id')?.replaceAll(this.#apiKey, '[redacted]');

      if (res.status >= 200 && res.status < 300) {
        if (opts.expect === 'void' || res.status === 204) return undefined as T;
        try {
          return JSON.parse(res.text) as T;
        } catch {
          throw new CrossSellError('Invalid JSON in API response', {
            status: res.status,
            type: 'api_error',
            code: 'invalid_json',
            requestId,
          });
        }
      }

      const retryAfter = parseRetryAfter(res.headers.get('retry-after'));
      if (canRetry) {
        if (res.status === 429) {
          const wait =
            retryAfter !== undefined ? Math.min(retryAfter, MAX_RETRY_AFTER_SECONDS) * 1000 : this.#backoff(attempt);
          await sleep(wait);
          continue;
        }
        if (res.status >= 500 && policy === 'default') {
          await sleep(this.#backoff(attempt));
          continue;
        }
      }
      throw this.#httpError(res, requestId, retryAfter);
    }
  }

  async #attempt(url: string, init: { method: string; headers: Record<string, string>; body?: string }): Promise<RawResponse> {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        reject(new AttemptFailure('timeout'));
        controller.abort();
      }, this.#timeoutMs);
    });
    // Request and body read share one deadline.
    const work = (async (): Promise<RawResponse> => {
      const res = await this.#fetch(url, { ...init, signal: controller.signal });
      const text = res.status === 204 ? '' : await res.text();
      return { status: res.status, headers: res.headers, text };
    })();
    try {
      return await Promise.race([work, timeout]);
    } catch (e) {
      // Never carry the underlying fetch/read error text: it can include URLs or headers.
      throw e instanceof AttemptFailure ? e : new AttemptFailure('network');
    } finally {
      clearTimeout(timer);
    }
  }

  #backoff(attempt: number): number {
    return Math.min(BASE_BACKOFF_MS * 2 ** attempt, MAX_BACKOFF_MS);
  }

  #url(path: string, query?: RequestOptions['query']): string {
    let url = this.#baseUrl + path;
    if (query) {
      const sp = new URLSearchParams();
      for (const [k, v] of Object.entries(query)) {
        if (v === undefined || v === null) continue;
        sp.append(k, String(v));
      }
      const qs = sp.toString();
      if (qs) url += `?${qs}`;
    }
    return url;
  }

  #redact<T>(value: T): T {
    const walk = (v: unknown): unknown => {
      if (typeof v === 'string') return v.replaceAll(this.#apiKey, '[redacted]');
      if (Array.isArray(v)) return v.map(walk);
      if (isRecord(v)) {
        return Object.fromEntries(
          Object.entries(v).map(([key, entry]) => [key.replaceAll(this.#apiKey, '[redacted]'), walk(entry)]),
        );
      }
      return v;
    };
    return walk(value) as T;
  }

  #httpError(res: RawResponse, requestId: string | undefined, retryAfter: number | undefined): CrossSellError {
    let parsed: unknown;
    try {
      parsed = JSON.parse(res.text);
    } catch {
      parsed = undefined;
    }
    const err = isRecord(parsed) && isRecord(parsed.error) ? this.#redact(parsed.error) : undefined;
    const str = (v: unknown) => (typeof v === 'string' && v !== '' ? v : undefined);

    const message = str(err?.message) ?? `Cross&Sell API request failed with status ${res.status}`;
    const param = err && (typeof err.param === 'string' || err.param === null) ? err.param : undefined;
    return new CrossSellError(message, {
      status: res.status,
      type: str(err?.type) ?? typeForStatus(res.status),
      code: str(err?.code),
      requestId,
      retryAfter,
      param,
      details: err,
    });
  }
}
