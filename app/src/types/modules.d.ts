type FormulaInput = number | boolean | string | null | undefined | Array<number | boolean | string | null | undefined>;

declare module "*.webp" {
  const value: any;
  export default value;
}

declare module "*.png" {
  const value: any;
  export default value;
}

declare module "*.svg" {
  import React from "react";
  import type { SvgProps } from "react-native-svg";
  const content: React.FC<SvgProps>;
  export default content;
}

declare module "@formulajs/formulajs" {
  export function SUM(values: FormulaInput): number;
  export function AVERAGE(values: FormulaInput): number;
  export function MIN(values: FormulaInput): number;
  export function MAX(values: FormulaInput): number;
  export function COUNT(values: FormulaInput): number;
}
