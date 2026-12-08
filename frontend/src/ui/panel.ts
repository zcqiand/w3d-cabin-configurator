import type { CatalogDocument } from '../scene/assetSpec.js';
import type { ConfigStore, OptionGroup, Selection } from '../config/store.js';

/** catalog 组名 → Selection 字段名映射（store.ts 同表，本地镜像）。 */
const SELECTION_FIELD: Record<OptionGroup, keyof Selection> = {
  seats: 'seatId',
  trims: 'trimId',
  ambientLights: 'ambientLightId',
};

/** 面板分组定义：组名 / 标题 / 该组按钮的 data-fn 锚（可达性测试定位用，勿改字符串）。 */
const GROUP_DEFS: Array<{ group: OptionGroup; title: string; dataFn: string }> = [
  { group: 'seats', title: '座椅', dataFn: 'select-seat' },
  { group: 'trims', title: '内饰', dataFn: 'select-trim' },
  { group: 'ambientLights', title: '氛围灯', dataFn: 'select-ambient' },
];

export interface PanelHooks {
  /** 点击可用的选项按钮时回调（disabled 按钮不会走到这里）。 */
  onSelect(group: OptionGroup, id: string): void;
  /** 点击「换色」按钮时回调（仅 RGB 档且色板 ≥2 色时渲染该按钮）。 */
  onCycleAmbient(): void;
}

// 与 store.select 内部同款冲突判定：候选三 id 集合命中任一 incompatibilities 对即冲突。
// store 不外暴露该判定，面板用同一算法计算置灰面，两侧由同一 catalog 数据保证不漂移。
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

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/**
 * 右侧配置面板：三组选项按钮 + RGB 换色按钮。
 *
 * 渲染为「整体重绘」：每次 store 变化重建面板内部 HTML（体量小，无需 diff），
 * 点击事件用面板根上的单个委托监听承接，重绘不丢事件绑定。
 */
export function createPanel(
  root: HTMLElement,
  catalog: CatalogDocument,
  store: ConfigStore,
  hooks: PanelHooks,
): void {
  // 事件委托：一个监听覆盖全部按钮（含重绘后的新按钮）
  root.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const button = target.closest('button');
    if (button === null || !(button instanceof HTMLButtonElement) || button.disabled) {
      return; // disabled 按钮（native disabled 不派发 click，此处双保险）：绝不调 store.select
    }
    if (button.dataset.fn === 'cycle-ambient') {
      hooks.onCycleAmbient();
      return;
    }
    const group = button.dataset.group;
    const id = button.dataset.id;
    if (group !== undefined && id !== undefined) {
      hooks.onSelect(group as OptionGroup, id);
    }
  });

  function render(): void {
    const selection = store.getSelection();
    const currentAmbient = catalog.groups.ambientLights.find(
      (option) => option.id === selection.ambientLightId,
    );
    const canCycle =
      currentAmbient !== undefined && (currentAmbient.colors?.length ?? 0) > 1;

    const sectionsHtml = GROUP_DEFS.map(({ group, title, dataFn }) => {
      const options = catalog.groups[group];
      const buttonsHtml = options
        .map((option) => {
          const selected = selection[SELECTION_FIELD[group]] === option.id;
          // 互斥项置灰：与当前选择冲突的选项禁点（点击不触发 store.select）
          const disabled = !selected && conflictsWith(catalog, selection, group, option.id);
          const classes = ['panel-option'];
          if (selected) classes.push('is-selected');
          if (disabled) classes.push('is-disabled');
          return `<button type="button" class="${classes.join(' ')}" data-fn="${dataFn}" data-group="${group}" data-id="${escapeHtml(option.id)}"${disabled ? ' disabled' : ''}><span class="panel-option-label">${escapeHtml(option.label)}</span></button>`;
        })
        .join('');
      return `<section class="panel-group"><h3 class="panel-group-title">${title}</h3><div class="panel-options">${buttonsHtml}</div></section>`;
    }).join('');

    const cycleHtml = canCycle
      ? `<button type="button" class="panel-cycle" data-fn="cycle-ambient">换色</button>`
      : '';

    root.innerHTML = sectionsHtml + cycleHtml;
  }

  store.onChange(render);
  render();
}
