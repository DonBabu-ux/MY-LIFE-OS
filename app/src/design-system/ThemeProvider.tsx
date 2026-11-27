import React, { createContext, useMemo } from "react";
import { useColorScheme } from "react-native";
import { themes, type Theme, type ColorScheme } from "./theme";

type ThemeOverride = ColorScheme | "system";

export const ThemeContext = createContext<Theme>(themes.light);

type ThemeProviderProps = {
  children: React.ReactNode;
  override?: ThemeOverride;
  reducedMotion?: boolean;
};

export const ThemeProvider: React.FC<ThemeProviderProps> = ({
  children,
  override,
  reducedMotion = false,
}) => {
  const system = useColorScheme();

  const theme = useMemo<Theme>(() => {
    const base = override && override !== "system"
      ? themes[override]
      : system === "dark"
        ? themes.dark
        : themes.light;

    if (!reducedMotion) return base;

    const instant = { duration: 0, easing: base.motion.timing.fast.easing };
    return {
      ...base,
      motion: {
        timing: {
          fast: instant,
          base: instant,
          slow: instant,
          slower: instant,
        },
        springs: {
          base: { damping: 40, stiffness: 1000, mass: 0.2 },
          soft: { damping: 40, stiffness: 1000, mass: 0.2 },
          snap: { damping: 40, stiffness: 1000, mass: 0.2 },
        },
      },
    };
  }, [override, system, reducedMotion]);

  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
};
