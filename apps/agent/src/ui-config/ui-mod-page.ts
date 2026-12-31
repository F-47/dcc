import type { TModPlace } from '@deveye/shared';

// The sandbox gives a mod no DevEye token, and the rest keeps what it reads on this computer.
export const MOD_PAGE_POLICY = [
  'sandbox allow-scripts allow-forms',
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  'img-src data: blob:',
  'font-src data:',
  "form-action 'none'",
  "base-uri 'none'",
  "frame-ancestors 'self'",
].join('; ');

const STYLES = `
* { box-sizing: border-box; }
html { font: 14px/1.5 var(--font); color: var(--foreground); }
body { margin: 0; padding: 16px; }
a { color: var(--primary); }
button, input, select, textarea { font: inherit; color: inherit; border: 1px solid var(--border); border-radius: calc(var(--radius) * 0.8); background: transparent; padding: 6px 12px; }
button { cursor: pointer; }
button:hover { background: var(--accent); }
button.primary { background: var(--primary); border-color: var(--primary); color: var(--primary-foreground); }
:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }
.muted { color: var(--muted-foreground); }
.card { background: var(--card); border: 1px solid var(--border); border-radius: var(--radius); padding: 16px; }
`;

const PLACE_STYLES: Partial<Record<TModPlace, string>> = {
  sidebar: 'html { font-size: 13px; } body { padding: 12px; }',
  'status-bar':
    'html { font-size: 12px; } body { display: flex; align-items: center; gap: 6px; height: 100vh; padding: 0 6px; overflow: hidden; white-space: nowrap; } button { border: 0; padding: 2px 6px; }',
};

const SCRIPT = `
(() => {
  const waiting = new Map();
  let lastId = 0;
  const ask = (method, ...args) => new Promise((resolve, reject) => {
    waiting.set(++lastId, { resolve, reject });
    parent.postMessage({ deveye: "ask", id: lastId, method, args }, "*");
  });
  const fail = (error) => parent.postMessage({ deveye: "failed", message: String(error?.message ?? error).slice(0, 500) }, "*");
  addEventListener("error", (event) => fail(event.message));
  addEventListener("unhandledrejection", (event) => fail(event.reason));
  addEventListener("message", ({ source, data }) => {
    if (source !== parent) return;
    if (data?.deveye === "look") {
      for (const [name, value] of Object.entries(data.variables)) document.documentElement.style.setProperty(name, value);
      return;
    }
    if (data?.deveye !== "answer") return;
    const { resolve, reject } = waiting.get(data.id) ?? {};
    waiting.delete(data.id);
    if (data.error) reject?.(new Error(data.error));
    else resolve?.(data.value);
  });
  window.deveye = Object.freeze({
    get: (name, options) => ask("get", name, options),
    run: (commandId) => ask("run", commandId),
    project: () => ask("project"),
    open: (path) => ask("open", path),
    load: () => ask("load"),
    save: (value) => ask("save", value),
  });
  parent.postMessage({ deveye: "ready" }, "*");
})();
`;

export function toModPage(html: string, place: TModPlace): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>DevEye</title><style>${STYLES}${PLACE_STYLES[place] ?? ''}</style><script>${SCRIPT}</script></head><body>${html}</body></html>`;
}
