import type { FastifyInstance } from 'fastify';
import type { CatalogDocument } from '../pricing/catalog.js';
import { quotePrice, type Selection } from '../pricing/engine.js';

// 报价失败码→HTTP 状态映射只发生在这层（UNKNOWN_OPTION→400 / INCOMPATIBLE→409）。
// switch 逐码显式列出；default 兜底 400 保证未来新增错误码不静默 5xx，扩展时只加 case。
function statusForQuoteError(code: 'UNKNOWN_OPTION' | 'INCOMPATIBLE'): number {
  switch (code) {
    case 'INCOMPATIBLE':
      return 409;
    case 'UNKNOWN_OPTION':
      return 400;
    default:
      return 400;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseSelection(body: unknown): Selection | undefined {
  if (!isRecord(body)) return undefined;
  const { selection } = body;
  if (!isRecord(selection)) return undefined;
  const { seatId, trimId, ambientLightId } = selection;
  if (
    typeof seatId !== 'string' ||
    typeof trimId !== 'string' ||
    typeof ambientLightId !== 'string'
  ) {
    return undefined;
  }
  return { seatId, trimId, ambientLightId };
}

// 报价端点：QuoteResult→HTTP 状态映射只发生在这层（UNKNOWN_OPTION→400 / INCOMPATIBLE→409）
export function registerQuote(app: FastifyInstance, catalog: CatalogDocument): void {
  app.post('/api/quote', async (request, reply) => {
    const selection = parseSelection(request.body);
    if (!selection) {
      return reply.status(400).send({
        error: { code: 'BAD_REQUEST', message: 'body 须为 {selection:{seatId,trimId,ambientLightId}}，三项 id 均为字符串' },
      });
    }

    const quote = quotePrice(catalog, selection);
    if (!quote.ok) {
      return reply
        .status(statusForQuoteError(quote.code))
        .send({ error: { code: quote.code, message: quote.message } });
    }
    return reply.status(200).send(quote);
  });
}
