import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fetchCatalog, postQuote, QuoteError } from './quoteClient';
import type { Selection } from './store';
import type { CatalogDocument } from '../scene/assetSpec';
import { DEFAULT_CATALOG_DOCUMENT } from '../scene/assetSpec';

const selection: Selection = {
  seatId: 'seat-standard',
  trimId: 'trim-fabric',
  ambientLightId: 'ambient-single',
};

describe('fetchCatalog', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => DEFAULT_CATALOG_DOCUMENT,
      })),
    );
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('GET /api/catalog（相对路径）并返回 CatalogDocument', async () => {
    const doc: CatalogDocument = await fetchCatalog();
    expect(doc).toEqual(DEFAULT_CATALOG_DOCUMENT);
    const mock = vi.mocked(globalThis.fetch);
    expect(mock).toHaveBeenCalledOnce();
    expect(mock.mock.calls[0]![0]).toBe('/api/catalog');
  });

  it('fetchCatalog fetch reject（断链）→ QuoteError.code = NETWORK', async () => {
    vi.unstubAllGlobals();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );

    const err = await fetchCatalog().then(
      () => {
        throw new Error('应抛 QuoteError 而非 resolve');
      },
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(QuoteError);
    expect((err as QuoteError).code).toBe('NETWORK');
  });
});

describe('postQuote', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('POST /api/quote body {selection}，2xx 返回 Quote', async () => {
    const quotePayload = {
      ok: true as const,
      basePrice: 258000,
      total: 258000,
      currency: 'CNY',
      lines: [],
    };
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => ({
      ok: true,
      status: 200,
      json: async () => quotePayload,
    }));
    vi.stubGlobal('fetch', fetchMock);

    const quote = await postQuote(selection);
    expect(quote).toEqual(quotePayload);
    expect(fetchMock).toHaveBeenCalledWith('/api/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ selection }),
    });
  });

  it('400 响应映射 QuoteError.code = UNKNOWN_OPTION', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: false,
        status: 400,
        json: async () => ({
          error: { code: 'UNKNOWN_OPTION', message: '未知座椅选项：seat-x' },
        }),
      })),
    );

    const err = await postQuote(selection).then(
      () => {
        throw new Error('应抛 QuoteError 而非 resolve');
      },
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(QuoteError);
    expect((err as QuoteError).code).toBe('UNKNOWN_OPTION');
    expect((err as QuoteError).message).toBe('未知座椅选项：seat-x');
  });

  it('fetch reject（断链）→ QuoteError.code = NETWORK', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );

    const err = await postQuote(selection).then(
      () => {
        throw new Error('应抛 QuoteError 而非 resolve');
      },
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(QuoteError);
    expect((err as QuoteError).code).toBe('NETWORK');
  });
});
