import { describe, it, expect, vi } from 'vitest';
import { createConfigStore } from './store';
import { CATALOG_FIXTURE } from '../test-helpers/catalogFixture';

// 用测试桩 catalog（形状同 backend/data/catalog.json）驱动状态机测试。
// 关键互斥：seat-sport × trim-fabric。
const catalog = CATALOG_FIXTURE;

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

  it('canSelect：相容 → true；互斥 → false；未知 id → false；且不改动状态', () => {
    const store = createConfigStore(catalog);
    expect(store.canSelect('trims', 'trim-leather')).toBe(true);
    expect(store.canSelect('seats', 'seat-sport')).toBe(false); // 与初始 trim-fabric 互斥
    expect(store.canSelect('ambientLights', 'trim-leather')).toBe(false); // 未知 id
    // 判定是纯查询：调用后选择与初值一致
    expect(store.getSelection()).toEqual({
      seatId: 'seat-standard',
      trimId: 'trim-fabric',
      ambientLightId: 'ambient-single',
    });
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
