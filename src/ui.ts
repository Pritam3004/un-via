type Kid = Node | string | null | undefined | false;
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, any> = {}, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v === true) e.setAttribute(k, ''); else if (v !== false && v != null) e.setAttribute(k, String(v)); }
  for (const c of kids) if (c) e.append(c);
  return e;
}
/** Replace the screen. `header` is the blue app bar; the first h1 receives focus for screen readers. */
export function show(title: string, header: Node | null, ...kids: Kid[]) {
  const main = el('main', { class: 'screen' }, ...kids);
  document.getElementById('app')!.replaceChildren(...(header ? [header, main] : [main]));
  document.title = title + ' | VIA UN';
  const h = main.querySelector<HTMLElement>('h1'); h?.setAttribute('tabindex', '-1'); h?.focus({ preventScroll: true });
  if (window.scrollY) window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  document.getElementById('live')!.textContent = title;
}
export const go = (path: string) => { location.hash = '#' + path; };
