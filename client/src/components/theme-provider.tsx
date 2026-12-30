import { type PropsWithChildren, createContext, useContext, useState, useEffect } from "react";


type Theme = "dark" | "light" | "system"

type ThemeProviderState = {
  theme: Theme
  setTheme: (theme: Theme) => void
}

const ThemeProviderContext = createContext<ThemeProviderState>({
  theme: "system",
  setTheme: () => null,
})

interface ThemeProviderProps extends PropsWithChildren {
  defaultTheme?: Theme,
  storageKey?: string
}

export function useTheme() {
  const value = useContext(ThemeProviderContext);

  if (!value) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }

  return value;
}

export function ThemeProvider({
  children,
  defaultTheme = "light",
  storageKey = "our-little-howm-tracker-theme",
}: ThemeProviderProps) {
  const [theme, setTheme] = useState<Theme>(() => (localStorage.getItem(storageKey) as Theme) || defaultTheme);

  useEffect(() => {
    const root = window.document.documentElement;
    const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

    const apply = () => {
      const resolved = theme === "system" ? (systemDark.matches ? "dark" : "light") : theme;
      root.classList.remove("light", "dark");
      root.classList.add(resolved);
    };

    apply();
    if (theme !== "system") return;

    // Follow the device if it switches while the app is open.
    systemDark.addEventListener("change", apply);
    return () => systemDark.removeEventListener("change", apply);
  }, [theme]);

  return (
    <ThemeProviderContext.Provider
      value={{
        theme,
        setTheme: (newTheme: Theme) => {
          localStorage.setItem(storageKey, newTheme);
          setTheme(newTheme);
        }
      }}
    >
      {children}
    </ThemeProviderContext.Provider>
  )
}
