import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CrossSell, CrossSellError, VERSION } from '../src/index.js';

const KEY = 'cs_store_test_xxx';
const BASE = 'https://api.crossandsell.com/v1';

type Reply = { status?: number; body?: unknown; headers?: Record<string, string>; raw?: string };

function json(r: Reply = {}): Response {
  const status = r.status ?? 200;
  const text = r.raw ?? (r.body === undefined ? null : JSON.stringify(r.body));
  return new Response(status === 204 ? null : text, {
    status,
    headers: { 'content-type': 'application/json', ...r.headers },
  });
}

/** Fake fetch answering each call with the next reply (the last one repeats). */
function fakeFetch(...replies: Array<Reply | (() => Response | Promise<Response>)>) {
  let i = 0;
  return vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => {
    const r = replies[Math.min(i++, replies.length - 1)];
    return typeof r === 'function' ? r() : json(r);
  });
}

function client(f: ReturnType<typeof fakeFetch>, extra: Partial<ConstructorParameters<typeof CrossSell>[0]> = {}) {
  return new CrossSell({ apiKey: KEY, fetch: f as unknown as typeof fetch, ...extra });
}

function call(f: ReturnType<typeof fakeFetch>, n = 0) {
  const [url, init] = f.mock.calls[n]!;
  const headers = (init?.headers ?? {}) as Record<string, string>;
  return {
    url: String(url),
    method: init?.method,
    headers,
    body: init?.body === undefined ? undefined : JSON.parse(String(init.body)),
  };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('constructor', () => {
  it('requires a key', () => {
    expect(() => new CrossSell({ apiKey: '' })).toThrow(/apiKey is required/);
  });

  it('rejects a key without cs_store_ and never echoes it', () => {
    const bad = 'sk_secret_value_123';
    try {
      new CrossSell({ apiKey: bad });
      expect.unreachable();
    } catch (e) {
      expect((e as Error).message).toMatch(/cs_store_/);
      expect((e as Error).message).not.toContain(bad);
    }
  });

  it('refuses to run in a browser unless allowed', () => {
    vi.stubGlobal('window', {});
    expect(() => new CrossSell({ apiKey: KEY, fetch: vi.fn() })).toThrow(/browser/);
    expect(() => new CrossSell({ apiKey: KEY, fetch: vi.fn(), dangerouslyAllowBrowser: true })).not.toThrow();
  });

  it('does not expose the key as an enumerable property', () => {
    const cs = client(fakeFetch({}));
    expect(JSON.stringify(cs)).not.toContain(KEY);
    expect(Object.values(cs).some((v) => v === KEY)).toBe(false);
  });
});

describe('endpoints', () => {
  it('store.get: GET /store with auth + user agent, unwraps data', async () => {
    const store = { mode: 'test', storeName: 'Demo', domainVerified: false };
    const f = fakeFetch({ body: { data: store } });
    await expect(client(f).store.get()).resolves.toEqual(store);
    const c = call(f);
    expect(c.method).toBe('GET');
    expect(c.url).toBe(`${BASE}/store`);
    expect(c.headers.Authorization).toBe(`Bearer ${KEY}`);
    expect(c.headers['User-Agent']).toBe(`crossandsell-node/${VERSION}`);
    expect(VERSION).toMatch(/^\d+\.\d+\.\d+/);
    expect(c.body).toBeUndefined();
  });

  it('uses a custom baseUrl without double slashes', async () => {
    const f = fakeFetch({ body: { data: {} } });
    await client(f, { baseUrl: 'http://localhost:3000/api/v1/' }).store.get();
    expect(call(f).url).toBe('http://localhost:3000/api/v1/store');
  });

  it('products.upsert: PUT /products with { products }', async () => {
    const f = fakeFetch({ body: { data: { upserted: 1, catalogCount: 10 } } });
    const products = [{ id: 'p1', title: 'Mug', url: 'https://shop.example/mug' }];
    await expect(client(f).products.upsert(products)).resolves.toEqual({ upserted: 1, catalogCount: 10 });
    const c = call(f);
    expect(c.method).toBe('PUT');
    expect(c.url).toBe(`${BASE}/products`);
    expect(c.headers['Content-Type']).toBe('application/json');
    expect(c.body).toEqual({ products });
  });

  it('products.list: query params and list meta are kept', async () => {
    const page = { object: 'list', data: [{ id: 'p1' }], has_more: true, next_cursor: 'c2' };
    const f = fakeFetch({ body: page });
    await expect(client(f).products.list({ cursor: 'c1', limit: 50 })).resolves.toEqual(page);
    expect(call(f).url).toBe(`${BASE}/products?cursor=c1&limit=50`);
  });

  it('products.list: no params, no query string', async () => {
    const f = fakeFetch({ body: { object: 'list', data: [], has_more: false, next_cursor: null } });
    await client(f).products.list();
    expect(call(f).url).toBe(`${BASE}/products`);
  });

  it('products.delete: encodes the id as one path segment', async () => {
    const f = fakeFetch({ body: { data: { deleted: true } } });
    await expect(client(f).products.delete('a/b c?x#y')).resolves.toEqual({ deleted: true });
    expect(call(f).method).toBe('DELETE');
    expect(call(f).url).toBe(`${BASE}/products/a%2Fb%20c%3Fx%23y`);
  });

  it.each(['', '.', '..'])('products.delete rejects unsafe id %j without a request', async (id) => {
    const f = fakeFetch({ body: { data: {} } });
    await expect(client(f).products.delete(id)).rejects.toThrow(TypeError);
    expect(f).not.toHaveBeenCalled();
  });

  it('selection.set: PUT /products/selection', async () => {
    const sel = { selected: 2, offers: 1, limits: { products: 10, offers: 5 } };
    const f = fakeFetch({ body: { data: sel } });
    const input = { selected_ids: ['p1', 'p2'], offer_ids: ['p1'] };
    await expect(client(f).selection.set(input)).resolves.toEqual(sel);
    expect(call(f).method).toBe('PUT');
    expect(call(f).url).toBe(`${BASE}/products/selection`);
    expect(call(f).body).toEqual(input);
  });

  it('offers.list: OpenAPI query names, demo as 1, meta kept', async () => {
    const res = { object: 'list', data: [], demo: true, reason: 'test_no_partner', message: 'yok' };
    const f = fakeFetch({ body: res });
    await expect(
      client(f).offers.list({ product_id: 'p 1', visitor: 'v1', placement: 'cart_page', demo: true }),
    ).resolves.toEqual(res);
    const u = new URL(call(f).url);
    expect(u.pathname).toBe('/v1/offers');
    expect(Object.fromEntries(u.searchParams)).toEqual({
      product_id: 'p 1',
      placement: 'cart_page',
      visitor: 'v1',
      demo: '1',
    });
  });

  it('offers.list: omits unset placement/demo, demo false is 0', async () => {
    const f = fakeFetch({ body: { object: 'list', data: [] } });
    await client(f).offers.list({ product_id: 'p1', visitor: 'v1' });
    await client(f).offers.list({ product_id: 'p1', visitor: 'v1', demo: false });
    expect(call(f, 0).url).toBe(`${BASE}/offers?product_id=p1&visitor=v1`);
    expect(call(f, 1).url).toBe(`${BASE}/offers?product_id=p1&visitor=v1&demo=0`);
  });

  it('orders.create: POST /orders', async () => {
    const f = fakeFetch({ body: { data: { attributed: 0, reason: 'no_click_id', message: 'x' } } });
    const order = { id: 'o1', createdAt: '2026-12-20T10:00:00Z', lines: [{ productId: 'p1', quantity: 1, unitPrice: 10 }] };
    await expect(client(f).orders.create(order)).resolves.toEqual({ attributed: 0, reason: 'no_click_id', message: 'x' });
    expect(call(f).method).toBe('POST');
    expect(call(f).url).toBe(`${BASE}/orders`);
    expect(call(f).body).toEqual(order);
  });

  it('orders.refund: defaults to refunded, accepts cancelled, encodes id', async () => {
    const f = fakeFetch({ body: { data: { updated: 1 } } });
    await expect(client(f).orders.refund('o/1')).resolves.toEqual({ updated: 1 });
    await client(f).orders.refund('o1', { status: 'cancelled' });
    expect(call(f, 0).method).toBe('POST');
    expect(call(f, 0).url).toBe(`${BASE}/orders/o%2F1/refund`);
    expect(call(f, 0).body).toEqual({ status: 'refunded' });
    expect(call(f, 1).body).toEqual({ status: 'cancelled' });
  });

  it('events.impression: 204 → void, no Authorization header', async () => {
    const f = fakeFetch({ status: 204 });
    await expect(client(f).events.impression({ t: 'tok en' })).resolves.toBeUndefined();
    const c = call(f);
    expect(c.method).toBe('GET');
    expect(c.url).toBe(`${BASE}/events/impression?t=tok+en`);
    expect(c.headers.Authorization).toBeUndefined();
    expect(JSON.stringify(c.headers)).not.toContain(KEY);
  });

  it('domain.verify: POST /domain/verify', async () => {
    const data = { domainVerified: true, domainVerifiedAt: '2026-12-20T10:00:00Z' };
    const f = fakeFetch({ body: { data } });
    await expect(client(f).domain.verify()).resolves.toEqual(data);
    expect(call(f).method).toBe('POST');
    expect(call(f).url).toBe(`${BASE}/domain/verify`);
    expect(call(f).body).toBeUndefined();
  });
});

describe('errors', () => {
  it('maps the API error body, X-Request-Id and extra fields', async () => {
    const f = fakeFetch({
      status: 422,
      headers: { 'X-Request-Id': 'req_123' },
      body: {
        error: {
          message: 'Plan sınırı',
          type: 'invalid_request_error',
          code: 'too_many_products',
          param: 'selected_ids',
          limit: 10,
          current: 8,
          requested: 12,
        },
      },
    });
    const err = await client(f).selection.set({ selected_ids: ['p1'] }).catch((e) => e);
    expect(err).toBeInstanceOf(CrossSellError);
    expect(err).toBeInstanceOf(Error);
    expect(err).toMatchObject({
      name: 'CrossSellError',
      message: 'Plan sınırı',
      status: 422,
      type: 'invalid_request_error',
      code: 'too_many_products',
      param: 'selected_ids',
      requestId: 'req_123',
    });
    expect(err.details).toMatchObject({ limit: 10, current: 8, requested: 12 });
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('redacts a key echoed anywhere in the error body', async () => {
    const f = fakeFetch({
      status: 401,
      body: {
        error: {
          message: `Key ${KEY} is revoked`,
          type: 'authentication_error',
          code: 'revoked_key',
          param: KEY,
          issues: [{ path: KEY, message: `bad ${KEY}` }],
        },
      },
    });
    const err = await client(f).store.get().catch((e) => e);
    expect(err.code).toBe('revoked_key');
    expect(err.message).toBe('Key [redacted] is revoked');
    for (const s of [err.message, String(err.stack), JSON.stringify(err), JSON.stringify(err.details), String(err.param)]) {
      expect(s).not.toContain(KEY);
    }
  });

  it('non-JSON error body falls back to a generic message by status', async () => {
    const f = fakeFetch({ status: 404, raw: '<html>nope</html>' });
    const err = await client(f).products.delete('p1').catch((e) => e);
    expect(err).toMatchObject({ status: 404, type: 'invalid_request_error' });
    expect(err.code).toBeUndefined();
    expect(err.message).toMatch(/404/);
    expect(err.message).not.toContain('html');
  });

  it('ignores invalid error fields (non-string type/code)', async () => {
    const f = fakeFetch({ status: 401, body: { error: { message: 5, type: { x: 1 }, code: [] } } });
    const err = await client(f).store.get().catch((e) => e);
    expect(err).toMatchObject({ status: 401, type: 'authentication_error' });
    expect(err.code).toBeUndefined();
    expect(err.message).toMatch(/401/);
  });

  it('broken JSON in a 2xx response → invalid_json, no parser text', async () => {
    const f = fakeFetch({ status: 200, raw: '{not json', headers: { 'X-Request-Id': 'req_9' } });
    const err = await client(f).store.get().catch((e) => e);
    expect(err).toBeInstanceOf(CrossSellError);
    expect(err).toMatchObject({ status: 200, type: 'api_error', code: 'invalid_json', requestId: 'req_9' });
    expect(err.message).toBe('Invalid JSON in API response');
    expect(err.cause).toBeUndefined();
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('redacts a key echoed in the request ID', async () => {
    const f = fakeFetch({ status: 401, headers: { 'X-Request-Id': `req_${KEY}` } });
    const error = await client(f).store.get().catch((error) => error);
    expect(error).toMatchObject({ requestId: 'req_[redacted]' });
    expect(JSON.stringify(error)).not.toContain(KEY);
  });

  it('missing data envelope → invalid_response', async () => {
    const f = fakeFetch({ body: { nope: true } });
    await expect(client(f).store.get()).rejects.toMatchObject({ code: 'invalid_response' });
  });

  it('network error → connection_error without the underlying text', async () => {
    const f = fakeFetch(() => {
      throw new TypeError(`fetch failed: secret ${KEY} https://internal`);
    });
    const err = await client(f, { maxRetries: 0 }).store.get().catch((e) => e);
    expect(err).toBeInstanceOf(CrossSellError);
    expect(err).toMatchObject({ status: 0, type: 'connection_error', code: 'network_error' });
    expect(err.message).not.toContain('fetch failed');
    expect(err.message).not.toContain(KEY);
    expect(err.cause).toBeUndefined();
  });

  it('body read failure counts as a network error', async () => {
    const f = fakeFetch(() => {
      const res = new Response('x', { status: 200 });
      res.text = () => Promise.reject(new Error('socket hang up'));
      return res;
    });
    const err = await client(f, { maxRetries: 0 }).store.get().catch((e) => e);
    expect(err).toMatchObject({ type: 'connection_error' });
    expect(err.message).not.toContain('socket');
  });
});

describe('timeout', () => {
  beforeEach(() => vi.useFakeTimers());

  it('aborts a hanging fetch', async () => {
    let signal: AbortSignal | undefined;
    const f = vi.fn((_u: unknown, init?: RequestInit) => {
      signal = init?.signal ?? undefined;
      return new Promise<Response>(() => {});
    });
    const p = client(f as never, { timeoutMs: 1000, maxRetries: 0 }).store.get();
    const check = expect(p).rejects.toMatchObject({ status: 0, type: 'timeout_error', code: 'timeout' });
    await vi.advanceTimersByTimeAsync(1000);
    await check;
    expect(signal?.aborted).toBe(true);
  });

  it('covers reading the body in the same deadline', async () => {
    const f = fakeFetch(() => {
      const res = new Response('{}', { status: 200 });
      res.text = () => new Promise<string>(() => {});
      return res;
    });
    const p = client(f, { timeoutMs: 1000, maxRetries: 0 }).store.get();
    const check = expect(p).rejects.toMatchObject({ type: 'timeout_error' });
    await vi.advanceTimersByTimeAsync(1000);
    await check;
  });

  it('a timed-out GET is retried', async () => {
    let n = 0;
    const f = vi.fn(async () => {
      if (n++ === 0) return new Promise<Response>(() => {});
      return json({ body: { data: { mode: 'test' } } });
    });
    const p = client(f as never, { timeoutMs: 1000 }).store.get();
    await vi.advanceTimersByTimeAsync(1000 + 500);
    await expect(p).resolves.toEqual({ mode: 'test' });
    expect(f).toHaveBeenCalledTimes(2);
  });
});

describe('retries', () => {
  beforeEach(() => vi.useFakeTimers());

  it('429 waits Retry-After seconds, then succeeds', async () => {
    const f = fakeFetch({ status: 429, headers: { 'Retry-After': '2' }, body: { error: {} } }, { body: { data: { mode: 'live' } } });
    const p = client(f).store.get();
    await vi.advanceTimersByTimeAsync(1999);
    expect(f).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await expect(p).resolves.toEqual({ mode: 'live' });
    expect(f).toHaveBeenCalledTimes(2);
  });

  it('Retry-After is capped at 30 seconds', async () => {
    const f = fakeFetch({ status: 429, headers: { 'Retry-After': '3600' } }, { body: { data: {} } });
    const p = client(f).store.get();
    await vi.advanceTimersByTimeAsync(29_999);
    expect(f).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await expect(p).resolves.toEqual({});
  });

  it('429 without Retry-After uses exponential backoff (0.5 s, 1 s)', async () => {
    const f = fakeFetch({ status: 429 }, { status: 429 }, { body: { data: {} } });
    const p = client(f).store.get();
    await vi.advanceTimersByTimeAsync(499);
    expect(f).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(f).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(999);
    expect(f).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1);
    await expect(p).resolves.toEqual({});
    expect(f).toHaveBeenCalledTimes(3);
  });

  it('429 after retries are used up → rate_limit_error with retryAfter', async () => {
    const f = fakeFetch({
      status: 429,
      headers: { 'Retry-After': '1', 'X-Request-Id': 'req_r' },
      body: { error: { message: 'Yavaş', type: 'rate_limit_error', code: 'rate_limited', param: null } },
    });
    const p = client(f, { maxRetries: 1 }).store.get();
    const check = expect(p).rejects.toMatchObject({
      status: 429,
      type: 'rate_limit_error',
      code: 'rate_limited',
      retryAfter: 1,
      requestId: 'req_r',
      param: null,
    });
    await vi.runAllTimersAsync();
    await check;
    expect(f).toHaveBeenCalledTimes(2);
  });

  it('5xx is retried maxRetries times, then thrown', async () => {
    const f = fakeFetch({ status: 503, body: { error: { message: 'down', type: 'api_error', code: 'server_error', param: null } } });
    const p = client(f).products.list();
    const check = expect(p).rejects.toMatchObject({ status: 503, code: 'server_error' });
    await vi.runAllTimersAsync();
    await check;
    expect(f).toHaveBeenCalledTimes(3);
  });

  it('5xx then success', async () => {
    const f = fakeFetch({ status: 500 }, { body: { data: { upserted: 1 } } });
    const p = client(f).products.upsert([{ id: 'p1', title: 't', url: 'https://s.example/p' }]);
    await vi.runAllTimersAsync();
    await expect(p).resolves.toEqual({ upserted: 1 });
    expect(f).toHaveBeenCalledTimes(2);
  });

  it('network errors are retried', async () => {
    let n = 0;
    const f = vi.fn(async () => {
      if (n++ < 2) throw new TypeError('fetch failed');
      return json({ body: { data: { ok: 1 } } });
    });
    const p = client(f as never).domain.verify();
    await vi.runAllTimersAsync();
    await expect(p).resolves.toEqual({ ok: 1 });
    expect(f).toHaveBeenCalledTimes(3);
  });

  it('4xx (not 429) is never retried', async () => {
    const f = fakeFetch({ status: 400, body: { error: { message: 'x', type: 'invalid_request_error', code: 'validation_error', param: null } } });
    const p = client(f).products.list();
    const check = expect(p).rejects.toMatchObject({ status: 400 });
    await vi.runAllTimersAsync();
    await check;
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('maxRetries: 0 disables retries', async () => {
    const f = fakeFetch({ status: 503 });
    await expect(client(f, { maxRetries: 0 }).store.get()).rejects.toMatchObject({ status: 503, type: 'api_error' });
    expect(f).toHaveBeenCalledTimes(1);
  });
});

describe('POST /orders retries only on 429', () => {
  beforeEach(() => vi.useFakeTimers());
  const order = { id: 'o1', createdAt: '2026-12-20T10:00:00Z', lines: [{ productId: 'p1', quantity: 1, unitPrice: 5 }] };

  it('5xx is not retried', async () => {
    const f = fakeFetch({ status: 500 }, { body: { data: { attributed: 1 } } });
    const p = client(f).orders.create(order);
    const check = expect(p).rejects.toMatchObject({ status: 500 });
    await vi.runAllTimersAsync();
    await check;
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('network error is not retried', async () => {
    const f = vi.fn(async () => {
      throw new TypeError('fetch failed');
    });
    const p = client(f as never).orders.create(order);
    const check = expect(p).rejects.toMatchObject({ type: 'connection_error' });
    await vi.runAllTimersAsync();
    await check;
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('timeout is not retried', async () => {
    const f = vi.fn(() => new Promise<Response>(() => {}));
    const p = client(f as never, { timeoutMs: 1000 }).orders.create(order);
    const check = expect(p).rejects.toMatchObject({ type: 'timeout_error' });
    await vi.runAllTimersAsync();
    await check;
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('429 is retried', async () => {
    const f = fakeFetch({ status: 429, headers: { 'Retry-After': '1' } }, { body: { data: { attributed: 1 } } });
    const p = client(f).orders.create(order);
    await vi.runAllTimersAsync();
    await expect(p).resolves.toEqual({ attributed: 1 });
    expect(f).toHaveBeenCalledTimes(2);
  });

  it('refund (another POST) is still retried on 5xx', async () => {
    const f = fakeFetch({ status: 502 }, { body: { data: { updated: 1 } } });
    const p = client(f).orders.refund('o1');
    await vi.runAllTimersAsync();
    await expect(p).resolves.toEqual({ updated: 1 });
    expect(f).toHaveBeenCalledTimes(2);
  });
});
