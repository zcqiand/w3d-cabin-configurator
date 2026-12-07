/**
 * `GET /api/catalog` 响应的前端本地类型镜像。
 *
 * 契约不引共享包：形状由 backend/data/catalog.json 钉死，
 * Task 6 的契约测试保证前后端不漂移。后端字段变动时先改这里。
 */
export interface CatalogSeatOption {
  id: string;
  label: string;
  price: number;
}

export interface CatalogTrimOption {
  id: string;
  label: string;
  price: number;
}

export interface CatalogAmbientLightOption {
  id: string;
  label: string;
  price: number;
  colors: string[];
}

export interface CatalogIncompatibility {
  a: string;
  b: string;
  reason: string;
}

export interface CatalogDocument {
  basePrice: number;
  currency: string;
  groups: {
    seats: CatalogSeatOption[];
    trims: CatalogTrimOption[];
    ambientLights: CatalogAmbientLightOption[];
  };
  incompatibilities: CatalogIncompatibility[];
}

/** 资产变体：场景只消费 id + 展示数据；价格归报价链路（Task 7），不进场景。 */
export interface AssetVariant {
  id: string;
  label: string;
}

/** 氛围灯变体：额外携带可选色板，供灯条分段取色。 */
export interface AmbientAssetVariant {
  id: string;
  label: string;
  colors: string[];
}

export interface AssetSpec {
  seats: AssetVariant[];
  trims: AssetVariant[];
  ambientLights: AmbientAssetVariant[];
}

/** catalog 响应 → 场景资产变体清单。 */
export function toAssetSpec(catalog: CatalogDocument): AssetSpec {
  return {
    seats: catalog.groups.seats.map(({ id, label }) => ({ id, label })),
    trims: catalog.groups.trims.map(({ id, label }) => ({ id, label })),
    ambientLights: catalog.groups.ambientLights.map(({ id, label, colors }) => ({
      id,
      label,
      colors: [...colors],
    })),
  };
}

/**
 * 本地默认 catalog（与 backend/data/catalog.json 逐字段一致）。
 * Task 5 场景接静态默认；Task 7 换成真 fetch 后此常量仅作离线兜底展示。
 */
export const DEFAULT_CATALOG_DOCUMENT: CatalogDocument = {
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
      { id: 'ambient-rgb', label: 'RGB 流彩氛围灯', price: 6000, colors: ['#ff4757', '#2ed573', '#1e90ff'] },
    ],
  },
  incompatibilities: [
    { a: 'seat-sport', b: 'trim-fabric', reason: '运动座椅仅适配真皮或 Alcantara 内饰' },
  ],
};
