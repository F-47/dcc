import { createContext, useContext } from "react";

export type TTheme = "dark" | "light" | "system";

type TThemeState = {
  theme: TTheme;
  setTheme: (theme: TTheme) => void;
};

export const ThemeContext = createContext<TThemeState | null>(null);

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used within a ThemeProvider");
  return context;
}
