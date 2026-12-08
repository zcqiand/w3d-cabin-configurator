import type { CatalogDocument } from '../scene/assetSpec.js';

/**
 * 测试专用 catalog 桩数据（形状与 backend/data/catalog.json 一致）。
 *
 * 仅测试 import，运行时唯一数据源是 `GET /api/catalog`——这里不是真源副本，
 * 后端 catalog.json 变动时按需同步本文件（无测试强制比对，改动勿依赖「逐字段一致」）。
 */
export const CATALOG_FIXTURE: CatalogDocument = {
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
