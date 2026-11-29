export const palette = {
  neutral0:   "#FFFFFF",
  neutral50:  "#F7F7F5",
  neutral100: "#EFEFEC",
  neutral200: "#E4E4E1",
  neutral300: "#D2D3CE",
  neutral400: "#A8ACB4",
  neutral500: "#7A8089",
  neutral600: "#5B6470",
  neutral700: "#3D444E",
  neutral800: "#22262E",
  neutral900: "#14161A",
  neutral950: "#0E1013",
  accent400: "#7BA0FF",
  accent500: "#5B8BFF",
  accent600: "#2F6BFF",
  accent700: "#1F55DB",
  success400: "#3FBF8C",
  success500: "#1E9E6A",
  success600: "#167A52",
  warning400: "#E5A63D",
  warning500: "#D08700",
  warning600: "#A56B00",
  danger400: "#E87970",
  danger500: "#D9453B",
  danger600: "#B3342C",
  info400: "#5B8BFF",
  info500: "#2F6BFF",
  info600: "#1F55DB",
  income: "#1E9E6A",
  expense: "#D9453B"
} as const;

/**
 * M.Y.O.S. premium dark palette. The application uses a restrained
 * indigo/lavender identity on dark charcoal surfaces. No legacy accent aliases
 * remain; every screen imports the approved semantic accent colours.
 */
export type MyosGradientStop = {
  offset: string;
  color: string;
  /** Explicit SVG stop opacity. Keeps gradients dark instead of relying on
   * hex-with-alpha strings, which react-native-svg does not parse reliably. */
  opacity?: number;
};

export const myos = {
  bg: "#0F1015",
  bgSecondary: "#14161D",
  bgMid: "#14161D",
  surface: "#181B23",
  surfaceAlt: "#1D202A",
  border: "rgba(255,255,255,0.08)",
  divider: "rgba(255,255,255,0.07)",
  accentWash: "rgba(120,151,255,0.12)",
  accentBorder: "rgba(154,134,232,0.24)",
  whiteWash: "rgba(255,255,255,0.045)",
  glass: "rgba(24,27,35,0.86)",
  accent: "#7897FF",
  accentSecondary: "#9A86E8",
  accentDeep: "#4A3F8C",
  success: "#35C991",
  danger: "#E56D78",
  warning: "#EFB64E",
  text: "#F4F5F8",
  textSecondary: "#A4A9B5",
  textMuted: "#777E8C",
  backgroundGradient: [
    { offset: "0%", color: "#0F1015" },
    { offset: "45%", color: "#14161D" },
    { offset: "100%", color: "#0F1015" },
  ],
  /** Dark-only header fade into the application background. */
  headerFade: [
    { offset: "0%", color: "#0F1015", opacity: 0 },
    { offset: "55%", color: "#0F1015", opacity: 0.9 },
    { offset: "100%", color: "#0F1015", opacity: 1 },
  ],
  font: {
    greeting: 14,
    name: 27,
    section: 19,
    value: 28,
    cardValue: 18,
    support: 13,
    nav: 11,
  },
  radius: {
    card: 22,
    element: 14,
    pill: 999,
  },
} as const;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
  mega: 48,
  giga: 64
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999
} as const;

export const fontSize = {
  caption: 13,
  body: 15,
  h3: 17,
  h2: 20,
  h1: 24,
  display: 32,
  mono: 14
} as const;

export const lineHeight = {
  caption: 18,
  body: 22,
  h3: 24,
  h2: 28,
  h1: 32,
  display: 40,
  mono: 20
} as const;

export const fontWeight = {
  regular: "400",
  medium: "500",
  semibold: "600",
  bold: "700"
} as const;

export const duration = {
  fast: 150,
  base: 220,
  slow: 320,
  slower: 480
} as const;

export const easing = {
  standard: "ease-out",
  enter: "ease-out",
  exit: "ease-in"
} as const;
