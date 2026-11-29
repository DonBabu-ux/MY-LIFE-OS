import RNFS from "react-native-fs";
import * as XLSX from "xlsx";
import {
  officeDocumentRepository,
  documentVersionRepository,
  spreadsheetRepository,
  type OfficeRow,
} from "../../db/repositories/officeRepositories";
import { ensureOfficeStorage, writeTextFile } from "./officeStorage";
import { evaluateWhitelistedFormula } from "./formulaService";

export type SheetCell = string | number | boolean | null;
export type SheetMatrix = SheetCell[][];
export type SheetData = { name: string; rows: SheetMatrix };

const FORMULA_FUNCTIONS = ["SUM", "AVERAGE", "MIN", "MAX", "COUNT"] as const;

/** Evaluates the documented subset locally; exported cells hold computed values. */
const evaluateCell = (cell: SheetCell, rows: SheetMatrix): SheetCell => {
  if (typeof cell !== "string" || !cell.startsWith("=")) return cell;
  const result = evaluateWhitelistedFormula(cell, rows);
  return result.supported && typeof result.value === "number" ? result.value : cell;
};

const evaluatedRows = (rows: SheetMatrix): SheetMatrix =>
  rows.map((row) => row.map((cell) => evaluateCell(cell, rows)));

const formulaMap = (rows: SheetMatrix): Record<string, string> => {
  const result: Record<string, string> = {};
  rows.forEach((row, rowIndex) => row.forEach((cell, columnIndex) => {
    if (typeof cell === "string" && cell.startsWith("=")) {
      const letters = "";
      let value = columnIndex + 1;
      let column = letters;
      while (value > 0) {
        const remainder = (value - 1) % 26;
        column = String.fromCharCode(65 + remainder) + column;
        value = Math.floor((value - 1) / 26);
      }
      result[`${column}${rowIndex + 1}`] = cell;
    }
  }));
  return result;
};

const parseWorkbook = async (path: string): Promise<SheetData[]> => {
  const extension = String(path.split(".").pop() ?? "").toLowerCase();
  let workbook: XLSX.WorkBook;
  if (extension === "csv") {
    const text = await RNFS.readFile(path, "utf8");
    workbook = XLSX.read(text, { type: "string" });
  } else {
    const base64 = await RNFS.readFile(path, "base64");
    workbook = XLSX.read(base64, { type: "base64" });
  }
  return workbook.SheetNames.map((name) => ({
    name,
    rows: (XLSX.utils.sheet_to_json(workbook.Sheets[name], { header: 1, defval: null }) as unknown[][]).map((row) =>
      row.map((cell) => (cell === null || cell === undefined ? null : String(cell)) as SheetCell),
    ),
  }));
};

const persistWorkbook = async (
  input: { title: string; sheets: SheetData[]; folderId?: string | null; sourceKind?: string; sourceId?: string },
  existingId?: string,
): Promise<string> => {
  await ensureOfficeStorage();
  const workbook = XLSX.utils.book_new();
  for (const sheet of input.sheets) {
    const safeRows = evaluatedRows(sheet.rows);
    const ws = XLSX.utils.aoa_to_sheet(safeRows as any[][]);
    XLSX.utils.book_append_sheet(workbook, ws, sheet.name.slice(0, 31) || "Sheet1");
  }
  const base64 = XLSX.write(workbook, { type: "base64", bookType: "xlsx" }) as string;
  const file = await writeTextFile("spreadsheets", `${input.title}.xlsx`, base64, "base64");
  const meta = {
    engine: "sheetjs",
    sheetCount: input.sheets.length,
    formulaEngine: "whitelisted-local-subset",
    supportedFunctions: FORMULA_FUNCTIONS,
  };

  let id = existingId ?? "";
  if (existingId) {
    const row = officeDocumentRepository.get(existingId);
    if (!row) throw new Error("Workbook not found");
    const versions = documentVersionRepository.list(existingId);
    const nextVersion = Number(versions[0]?.version_number ?? 0) + 1;
    officeDocumentRepository.update(existingId, {
      title: input.title,
      path: file.path,
      size_bytes: file.size,
      metadata: meta,
    });
    documentVersionRepository.create(existingId, nextVersion, file.path, file.size, "Edited in MySheets");
    id = existingId;
  } else {
    id = officeDocumentRepository.create({
      title: input.title,
      kind: "spreadsheet",
      mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      path: file.path,
      extension: "xlsx",
      folder_id: input.folderId ?? null,
      size_bytes: file.size,
      source_kind: input.sourceKind ?? "office",
      source_id: input.sourceId ?? null,
      metadata: meta,
    });
    documentVersionRepository.create(id, 1, file.path, file.size, "Initial workbook");
  }

  const spreadsheetId = spreadsheetRepository.ensure(id, file.path, meta);
  spreadsheetRepository.clearSheets(spreadsheetId);
  for (const [index, sheet] of input.sheets.entries()) {
    const data = await writeTextFile(
      "spreadsheets",
      `${input.title}-sheet-${index + 1}.json`,
      JSON.stringify(sheet.rows),
      "utf8",
    );
    const formulas = formulaMap(sheet.rows);
    const formulaFile = await writeTextFile(
      "spreadsheets",
      `${input.title}-sheet-${index + 1}-formulas.json`,
      JSON.stringify(formulas),
      "utf8",
    );
    spreadsheetRepository.saveSheet(spreadsheetId, sheet.name, index, data.path, formulaFile.path);
  }
  return id;
};

