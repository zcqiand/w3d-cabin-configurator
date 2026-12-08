/**
 * `GET /api/catalog` 响应的前端本地类型镜像。
 *
 * 契约不引共享包：形状由 backend/data/catalog.json 钉死，
 * 后端字段变动时先改这里。测试桩数据见 src/test-helpers/catalogFixture.ts。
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
