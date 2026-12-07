import type { FastifyInstance } from 'fastify';

// 家族探活契约：GET /api/health → 200 {"ok":true,"mode":"configurator"}
export function registerHealth(app: FastifyInstance): void {
  app.get('/api/health', async () => ({ ok: true, mode: 'configurator' }));
}
