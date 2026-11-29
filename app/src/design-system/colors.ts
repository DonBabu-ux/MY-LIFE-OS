import { palette } from "./tokens";

export type SemanticColors = {
  bg: string;
  bgElevated: string;
  surface: string;
  surfaceAlt: string;
  surfaceElevated: string;
  surfaceMuted: string;
  surfaceVariant: string;
  border: string;
  borderStrong: string;
  text: string;
  textMuted: string;
  textSubtle: string;
  textInverse: string;
  accent: string;
  accentPressed: string;
  accentSubtle: string;
  onAccent: string;
  success: string;
  warning: string;
  danger: string;
  dangerSubtle: string;
  error: string;
  info: string;
  income: string;
  expense: string;
  overlay: string;
};

export const lightColors: SemanticColors = {
  bg: palette.neutral50,
  bgElevated: palette.neutral0,
  surface: palette.neutral0,
  surfaceAlt: palette.neutral100,
  surfaceElevated: palette.neutral0,
  surfaceMuted: palette.neutral100,
  surfaceVariant: palette.neutral100,
  border: palette.neutral200,
  borderStrong: palette.neutral300,
  text: palette.neutral900,
  textMuted: palette.neutral600,
  textSubtle: palette.neutral500,
  textInverse: palette.neutral0,
  accent: palette.accent600,
  accentPressed: palette.accent700,
  accentSubtle: "#E4EBFF",
  onAccent: palette.neutral0,
  success: palette.success500,
  warning: palette.warning500,
  danger: palette.danger500,
  dangerSubtle: "#FDE8E7",
  error: palette.danger500,
  info: palette.info500,
  income: palette.income,
  expense: palette.expense,
  overlay: "rgba(20, 22, 26, 0.5)"
};

export const darkColors: SemanticColors = {
  bg: "#0F1015",
  bgElevated: "#14161D",
  surface: "#181B23",
  surfaceAlt: "#1D202A",
  surfaceElevated: "#1D202A",
  surfaceMuted: "#14161D",
  surfaceVariant: "#1D202A",
  border: "rgba(255,255,255,0.08)",
  borderStrong: "rgba(255,255,255,0.14)",
  text: "#F4F5F8",
  textMuted: "#A4A9B5",
  textSubtle: "#777E8C",
  textInverse: palette.neutral900,
  accent: "#7897FF",
  accentPressed: "#9A86E8",
  accentSubtle: "rgba(120,151,255,0.12)",
  onAccent: palette.neutral0,
  success: "#35C991",
  warning: "#EFB64E",
  danger: "#E56D78",
  dangerSubtle: "rgba(229,109,120,0.12)",
  error: "#E56D78",
  info: "#7897FF",
  income: "#35C991",
  expense: "#E56D78",
  overlay: "rgba(0, 0, 0, 0.6)"
};
