import type { CatalogDocument, Option } from './catalog.js';

export interface Selection {
  seatId: string;
  trimId: string;
  ambientLightId: string;
}

export type QuoteLine = { id: string; label: string; price: number };

export type QuoteResult =
  | { ok: true; basePrice: number; total: number; currency: 'CNY'; lines: QuoteLine[] }
  | { ok: false; code: 'UNKNOWN_OPTION' | 'INCOMPATIBLE'; message: string };

function findOption(options: Option[], id: string): Option | undefined {
  return options.find((option) => option.id === id);
}

export function quotePrice(catalog: CatalogDocument, selection: Selection): QuoteResult {
  // 先查 UNKNOWN 再查 INCOMPATIBLE：未知项无法参与相容性判定
  const seat = findOption(catalog.groups.seats, selection.seatId);
  if (!seat) {
    return { ok: false, code: 'UNKNOWN_OPTION', message: `未知座椅选项：${selection.seatId}` };
  }
  const trim = findOption(catalog.groups.trims, selection.trimId);
  if (!trim) {
    return { ok: false, code: 'UNKNOWN_OPTION', message: `未知内饰选项：${selection.trimId}` };
  }
  const ambient = findOption(catalog.groups.ambientLights, selection.ambientLightId);
  if (!ambient) {
    return { ok: false, code: 'UNKNOWN_OPTION', message: `未知氛围灯选项：${selection.ambientLightId}` };
  }

  const picked = new Set([seat.id, trim.id, ambient.id]);
  for (const { a, b, reason } of catalog.incompatibilities) {
    if (picked.has(a) && picked.has(b)) {
      return { ok: false, code: 'INCOMPATIBLE', message: `选配冲突：${reason}` };
    }
  }

  // lines 按 groups 顺序（seats → trims → ambientLights）构建
  const lines: QuoteLine[] = [
    { id: seat.id, label: seat.label, price: seat.price },
    { id: trim.id, label: trim.label, price: trim.price },
    { id: ambient.id, label: ambient.label, price: ambient.price },
  ];
  const total = catalog.basePrice + lines.reduce((sum, line) => sum + line.price, 0);
  return { ok: true, basePrice: catalog.basePrice, total, currency: catalog.currency, lines };
}
