import { AVERAGE, COUNT, MAX, MIN, SUM } from "@formulajs/formulajs";

export type FormulaCell = string | number | boolean | null;
export type FormulaResult = {
  supported: boolean;
  value?: number;
  error?: string;
};

const columnIndex = (letters: string): number => {
  let value = 0;
  for (const char of letters.toUpperCase()) {
    value = value * 26 + (char.charCodeAt(0) - 64);
  }
  return value - 1;
};

const numericValues = (rows: FormulaCell[][], range: string): number[] => {
  const [from, to] = range.split(":").map((part) => part.trim());
  if (!from || !to) return [];
  const matchFrom = from.match(/^([A-Z]+)(\d+)$/i);
  const matchTo = to.match(/^([A-Z]+)(\d+)$/i);
  if (!matchFrom || !matchTo) return [];
  const startCol = columnIndex(matchFrom[1]);
  const endCol = columnIndex(matchTo[1]);
  const startRow = Number(matchFrom[2]) - 1;
  const endRow = Number(matchTo[2]) - 1;
  const values: number[] = [];
  for (let row = Math.min(startRow, endRow); row <= Math.max(startRow, endRow); row += 1) {
    for (let col = Math.min(startCol, endCol); col <= Math.max(startCol, endCol); col += 1) {
      const raw = rows[row]?.[col];
      if (typeof raw === "number" && Number.isFinite(raw)) values.push(raw);
      else if (typeof raw === "string" && raw.trim() && Number.isFinite(Number(raw))) values.push(Number(raw));
    }
  }
  return values;
};

/**
 * Explicit, whitelisted formula subset backed by FormulaJS. This is not an
 * Excel-compatible calculation engine; unsupported functions fail visibly.
 */
export const evaluateWhitelistedFormula = (formula: string, rows: FormulaCell[][]): FormulaResult => {
  const match = formula.trim().match(/^=(SUM|AVERAGE|MIN|MAX|COUNT)\(([A-Z]+\d+:[A-Z]+\d+)\)$/i);
  if (!match) {
    return { supported: false, error: "Only =SUM/AVERAGE/MIN/MAX/COUNT(range) are supported offline." };
  }
  const values = numericValues(rows, match[2]);
  if (values.length === 0) return { supported: true, value: 0 };
  switch (match[1].toUpperCase()) {
    case "SUM": return { supported: true, value: Number(SUM(values as any)) };
    case "AVERAGE": return { supported: true, value: Number(AVERAGE(values as any)) };
    case "MIN": return { supported: true, value: Number(MIN(values as any)) };
    case "MAX": return { supported: true, value: Number(MAX(values as any)) };
    case "COUNT": return { supported: true, value: Number(COUNT(values as any)) };
    default: return { supported: false, error: "Unsupported formula." };
  }
};
