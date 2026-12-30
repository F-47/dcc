const OLD_PREFIX = "dcc.";

function moveOldStorage() {
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(OLD_PREFIX)) continue;

    const newKey = `deveye.${key.slice(OLD_PREFIX.length)}`;
    const value = localStorage.getItem(key);
    if (value !== null && localStorage.getItem(newKey) === null) localStorage.setItem(newKey, value);
    localStorage.removeItem(key);
  }
}

try {
  moveOldStorage();
} catch {}
