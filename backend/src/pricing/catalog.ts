import { readFileSync } from 'node:fs';

export interface Option {
  id: string;
  label: string;
  price: number;
}

export interface AmbientOption extends Option {
  colors: string[];
}

export interface Incompatibility {
  a: string;
  b: string;
  reason: string;
}

export interface CatalogDocument {
  basePrice: number;
  currency: 'CNY';
  groups: {
    seats: Option[];
    trims: Option[];
    ambientLights: AmbientOption[];
  };
  incompatibilities: Incompatibility[];
}

const COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function assertPositiveInteger(value: unknown, what: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new Error(`catalog 校验失败：${what} 必须为正整数，实际 ${JSON.stringify(value)}`);
  }
  return value;
}

function assertOption(value: unknown, what: string): Option {
  if (!isPlainObject(value)) throw new Error(`catalog 校验失败：${what} 不是对象`);
  const { id, label, price } = value;
  if (typeof id !== 'string' || id === '') throw new Error(`catalog 校验失败：${what}.id 必须为非空字符串`);
  if (typeof label !== 'string') throw new Error(`catalog 校验失败：${what}(${id}).label 必须为字符串`);
  if (typeof price !== 'number' || !Number.isInteger(price) || price < 0) {
    throw new Error(`catalog 校验失败：${what}(${id}).price 必须为 >=0 的整数`);
  }
  return { id, label, price };
}

function assertAmbientOption(value: unknown, what: string): AmbientOption {
  const option = assertOption(value, what);
  const raw = value as Record<string, unknown>;
  const { colors } = raw;
  if (!Array.isArray(colors)) throw new Error(`catalog 校验失败：${what}(${option.id}).colors 必须为数组`);
  for (const color of colors) {
    if (typeof color !== 'string' || !COLOR_PATTERN.test(color)) {
      throw new Error(`catalog 校验失败：${what}(${option.id}).colors 含非法色值 ${JSON.stringify(color)}，须为 #rrggbb`);
    }
  }
  return { ...option, colors: [...colors] };
}

function assertGroup(value: unknown, what: string, item: (v: unknown, w: string) => unknown): unknown[] {
  if (!Array.isArray(value) || value.length < 1) {
    throw new Error(`catalog 校验失败：groups.${what} 必须为非空数组`);
  }
  return value.map((entry) => item(entry, `groups.${what}[]`));
}

export function validateCatalog(value: unknown): CatalogDocument {
  if (!isPlainObject(value)) throw new Error('catalog 校验失败：顶层不是 JSON 对象');
  const { basePrice, currency, groups, incompatibilities } = value;

  const validatedBasePrice = assertPositiveInteger(basePrice, 'basePrice');
  if (currency !== 'CNY') throw new Error(`catalog 校验失败：currency 必须为 "CNY"，实际 ${JSON.stringify(currency)}`);
  if (!isPlainObject(groups)) throw new Error('catalog 校验失败：groups 不是对象');

  const seats = assertGroup(groups.seats, 'seats', assertOption) as Option[];
  const trims = assertGroup(groups.trims, 'trims', assertOption) as Option[];
  const ambientLights = assertGroup(groups.ambientLights, 'ambientLights', assertAmbientOption) as AmbientOption[];

  if (!Array.isArray(incompatibilities)) {
    throw new Error('catalog 校验失败：incompatibilities 必须为数组');
  }
  const knownIds = new Set([...seats, ...trims, ...ambientLights].map((option) => option.id));
  incompatibilities.forEach((entry, index) => {
    if (!isPlainObject(entry)) throw new Error(`catalog 校验失败：incompatibilities[${index}] 不是对象`);
    const { a, b, reason } = entry;
    if (typeof a !== 'string' || !knownIds.has(a)) {
      throw new Error(`catalog 校验失败：incompatibilities[${index}].a 引用未知 id ${JSON.stringify(a)}`);
    }
    if (typeof b !== 'string' || !knownIds.has(b)) {
      throw new Error(`catalog 校验失败：incompatibilities[${index}].b 引用未知 id ${JSON.stringify(b)}`);
    }
    if (typeof reason !== 'string' || reason === '') {
      throw new Error(`catalog 校验失败：incompatibilities[${index}].reason 必须为非空字符串`);
    }
  });

  return {
    basePrice: validatedBasePrice,
    currency,
    groups: { seats, trims, ambientLights },
    incompatibilities: incompatibilities.map((entry) => {
      const { a, b, reason } = entry as Record<string, unknown>;
      return { a: a as string, b: b as string, reason: reason as string };
    }),
  };
}

export function loadCatalog(path: string): CatalogDocument {
  const raw = readFileSync(path, 'utf8');
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch (cause) {
    throw new Error(`catalog 解析失败（${path}）：${cause instanceof Error ? cause.message : String(cause)}`);
  }
  return validateCatalog(parsed);
}
