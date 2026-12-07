import type { FastifyInstance } from 'fastify';
import type { CatalogDocument } from '../pricing/catalog.js';

// 目录端点：catalog 启动时加载一次，此处只读快照返回，零每请求 I/O
export function registerCatalog(app: FastifyInstance, catalog: CatalogDocument): void {
  app.get('/api/catalog', async () => catalog);
}
