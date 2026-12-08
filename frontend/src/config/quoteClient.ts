import type { CatalogDocument } from '../scene/assetSpec';
import type { Selection } from './store';

export interface QuoteLine {
  id: string;
  label: string;
  price: number;
}

/** 后端 QuoteResult 联合的前端本地镜像（backend/pricing/engine.ts 同形）。 */
export type QuoteResult =
  | { ok: true; basePrice: number; total: number; currency: 'CNY'; lines: QuoteLine[] }
  | { ok: false; code: 'UNKNOWN_OPTION' | 'INCOMPATIBLE'; message: string };

export type Quote = Extract<QuoteResult, { ok: true }>;

/** 非 2xx（取 error.code）或断链（code='NETWORK'）统一抛出。 */
export class QuoteError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'QuoteError';
    this.code = code;
  }
}

// fetch reject = 网络层断链（DNS/离线/拒连），非 HTTP 错误——两个入口同款归 NETWORK
async function request(url: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch {
    throw new QuoteError('NETWORK', '网络请求失败，请检查连接后重试');
  }
}

/** GET /api/catalog——相对路径同源请求，dev 由 vite proxy 转发到本地 Fastify。 */
export async function fetchCatalog(): Promise<CatalogDocument> {
  const response = await request('/api/catalog');
  if (!response.ok) {
    throw await quoteErrorFrom(response);
  }
  return (await response.json()) as CatalogDocument;
}

// init 可选项（Task 7 增补）：仅用于传入 AbortSignal 取消在途请求，契约形状不变
export async function postQuote(selection: Selection, init?: RequestInit): Promise<Quote> {
  const response = await request('/api/quote', {
    ...init,
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ selection }),
  });
  if (!response.ok) {
    throw await quoteErrorFrom(response);
  }
  return (await response.json()) as Quote;
}

async function quoteErrorFrom(response: Response): Promise<QuoteError> {
  let code = `HTTP_${response.status}`;
  let message = `请求失败（HTTP ${response.status}）`;
  try {
    const payload = (await response.json()) as {
      error?: { code?: unknown; message?: unknown };
    };
    if (typeof payload.error?.code === 'string') code = payload.error.code;
    if (typeof payload.error?.message === 'string') message = payload.error.message;
  } catch {
    // 响应体非 JSON：保留 HTTP 状态码兜底形状
  }
  return new QuoteError(code, message);
}
