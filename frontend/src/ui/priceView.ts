import { QuoteError, postQuote } from '../config/quoteClient.js';
import type { Quote } from '../config/quoteClient.js';
import type { Selection } from '../config/store.js';

/** 防抖窗口：窗口内的新选择清掉未发出的请求，只留最后一次。 */
const DEBOUNCE_MS = 300;

/** 服务侧问题的固定话术（NETWORK 与 5xx 共用）。 */
const SERVICE_UNAVAILABLE = '服务暂不可用，请稍后重试';

/** QuoteError.code → 用户可读文案（其余未知 code 回落服务端 message）。 */
const ERROR_TEXT: Record<string, string> = {
  NETWORK: SERVICE_UNAVAILABLE,
  UNKNOWN_OPTION: '选项不存在，请刷新页面重试',
  INCOMPATIBLE: '当前搭配存在冲突，请调整选择',
  BAD_REQUEST: '请求无效，请刷新页面重试',
};

function errorText(err: unknown): string {
  if (err instanceof QuoteError) {
    // 5xx（含 vite proxy 断链 502）与 NETWORK 同话术：服务侧问题，统一友好文案
    if (err.code === 'NETWORK' || /^HTTP_5\d\d$/.test(err.code)) {
      return SERVICE_UNAVAILABLE;
    }
    return ERROR_TEXT[err.code] ?? err.message;
  }
  return '计价失败，请稍后重试';
}

function formatCny(amount: number): string {
  return `¥${amount.toLocaleString('en-US')}`;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export interface PriceView {
  /** 选择变化后调用：300ms 防抖合并，只对最终选择发一次报价请求。 */
  scheduleQuote(selection: Selection): void;
  /** 场景销毁时调用：清掉未触发的防抖定时器 + abort 在途请求，防渲染到已分离节点。 */
  dispose(): void;
}

/**
 * 报价区：请求在途显「计价中…」，成功显总额（千分位）+ 明细行，
 * 失败显错误文案（保留最近一次成功总额）。
 *
 * 防抖 + 双重防陈旧：300ms 内新选择取消未发出的请求；已在途请求经
 * AbortController 取消，迟到响应再经代际比对丢弃——UI 永不显示陈旧总额。
 */
export function createPriceView(root: HTMLElement): PriceView {
  root.classList.add('price-view');
  root.innerHTML = `
    <div class="price-total" data-fn="quote-total">--</div>
    <ul class="price-lines"></ul>
    <div class="price-error" hidden></div>
  `;
  const totalElOrNull = root.querySelector<HTMLElement>('.price-total');
  const linesElOrNull = root.querySelector<HTMLElement>('.price-lines');
  const errorElOrNull = root.querySelector<HTMLElement>('.price-error');
  if (
    totalElOrNull === null ||
    linesElOrNull === null ||
    errorElOrNull === null
  ) {
    throw new Error('初始化失败：priceView 模板节点缺失');
  }
  const totalEl: HTMLElement = totalElOrNull;
  const linesEl: HTMLElement = linesElOrNull;
  const errorEl: HTMLElement = errorElOrNull;

  let timer: ReturnType<typeof setTimeout> | undefined;
  let pendingSelection: Selection | null = null;
  let controller: AbortController | null = null;
  let hasQuote = false;

  function setPending(): void {
    totalEl.textContent = '计价中…';
    totalEl.classList.add('is-pending');
    errorEl.hidden = true;
    errorEl.textContent = '';
  }

  function showQuote(quote: Quote): void {
    hasQuote = true;
    totalEl.classList.remove('is-pending');
    totalEl.textContent = formatCny(quote.total);
    linesEl.innerHTML = quote.lines
      .map(
        (line) =>
          `<li class="price-line"><span class="price-line-label">${escapeHtml(line.label)}</span><span class="price-line-value">${formatCny(line.price)}</span></li>`,
      )
      .join('');
  }

  function showError(err: unknown): void {
    totalEl.classList.remove('is-pending');
    if (!hasQuote) {
      totalEl.textContent = '--'; // 从未成功过：总额位保持占位，不落旧数
    }
    errorEl.hidden = false;
    errorEl.textContent = errorText(err);
  }

  async function requestQuote(): Promise<void> {
    if (pendingSelection === null) return;
    // 取消在途请求（AbortController；响应已收完则 abort 是 no-op）
    controller?.abort();
    const current = new AbortController();
    controller = current;
    setPending();
    try {
      const quote = await postQuote(pendingSelection, { signal: current.signal });
      if (current !== controller) return; // 已被更新的选择取代：丢弃陈旧响应
      showQuote(quote);
    } catch (err) {
      if (current !== controller) return; // abort 走到这的 NETWORK 错误同样按陈旧丢弃
      showError(err);
    }
  }

  return {
    scheduleQuote(selection: Selection): void {
      pendingSelection = { ...selection };
      if (timer !== undefined) clearTimeout(timer); // 窗口内的重复选择：取消尚未发出的请求
      setPending();
      timer = setTimeout(() => {
        timer = undefined;
        void requestQuote();
      }, DEBOUNCE_MS);
    },
    dispose(): void {
      if (timer !== undefined) {
        clearTimeout(timer);
        timer = undefined;
      }
      controller?.abort(); // 在途请求取消后响应照例经代际比对丢弃，不触碰已分离节点
      controller = null;
    },
  };
}
