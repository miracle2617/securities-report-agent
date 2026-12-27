type Attrs = Record<string, string | boolean | ((e: Event) => void)>;
/** 글자는 언제나 textContent로만 넣는다. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (typeof v === 'function') el.addEventListener(k, v); else if (v === true) el.setAttribute(k, ''); else if (v !== false) el.setAttribute(k, v); }
  el.append(...kids); return el;
}
export const button = (label: string, onClick: () => void, cls = '', aria = ''): HTMLButtonElement => h('button', { type: 'button', class: cls, ...(aria ? { 'aria-label': aria } : {}), click: () => onClick() }, label);

export function select(label: string, options: readonly (readonly [string, string])[], value: string, onChange: (v: string) => void): { row: HTMLElement; set(v: string): void; fill(o: readonly (readonly [string, string])[], v: string): void } {
  const s = h('select', { change: () => onChange(s.value) });
  const fill = (o: readonly (readonly [string, string])[], v: string): void => { s.replaceChildren(...o.map(([k, t]) => h('option', { value: k }, t))); s.value = v; };
  fill(options, value); return { row: h('label', { class: 'row' }, h('span', {}, label), s), set: (v) => { s.value = v; }, fill };
}
export function range(label: string, min: number, max: number, step: number, value: number, fmt: (v: number) => string, onInput: (v: number) => void): { row: HTMLElement; set(v: number): void } {
  const out = h('output', {}, fmt(value)), r = h('input', { type: 'range', min: String(min), max: String(max), step: String(step), input: () => { out.textContent = fmt(+r.value); onInput(+r.value); } }); r.value = String(value);
  return { row: h('label', { class: 'row' }, h('span', {}, label), r, out), set: (v) => { r.value = String(v); out.textContent = fmt(v); } };
}
export function toggle(label: string, value: boolean, onChange: (v: boolean) => void): HTMLElement { const c = h('input', { type: 'checkbox', change: () => onChange(c.checked) }); c.checked = value; return h('label', { class: 'row check' }, h('span', {}, label), c); }
