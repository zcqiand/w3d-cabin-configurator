import type { CatalogDocument } from '../scene/assetSpec';

/** 前端本地 Selection 镜像（backend/pricing/engine.ts 同形）。 */
export interface Selection {
  seatId: string;
  trimId: string;
  ambientLightId: string;
}

export type OptionGroup = 'seats' | 'trims' | 'ambientLights';

/** catalog 组名 → Selection 字段名映射。 */
const SELECTION_FIELD: Record<OptionGroup, keyof Selection> = {
  seats: 'seatId',
  trims: 'trimId',
  ambientLights: 'ambientLightId',
};

export type SelectResult = 'ok' | 'unknown' | 'incompatible';

export interface ConfigStore {
  getSelection(): Selection;
  /** 纯查询：该 id 当前是否可选（已知且不与现选冲突）；不改状态、不触发 onChange。 */
  canSelect(group: OptionGroup, id: string): boolean;
  select(group: OptionGroup, id: string): SelectResult;
  onChange(cb: () => void): void;
}

function isKnownId(catalog: CatalogDocument, group: OptionGroup, id: string): boolean {
  return catalog.groups[group].some((option) => option.id === id);
}

// 前端只做同款守卫给即时反馈，真判定仍以后端 /api/quote 为准：
// 与后端 quotePrice 同一算法——候选三 id 集合命中任一 incompatibilities 对即冲突。
function conflictsWith(
  catalog: CatalogDocument,
  selection: Selection,
  group: OptionGroup,
  id: string,
): boolean {
  const candidate: Selection = { ...selection, [SELECTION_FIELD[group]]: id };
  const picked = new Set([candidate.seatId, candidate.trimId, candidate.ambientLightId]);
  return catalog.incompatibilities.some(({ a, b }) => picked.has(a) && picked.has(b));
}

export function createConfigStore(catalog: CatalogDocument): ConfigStore {
  // 初始选择：各组 catalog 顺序第一项
  let selection: Selection = {
    seatId: catalog.groups.seats[0]!.id,
    trimId: catalog.groups.trims[0]!.id,
    ambientLightId: catalog.groups.ambientLights[0]!.id,
  };
  const listeners: Array<() => void> = [];

  return {
    getSelection(): Selection {
      return { ...selection };
    },
    canSelect(group: OptionGroup, id: string): boolean {
      return isKnownId(catalog, group, id) && !conflictsWith(catalog, selection, group, id);
    },
    select(group: OptionGroup, id: string): SelectResult {
      if (!isKnownId(catalog, group, id)) return 'unknown';
      if (conflictsWith(catalog, selection, group, id)) return 'incompatible';
      selection = { ...selection, [SELECTION_FIELD[group]]: id };
      for (const cb of listeners) cb();
      return 'ok';
    },
    onChange(cb: () => void): void {
      listeners.push(cb);
    },
  };
}
