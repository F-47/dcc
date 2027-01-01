// Mirrors ThemeProvider's storage key and default so the theme is set before first paint.
(function () {
  var theme = "system";
  try {
    theme = localStorage.getItem("vite-ui-theme") || theme;
  } catch {}
  if (theme === "system") theme = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  document.documentElement.classList.add(theme);
})();
