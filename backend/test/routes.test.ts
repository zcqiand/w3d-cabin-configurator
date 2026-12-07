import { describe, expect, it } from 'vitest';
import { buildServer } from '../src/server.js';

const sportLeatherRgb = {
  seatId: 'seat-sport',
  trimId: 'trim-leather',
  ambientLightId: 'ambient-rgb',
};

describe('GET /api/catalog', () => {
  it('returns 200 with catalog document, seats group length 2', async () => {
    const app = await buildServer();
    const res = await app.inject({ method: 'GET', url: '/api/catalog' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.groups.seats).toHaveLength(2);
    expect(body.basePrice).toBe(258000);
    expect(body.currency).toBe('CNY');
    await app.close();
  });
});

describe('POST /api/quote', () => {
  it('valid selection → 200 with ok-branch QuoteResult, total=284000', async () => {
    const app = await buildServer();
    const res = await app.inject({
      method: 'POST',
      url: '/api/quote',
      payload: { selection: sportLeatherRgb },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ ok: true, total: 284000, currency: 'CNY' });
    await app.close();
  });

  it('unknown id → 400 code UNKNOWN_OPTION', async () => {
    const app = await buildServer();
    const res = await app.inject({
      method: 'POST',
      url: '/api/quote',
      payload: { selection: { ...sportLeatherRgb, seatId: 'seat-nope' } },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ error: { code: 'UNKNOWN_OPTION' } });
    await app.close();
  });

  it('sport×fabric → 409 code INCOMPATIBLE', async () => {
    const app = await buildServer();
    const res = await app.inject({
      method: 'POST',
      url: '/api/quote',
      payload: {
        selection: {
          seatId: 'seat-sport',
          trimId: 'trim-fabric',
          ambientLightId: 'ambient-single',
        },
      },
    });
    expect(res.statusCode).toBe(409);
    expect(res.json()).toMatchObject({ error: { code: 'INCOMPATIBLE' } });
    await app.close();
  });

  it('body {} → 400 code BAD_REQUEST', async () => {
    const app = await buildServer();
    const res = await app.inject({ method: 'POST', url: '/api/quote', payload: {} });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ error: { code: 'BAD_REQUEST' } });
    await app.close();
  });

  it('selection 缺字段 → 400 code BAD_REQUEST', async () => {
    const app = await buildServer();
    const res = await app.inject({
      method: 'POST',
      url: '/api/quote',
      payload: { selection: { seatId: 'seat-standard', trimId: 'trim-fabric' } },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ error: { code: 'BAD_REQUEST' } });
    await app.close();
  });

  it('selection 字段非字符串 → 400 code BAD_REQUEST', async () => {
    const app = await buildServer();
    const res = await app.inject({
      method: 'POST',
      url: '/api/quote',
      payload: {
        selection: { ...sportLeatherRgb, ambientLightId: 42 },
      },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ error: { code: 'BAD_REQUEST' } });
    await app.close();
  });
});