export const createWorkbookDocument = async (input: {
  title: string;
  sheets: SheetData[];
  folderId?: string | null;
  sourceKind?: string;
  sourceId?: string;
}): Promise<string> => persistWorkbook(input);

export const updateWorkbookDocument = async (
  id: string,
  input: { title: string; sheets: SheetData[] },
): Promise<void> => {
  await persistWorkbook(input, id);
};

/** Reads either generated sheet JSON or an imported XLSX/XLS/CSV file. */
export const readWorkbookDocument = async (documentId: string): Promise<{ document: OfficeRow; sheets: SheetData[] }> => {
  const document = officeDocumentRepository.get(documentId);
  if (!document) throw new Error("Workbook not found");
  const sheetRow = spreadsheetRepository.get(documentId);
  if (sheetRow) {
    const sheets: SheetData[] = [];
    for (const row of spreadsheetRepository.listSheets(String(sheetRow.id))) {
      if (!row.data_path || !(await RNFS.exists(String(row.data_path)))) continue;
      const text = await RNFS.readFile(String(row.data_path), "utf8");
      sheets.push({ name: String(row.name), rows: JSON.parse(text) as SheetMatrix });
    }
    if (sheets.length) return { document, sheets };
  }
  return { document, sheets: await parseWorkbook(String(document.path)) };
};

export const createCsvDocument = async (input: {
  title: string;
  rows: SheetMatrix;
  folderId?: string | null;
}): Promise<string> => {
  await ensureOfficeStorage();
  const ws = XLSX.utils.aoa_to_sheet(evaluatedRows(input.rows) as any[][]);
  const csv = XLSX.utils.sheet_to_csv(ws);
  const file = await writeTextFile("spreadsheets", `${input.title}.csv`, csv, "utf8");
  const id = officeDocumentRepository.create({
    title: input.title,
    kind: "spreadsheet",
    mime: "text/csv",
    path: file.path,
    extension: "csv",
    folder_id: input.folderId ?? null,
    size_bytes: file.size,
    source_kind: "office",
    metadata: { engine: "sheetjs", formulaEngine: "whitelisted-local-subset" },
  });
  documentVersionRepository.create(id, 1, file.path, file.size, "Initial CSV");
  const spreadsheetId = spreadsheetRepository.ensure(id, file.path, { engine: "sheetjs", formulaEngine: "none" });
  const data = await writeTextFile("spreadsheets", `${input.title}-sheet-1.json`, JSON.stringify(input.rows), "utf8");
  spreadsheetRepository.saveSheet(spreadsheetId, "Sheet1", 0, data.path);
  return id;
};

export const exportWorkbookAsCsv = async (documentId: string): Promise<{ id: string; path: string; title: string }> => {
  const { document, sheets } = await readWorkbookDocument(documentId);
  const sheet = sheets[0] ?? { name: "Sheet1", rows: [] };
  const ws = XLSX.utils.aoa_to_sheet(evaluatedRows(sheet.rows) as any[][]);
  const title = `${String(document.title)} — CSV`;
  const file = await writeTextFile("exports", `${title}.csv`, XLSX.utils.sheet_to_csv(ws), "utf8");
  const id = officeDocumentRepository.create({
    title,
    kind: "spreadsheet",
    mime: "text/csv",
    path: file.path,
    extension: "csv",
    size_bytes: file.size,
    source_kind: "csv_export",
    source_id: documentId,
    metadata: { engine: "sheetjs" },
  });
  return { id, path: file.path, title };
};

export type WorkbookInsight = {
  label: string;
  value: string;
};

/** Deterministic local insights; AI interpretation is an explicit separate action. */
export const describeWorkbookInsights = (sheets: SheetData[]): WorkbookInsight[] => {
  const insights: WorkbookInsight[] = [];
  for (const sheet of sheets) {
    const rows = sheet.rows.filter((row) => row.some((cell) => cell !== null && cell !== ""));
    insights.push({ label: `${sheet.name}: populated rows`, value: String(Math.max(0, rows.length - 1)) });
    const columnCount = rows.reduce((max, row) => Math.max(max, row.length), 0);
    insights.push({ label: `${sheet.name}: columns`, value: String(columnCount) });
    for (let column = 0; column < Math.min(columnCount, 12); column += 1) {
      const values = rows.slice(1).map((row) => row[column]).filter((value): value is number => typeof value === "number" && Number.isFinite(value));
      if (values.length === 0) continue;
      const sum = values.reduce((total, value) => total + value, 0);
      const average = sum / values.length;
      insights.push({
        label: `${sheet.name}: column ${column + 1}`,
        value: `sum ${sum.toFixed(2)} • avg ${average.toFixed(2)} • min ${Math.min(...values).toFixed(2)} • max ${Math.max(...values).toFixed(2)}`,
      });
    }
  }
  return insights;
};
