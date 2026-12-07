import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { loadCatalog, type CatalogDocument } from '../src/pricing/catalog.js';
import { quotePrice, type Selection } from '../src/pricing/engine.js';

const catalogPath = path.join(import.meta.dirname, '..', 'data', 'catalog.json');

const baseDoc: CatalogDocument = {
  basePrice: 258000,
  currency: 'CNY',
  groups: {
    seats: [
      { id: 'seat-standard', label: '标准座椅', price: 0 },
      { id: 'seat-sport', label: '运动座椅', price: 12000 },
    ],
    trims: [
      { id: 'trim-fabric', label: '织物内饰', price: 0 },
      { id: 'trim-leather', label: '真皮内饰', price: 8000 },
    ],
    ambientLights: [
      { id: 'ambient-single', label: '单色氛围灯', price: 0, colors: ['#ffb457'] },
      {
        id: 'ambient-rgb',
        label: 'RGB 流彩氛围灯',
        price: 6000,
        colors: ['#ff4757', '#2ed573', '#1e90ff'],
      },
    ],
  },
  incompatibilities: [
    { a: 'seat-sport', b: 'trim-fabric', reason: '运动座椅仅适配真皮或 Alcantara 内饰' },
  ],
};

const allStandard: Selection = {
  seatId: 'seat-standard',
  trimId: 'trim-fabric',
  ambientLightId: 'ambient-single',
};

const tmpDirs: string[] = [];

function writeTempCatalog(doc: unknown): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'catalog-test-'));
  tmpDirs.push(dir);
  const file = path.join(dir, 'catalog.json');
  writeFileSync(file, JSON.stringify(doc), 'utf8');
  return file;
}

afterAll(() => {
  for (const dir of tmpDirs) rmSync(dir, { recursive: true, force: true });
});

describe('quotePrice', () => {
  it('全标准选配 → total=basePrice=258000，lines 3 条且全 0 价', () => {
    const quote = quotePrice(baseDoc, allStandard);
    expect(quote).toEqual({
      ok: true,
      basePrice: 258000,
      total: 258000,
      currency: 'CNY',
      lines: [
        { id: 'seat-standard', label: '标准座椅', price: 0 },
        { id: 'trim-fabric', label: '织物内饰', price: 0 },
        { id: 'ambient-single', label: '单色氛围灯', price: 0, },
      ],
    });
  });

  it('sport+leather+rgb → total=284000，lines 价格与 catalog 一致', () => {
    const quote = quotePrice(baseDoc, {
      seatId: 'seat-sport',
      trimId: 'trim-leather',
      ambientLightId: 'ambient-rgb',
    });
    expect(quote.ok).toBe(true);
    if (!quote.ok) return;
    expect(quote.total).toBe(284000);
    expect(quote.basePrice).toBe(258000);
    expect(quote.lines.map((line) => line.price)).toEqual([12000, 8000, 6000]);
    expect(quote.lines.map((line) => line.id)).toEqual([
      'seat-sport',
      'trim-leather',
      'ambient-rgb',
    ]);
  });

  it('未知 seatId → UNKNOWN_OPTION', () => {
    const quote = quotePrice(baseDoc, { ...allStandard, seatId: 'seat-gold' });
    expect(quote).toMatchObject({ ok: false, code: 'UNKNOWN_OPTION' });
  });

  it('sport×fabric → INCOMPATIBLE，message 含 reason', () => {
    const quote = quotePrice(baseDoc, { ...allStandard, seatId: 'seat-sport' });
    expect(quote).toMatchObject({ ok: false, code: 'INCOMPATIBLE' });
    if (quote.ok) return;
    expect(quote.message).toContain('运动座椅仅适配真皮或 Alcantara 内饰');
  });
});

describe('loadCatalog', () => {
  it('加载真实 catalog.json 并可用于报价', () => {
    const catalog = loadCatalog(catalogPath);
    expect(catalog.basePrice).toBe(258000);
    expect(quotePrice(catalog, { ...allStandard, seatId: 'seat-sport', trimId: 'trim-leather', ambientLightId: 'ambient-rgb' }))
      .toMatchObject({ ok: true, total: 284000 });
  });

  it('basePrice < 0 → throw', () => {
    const file = writeTempCatalog({ ...baseDoc, basePrice: -1 });
    expect(() => loadCatalog(file)).toThrow();
  });

  it('缺组（无 trims）→ throw', () => {
    const { trims: _trims, ...groups } = baseDoc.groups;
    const file = writeTempCatalog({ ...baseDoc, groups });
    expect(() => loadCatalog(file)).toThrow();
  });

  it('空 group（seats 为空数组）→ throw', () => {
    const file = writeTempCatalog({
      ...baseDoc,
      groups: { ...baseDoc.groups, seats: [] },
    });
    expect(() => loadCatalog(file)).toThrow();
  });
});
