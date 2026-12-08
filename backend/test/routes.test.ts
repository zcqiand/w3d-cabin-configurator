import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildServer } from '../src/server.js';

const sportLeatherRgb = {
  seatId: 'seat-sport',
  trimId: 'trim-leather',
  ambientLightId: 'ambient-rgb',
};

describe('route tests（app 生命周期 beforeEach/afterEach 统一管理）', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    app = await buildServer();
  });

  afterEach(async () => {
    await app.close();
  });

  describe('GET /api/catalog', () => {
    it('returns 200 with catalog document, seats group length 2', async () => {
      const res = await app.inject({ method: 'GET', url: '/api/catalog' });
      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.groups.seats).toHaveLength(2);
      expect(body.basePrice).toBe(258000);
      expect(body.currency).toBe('CNY');
    });
  });

  describe('POST /api/quote', () => {
    it('valid selection → 200 with ok-branch QuoteResult, total=284000', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/quote',
        payload: { selection: sportLeatherRgb },
      });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toMatchObject({ ok: true, total: 284000, currency: 'CNY' });
    });

    it('unknown id → 400 code UNKNOWN_OPTION', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/quote',
        payload: { selection: { ...sportLeatherRgb, seatId: 'seat-nope' } },
      });
      expect(res.statusCode).toBe(400);
      expect(res.json()).toMatchObject({ error: { code: 'UNKNOWN_OPTION' } });
    });

    it('sport×fabric → 409 code INCOMPATIBLE', async () => {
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
    });

    it('body {} → 400 code BAD_REQUEST', async () => {
      const res = await app.inject({ method: 'POST', url: '/api/quote', payload: {} });
      expect(res.statusCode).toBe(400);
      expect(res.json()).toMatchObject({ error: { code: 'BAD_REQUEST' } });
    });

    it('selection 缺字段 → 400 code BAD_REQUEST', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/quote',
        payload: { selection: { seatId: 'seat-standard', trimId: 'trim-fabric' } },
      });
      expect(res.statusCode).toBe(400);
      expect(res.json()).toMatchObject({ error: { code: 'BAD_REQUEST' } });
    });

    it('selection 字段非字符串 → 400 code BAD_REQUEST', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/quote',
        payload: {
          selection: { ...sportLeatherRgb, ambientLightId: 42 },
        },
      });
      expect(res.statusCode).toBe(400);
      expect(res.json()).toMatchObject({ error: { code: 'BAD_REQUEST' } });
    });
  });
});
