import { describe, expect, it } from 'vitest';
import { buildServer } from '../src/server.js';

describe('GET /api/health', () => {
  it('returns 200 with family liveness contract body', async () => {
    const app = await buildServer();
    const res = await app.inject({ method: 'GET', url: '/api/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ ok: true, mode: 'configurator' });
    await app.close();
  });
});
