import { renderWidget } from '@alabuga/framework/widgets';
import type { Widget } from '@alabuga/framework/schema';
import { createWidget, emptyDocument } from './model';

/** A noninteractive example rendered by the public document widget renderer. */
export function widgetPreview(host: HTMLElement, type: Widget['type']) {
  const sample = createWidget(type, emptyDocument(), 0);
  sample.title = '';
  if (sample.type === 'text')
    sample.content = [
      { type: 'paragraph', text: 'Расскажите о своей идее и выделите главное.', dropCap: false },
    ];
  const inner = renderWidget(sample, () => {});
  host.className = 'palette-preview af af-document--page';
  host.inert = true;
  host.setAttribute('aria-hidden', 'true');
  host.append(inner);
  let frame = 0;
  const fit = () => {
    frame = 0;
    const scale = Math.max(
      0,
      Math.min(host.clientWidth / inner.offsetWidth, host.clientHeight / inner.scrollHeight),
    );
    if (!Number.isFinite(scale)) return;
    inner.style.transform = `scale(${scale})`;
    inner.style.left = (host.clientWidth - inner.offsetWidth * scale) / 2 + 'px';
    inner.style.top = (host.clientHeight - inner.scrollHeight * scale) / 2 + 'px';
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(fit);
  };
  const observer = new ResizeObserver(schedule);
  observer.observe(host);
  observer.observe(inner);
  inner.addEventListener('load', schedule, true);
  schedule();
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    inner.removeEventListener('load', schedule, true);
  };
}
