import {
  officeDocumentRepository,
  pdfAnnotationRepository,
  pdfSignatureRepository,
  type OfficeRow,
} from "../../db/repositories/officeRepositories";
import {
  deletePdfPages,
  extractPdfPages,
  makePdfSearchable,
  reorderPdfPages,
  rotatePdfPages,
  stampPdfWithText,
  type PdfTextStamp,
} from "../ai/orchestrator";
import { importExternalFile } from "./officeDocumentService";
import { createTextDocument } from "./documentService";

export type PdfStampInput = PdfTextStamp & {
  label: string;
  fieldName?: string;
  signatureSigner?: string;
};

export const listStudioPdfs = (limit = 100): OfficeRow[] =>
  officeDocumentRepository.listByKind("pdf", limit).filter((row) => String(row.extension ?? "").toLowerCase() === "pdf");

export const importPdfForStudio = async (sourcePath: string, name: string): Promise<string> =>
  importExternalFile({ sourcePath, name });

export const loadPdfForStudio = async (id: string): Promise<{
  document: OfficeRow;
  pages: string[];
  annotations: OfficeRow[];
  signatures: OfficeRow[];
}> => {
  const document = officeDocumentRepository.get(id);
  if (!document) throw new Error("PDF not found");
  const pages = await extractPdfPages(String(document.path));
  return {
    document,
    pages: pages.length ? pages : ["No embedded text found. Use OCR text to create a searchable layer."],
    annotations: pdfAnnotationRepository.list(id),
    signatures: pdfSignatureRepository.list(id),
  };
};

/**
 * Writes visible text ink into a derived PDF. Form values and visual signatures
 * are recorded as annotations only; no cryptographic signature is claimed.
 */
export const annotatePdf = async (
  documentId: string,
  stamps: PdfStampInput[],
): Promise<{ id: string; path: string; sizeBytes: number }> => {
  const document = officeDocumentRepository.get(documentId);
  if (!document) throw new Error("PDF not found");
  if (stamps.length === 0) throw new Error("Add at least one annotation first");

  const nativeStamps: PdfTextStamp[] = stamps.map((stamp) => ({
    page: stamp.page,
    x: stamp.x,
    y: stamp.y,
    width: stamp.width,
    height: stamp.height,
    text: stamp.text,
    fontSize: stamp.fontSize,
  }));
  const result = await stampPdfWithText(String(document.path), nativeStamps, {
    title: `${String(document.title)} — annotated`,
    sourceKind: "pdf_studio",
    sourceId: documentId,
  });

  for (const stamp of stamps) {
    if (stamp.signatureSigner) {
      pdfSignatureRepository.save({
        document_id: result.id,
        page_number: stamp.page,
        kind: "visual",
        rect: JSON.stringify([stamp.x, stamp.y, stamp.width, stamp.height]),
        signer: stamp.signatureSigner,
        verification_status: "not_verified",
      });
    } else {
      pdfAnnotationRepository.save({
        document_id: result.id,
        page_number: stamp.page,
        type: stamp.fieldName ? "form_field" : "text",
        rect: JSON.stringify([stamp.x, stamp.y, stamp.width, stamp.height]),
        content: stamp.text,
        field_name: stamp.fieldName ?? null,
        field_value: stamp.fieldName ? stamp.text : null,
        author: stamp.label || "MyLifeOS",
      });
    }
  }
  return result;
};

export const applyPdfPageOperation = async (
  documentId: string,
  operation: { kind: "reorder"; order: number[] } | { kind: "delete"; pages: number[] } | { kind: "rotate"; pages: number[]; degrees: number },
): Promise<{ id: string; path: string; sizeBytes: number }> => {
  const document = officeDocumentRepository.get(documentId);
  if (!document) throw new Error("PDF not found");
  const path = String(document.path);
  const options = { title: `${String(document.title)} — edited`, sourceId: documentId };
  if (operation.kind === "reorder") return reorderPdfPages(path, operation.order, options);
  if (operation.kind === "delete") return deletePdfPages(path, operation.pages, options);
  return rotatePdfPages(path, operation.pages, operation.degrees, options);
};

export const createSearchablePdf = async (
  documentId: string,
  ocrPages: string[],
): Promise<{ id: string; path: string; sizeBytes: number; pagesUpdated: number }> => {
  const document = officeDocumentRepository.get(documentId);
  if (!document) throw new Error("PDF not found");
  return makePdfSearchable(String(document.path), ocrPages, {
    title: `${String(document.title)} — searchable`,
    sourceId: documentId,
  });
};

export const exportPdfText = async (documentId: string): Promise<string> => {
  const document = officeDocumentRepository.get(documentId);
  if (!document) throw new Error("PDF not found");
  const pages = await extractPdfPages(String(document.path));
  return pages.map((page, index) => `--- Page ${index + 1} ---\n${page}`).join("\n\n");
};

export const savePdfTextAsDocument = async (documentId: string, title?: string): Promise<string> => {
  const document = officeDocumentRepository.get(documentId);
  if (!document) throw new Error("PDF not found");
  const text = await exportPdfText(documentId);
  return createTextDocument({
    title: title ?? `${String(document.title)} — text`,
    content: text,
    extension: "txt",
    kind: "document",
    sourceKind: "pdf_extract",
    sourceId: documentId,
  });
};
