addEventListener("DOMContentLoaded", () => {
  const callWindow = (command) => window.__TAURI_INTERNALS__.invoke(`plugin:window|${command}`);

  const styles = new CSSStyleSheet();
  styles.replaceSync(`
    :host {
      position: fixed;
      top: 0;
      right: 0;
      z-index: 2147483647;
      display: flex;
      color: var(--foreground, inherit);
    }
    button {
      position: relative;
      display: grid;
      place-items: center;
      width: 46px;
      height: 55px;
      padding: 0;
      border: 0;
      background: none;
      color: inherit;
    }
    button::before {
      content: "";
      position: absolute;
      inset: 50% auto auto 50%;
      width: 30px;
      height: 30px;
      border-radius: 8px;
      translate: -50% -50%;
    }
    button:hover::before { background: color-mix(in srgb, currentColor 10%, transparent); }
    button:active::before { background: color-mix(in srgb, currentColor 16%, transparent); }
    .close:hover { color: #fff; }
    .close:hover::before { background: #c42b1c; }
    .close:active::before { background: #b3271a; }
    svg { position: relative; width: 10px; height: 10px; fill: none; stroke: currentColor; }
    .maximized .maximize-icon, :not(.maximized) > .restore-icon { display: none; }
  `);

  const host = document.createElement("div");
  const root = host.attachShadow({ mode: "open" });
  root.adoptedStyleSheets = [styles];
  root.innerHTML = `
    <button tabindex="-1" aria-label="Minimize"><svg viewBox="0 0 10 10"><path d="M0 5.5h10" /></svg></button>
    <button tabindex="-1" aria-label="Maximize">
      <svg class="maximize-icon" viewBox="0 0 10 10"><rect x=".5" y=".5" width="9" height="9" rx="1" /></svg>
      <svg class="restore-icon" viewBox="0 0 10 10"><rect x=".5" y="2.5" width="7" height="7" rx="1" /><path d="M2.5 2.5v-1a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-1" /></svg>
    </button>
    <button tabindex="-1" aria-label="Close" class="close"><svg viewBox="0 0 10 10"><path d="M.5.5l9 9M9.5.5l-9 9" /></svg></button>
  `;

  const [minimize, maximize, close] = root.querySelectorAll("button");
  const showMaximized = async () => {
    const isMaximized = await callWindow("is_maximized");
    maximize.classList.toggle("maximized", isMaximized);
    maximize.ariaLabel = isMaximized ? "Restore" : "Maximize";
  };

  minimize.addEventListener("click", () => callWindow("minimize"));
  maximize.addEventListener("click", () => callWindow("internal_toggle_maximize"));
  close.addEventListener("click", () => callWindow("close"));
  addEventListener("resize", showMaximized);
  void showMaximized();

  // The web app's header leaves this much room for the buttons.
  document.documentElement.style.setProperty("--window-controls-width", "138px");
  document.documentElement.style.setProperty("--window-drag-height", "56px");
  document.documentElement.append(host);
});
