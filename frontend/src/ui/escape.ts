/** HTML 转义：面板与报价区内插 catalog / 响应文本前的统一防线（单一实现，两处消费）。 */
export function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
