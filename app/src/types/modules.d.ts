type FormulaInput = number | boolean | string | null | undefined | Array<number | boolean | string | null | undefined>;

declare module "@formulajs/formulajs" {
  export function SUM(values: FormulaInput): number;
  export function AVERAGE(values: FormulaInput): number;
  export function MIN(values: FormulaInput): number;
  export function MAX(values: FormulaInput): number;
  export function COUNT(values: FormulaInput): number;
}
