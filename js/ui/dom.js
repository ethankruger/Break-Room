/** Small element builder. Children are always text or nodes, never HTML strings. */
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'vars') for (const [n, x] of Object.entries(v)) el.style.setProperty(n, x);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(3).filter((x) => x !== null && x !== undefined && x !== false));
  return el;
}

/** Parse a trusted, static SVG string from this code base. */
export function svg(markup) {
  const doc = new DOMParser().parseFromString(markup, 'image/svg+xml');
  const el = document.importNode(doc.documentElement, true);
  el.setAttribute('aria-hidden', 'true');
  el.setAttribute('focusable', 'false');
  return el;
}

const NS = 'http://www.w3.org/2000/svg';
export function s(tag, attrs = {}, ...kids) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined) el.setAttribute(k, v);
  el.append(...kids.flat());
  return el;
}

export const fmt = (n) => Math.round(n).toLocaleString('en-US');

const liveEl = document.getElementById('live');
/** Speak to screen readers. Repeats are nudged so they are read again. */
export function say(text) {
  liveEl.textContent = liveEl.textContent === text ? text + '\u00a0' : text;
}

export function toast(text, action) {
  const box = document.getElementById('toasts');
  const el = h('div', { class: 'toast' }, h('span', {}, text));
  if (action) el.append(h('button', { class: 'key small', onclick: () => { action.run(); el.remove(); } }, action.label));
  box.append(el);
  while (box.children.length > 3) box.firstChild.remove();
  if (!action?.sticky) setTimeout(() => el.remove(), action ? 9000 : 4200);
}
