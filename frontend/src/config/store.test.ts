import { describe, it, expect, vi } from 'vitest';
import { createConfigStore } from './store';
import { DEFAULT_CATALOG_DOCUMENT } from '../scene/assetSpec';

// 用本地默认 catalog（与 backend/data/catalog.json 逐字段一致）驱动状态机测试。
// 关键互斥：seat-sport × trim-fabric。
const catalog = DEFAULT_CATALOG_DOCUMENT;

describe('createConfigStore', () => {
  it('初始选择 = 各组 catalog 顺序第一项', () => {
    const store = createConfigStore(catalog);
    expect(store.getSelection()).toEqual({
      seatId: 'seat-standard',
      trimId: 'trim-fabric',
      ambientLightId: 'ambient-single',
    });
  });

  it('select 合法 → ok 且 getSelection 更新，onChange 恰好触发一次', () => {
    const store = createConfigStore(catalog);
    const onChange = vi.fn();
    store.onChange(onChange);

    // trim-leather 与初始 seat-standard 相容
    expect(store.select('trims', 'trim-leather')).toBe('ok');
    expect(store.getSelection()).toEqual({
      seatId: 'seat-standard',
      trimId: 'trim-leather',
      ambientLightId: 'ambient-single',
    });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('互斥选择 → incompatible 且状态不变、onChange 不触发', () => {
    const store = createConfigStore(catalog);
    const onChange = vi.fn();
    store.onChange(onChange);

    // 当前 trim=trim-fabric，seat-sport 与其互斥（catalog 同款守卫，后端 409 对应前端即时反馈）
    expect(store.select('seats', 'seat-sport')).toBe('incompatible');

    expect(store.getSelection()).toEqual({
      seatId: 'seat-standard',
      trimId: 'trim-fabric',
      ambientLightId: 'ambient-single',
    });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('未知 id（真实组错位：氛围灯组选内饰 id）→ unknown 且状态不变、onChange 不触发', () => {
    const store = createConfigStore(catalog);
    const onChange = vi.fn();
    store.onChange(onChange);

    expect(store.select('ambientLights', 'trim-leather')).toBe('unknown');
    expect(store.getSelection()).toEqual({
      seatId: 'seat-standard',
      trimId: 'trim-fabric',
      ambientLightId: 'ambient-single',
    });
    expect(onChange).not.toHaveBeenCalled();
  });

  it("select('ambientLights','ambient-rgb') 合法 → ok 且更新", () => {
    const store = createConfigStore(catalog);
    expect(store.select('ambientLights', 'ambient-rgb')).toBe('ok');
    expect(store.getSelection().ambientLightId).toBe('ambient-rgb');
  });
});
