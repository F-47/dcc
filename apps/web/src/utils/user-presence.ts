const AWAY_AFTER_MS = 3 * 60_000;

let lastActiveAt = Date.now();

for (const type of ["keydown", "pointerdown", "pointermove", "wheel"]) {
  window.addEventListener(type, () => (lastActiveAt = Date.now()), { capture: true, passive: true });
}

export function isUserAway() {
  return Date.now() - lastActiveAt > AWAY_AFTER_MS;
}
