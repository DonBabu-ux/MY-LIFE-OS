import RNFS from "react-native-fs";
import { officeDocumentRepository } from "../../db/repositories/officeRepositories";
import { ensureOfficeStorage, copyIntoOffice, sanitizeFileName, uniquePath, OFFICE_DIRS } from "./officeStorage";

const EXT_KIND: Record<string, { kind: "document" | "spreadsheet" | "presentation" | "pdf" | "image" | "audio" | "transcript"; mime: string }> = {
  pdf: { kind: "pdf", mime: "application/pdf" },
  docx: { kind: "document", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
  doc: { kind: "document", mime: "application/msword" },
  rtf: { kind: "document", mime: "application/rtf" },
  txt: { kind: "document", mime: "text/plain" },
  md: { kind: "document", mime: "text/markdown" },
  html: { kind: "document", mime: "text/html" },
  xlsx: { kind: "spreadsheet", mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
  xls: { kind: "spreadsheet", mime: "application/vnd.ms-excel" },
  csv: { kind: "spreadsheet", mime: "text/csv" },
  pptx: { kind: "presentation", mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation" },
  png: { kind: "image", mime: "image/png" },
  svg: { kind: "image", mime: "image/svg+xml" },
  jpg: { kind: "image", mime: "image/jpeg" },
  jpeg: { kind: "image", mime: "image/jpeg" },
  webp: { kind: "image", mime: "image/webp" },
  m4a: { kind: "audio", mime: "audio/mp4" },
  mp3: { kind: "audio", mime: "audio/mpeg" },
  wav: { kind: "audio", mime: "audio/wav" },
};

const dirForKind = (kind: string): "documents" | "spreadsheets" | "presentations" | "pdfs" | "images" | "imports" => {
  if (kind === "spreadsheet") return "spreadsheets";
  if (kind === "presentation") return "presentations";
  if (kind === "pdf") return "pdfs";
  if (kind === "image") return "images";
  if (kind === "document" || kind === "transcript") return "documents";
  return "imports";
};

export const importExternalFile = async (input: {
  sourcePath: string;
  name: string;
  title?: string;
}): Promise<string> => {
  await ensureOfficeStorage();
  const ext = input.name.includes(".") ? input.name.split(".").pop()!.toLowerCase() : "";
  const mapped = EXT_KIND[ext] ?? { kind: "document" as const, mime: "application/octet-stream" };
  const dir = dirForKind(mapped.kind);
  const file = await copyIntoOffice(dir, input.sourcePath, input.name);
  return officeDocumentRepository.create({
    title: input.title ?? input.name.replace(/\.[^.]+$/, ""),
    kind: mapped.kind,
    mime: mapped.mime,
    path: file.path,
    extension: ext || null,
    size_bytes: file.size,
    source_kind: "import",
    metadata: { importedName: input.name },
  });
};

export const duplicateOfficeDocument = async (id: string): Promise<string | null> => {
  const row = officeDocumentRepository.get(id);
  if (!row) return null;
  await ensureOfficeStorage();
  const ext = String(row.extension || row.path?.split(".").pop() || "").toLowerCase();
  const dir = dirForKind(String(row.kind));
  const name = `${sanitizeFileName(String(row.title || "Copy"))}-copy${ext ? `.${ext}` : ""}`;
  const dest = await uniquePath(OFFICE_DIRS[dir], name);
  await RNFS.copyFile(String(row.path), dest);
  const stat = await RNFS.stat(dest);
  return officeDocumentRepository.create({
    title: `${String(row.title || "Untitled")} copy`,
    kind: row.kind,
    mime: String(row.mime || "application/octet-stream"),
    path: dest,
    extension: ext || null,
    size_bytes: Number(stat.size ?? row.size_bytes ?? 0),
    page_count: Number(row.page_count ?? 0),
    source_kind: "duplicate",
    source_id: String(row.id),
    metadata: { duplicatedFrom: row.id },
  });
};

export const deleteOfficeDocument = async (id: string): Promise<void> => {
  const row = officeDocumentRepository.get(id);
  if (row?.path) {
    try { if (await RNFS.exists(String(row.path))) await RNFS.unlink(String(row.path)); } catch { /* keep metadata cleanup */ }
  }
  officeDocumentRepository.remove(id);
};

export const createGeneratedPdfRecord = async (input: {
  title: string;
  path: string;
  sizeBytes: number;
  pageCount?: number;
  sourceKind?: string;
  sourceId?: string | null;
}): Promise<string> =>
  officeDocumentRepository.create({
    title: input.title,
    kind: "pdf",
    mime: "application/pdf",
    path: input.path,
    extension: "pdf",
    size_bytes: input.sizeBytes,
    page_count: input.pageCount ?? 0,
    source_kind: input.sourceKind ?? "pdf",
    source_id: input.sourceId ?? null,
    metadata: { engine: "native-pdf" },
  });
