import { Document, HeadingLevel, Packer, Paragraph, TextRun } from "docx";
import { officeDocumentRepository, documentVersionRepository } from "../../db/repositories/officeRepositories";
import { ensureOfficeStorage, readTextFile, writeTextFile } from "./officeStorage";

export type SimpleDocSection = { heading?: string; body: string };

const toParagraphs = (sections: SimpleDocSection[]): Paragraph[] => {
  const out: Paragraph[] = [];
  for (const section of sections) {
    if (section.heading?.trim()) {
      out.push(new Paragraph({ text: section.heading.trim(), heading: HeadingLevel.HEADING_2 }));
    }
    const lines = section.body.replace(/\r\n/g, "\n").split("\n");
    for (const line of lines) {
      out.push(new Paragraph({ children: [new TextRun(line)] }));
    }
    out.push(new Paragraph({ children: [new TextRun("")] }));
  }
  return out.length ? out : [new Paragraph("")];
};

export const createDocxDocument = async (input: {
  title: string;
  sections: SimpleDocSection[];
  folderId?: string | null;
  sourceKind?: string;
  sourceId?: string;
}): Promise<string> => {
  await ensureOfficeStorage();
  const doc = new Document({
    sections: [{ properties: {}, children: [new Paragraph({ text: input.title, heading: HeadingLevel.TITLE }), ...toParagraphs(input.sections)] }],
  });
  const base64 = await Packer.toBase64String(doc);
  const file = await writeTextFile("documents", `${input.title}.docx`, base64, "base64");
  const id = officeDocumentRepository.create({
    title: input.title,
    kind: "document",
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    path: file.path,
    extension: "docx",
    folder_id: input.folderId ?? null,
    size_bytes: file.size,
    source_kind: input.sourceKind ?? "office",
    source_id: input.sourceId ?? null,
    metadata: { engine: "docx-js", compatibility: "generated-docx" },
  });
  documentVersionRepository.create(id, 1, file.path, file.size, "Initial generated version");
  return id;
};

export const createTextDocument = async (input: {
  title: string;
  content: string;
  extension?: "txt" | "md" | "html";
  kind?: "document" | "transcript" | "ai_generated";
  mime?: string;
  folderId?: string | null;
  sourceKind?: string;
  sourceId?: string;
}): Promise<string> => {
  await ensureOfficeStorage();
  const ext = input.extension ?? "txt";
  const mime = input.mime ?? (ext === "html" ? "text/html" : ext === "md" ? "text/markdown" : "text/plain");
  const file = await writeTextFile("documents", `${input.title}.${ext}`, input.content, "utf8");
  const id = officeDocumentRepository.create({
    title: input.title,
    kind: input.kind ?? "document",
    mime,
    path: file.path,
    extension: ext,
    folder_id: input.folderId ?? null,
    size_bytes: file.size,
    source_kind: input.sourceKind ?? "office",
    source_id: input.sourceId ?? null,
    metadata: { engine: "text" },
  });
  documentVersionRepository.create(id, 1, file.path, file.size, "Initial version");
  return id;
};

export const readOfficeText = async (path: string): Promise<string> => readTextFile(path);
