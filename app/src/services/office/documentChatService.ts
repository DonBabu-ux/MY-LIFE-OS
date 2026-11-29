import RNFS from "react-native-fs";
import * as XLSX from "xlsx";
import mammoth from "mammoth";
import {
  officeDocumentRepository,
  documentEmbeddingRepository,
  aiDocumentJobRepository,
} from "../../db/repositories/officeRepositories";
import { extractPdfPages, runTextTask } from "../ai/orchestrator";

export type DocumentChunk = {
  chunkIndex: number;
  pageNumber: number | null;
  sourceRef: string;
  content: string;
};

export type DocumentSource = {
  documentTitle: string;
  pageNumber: number | null;
  chunkIndex: number;
  excerpt: string;
};

const CHUNK_SIZE = 1800;
const OVERLAP = 200;
const STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "are", "was", "were", "what",
  "when", "where", "which", "who", "how", "why", "does", "did", "can", "could",
  "should", "would", "about", "into", "your", "our", "their", "have", "has", "had",
]);

const stripHtml = (text: string): string =>
  text.replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const chunkText = (text: string): Array<{ content: string }> => {
  const clean = text.replace(/\r\n/g, "\n").trim();
  if (!clean) return [];
  if (clean.length <= CHUNK_SIZE) return [{ content: clean }];
  const chunks: Array<{ content: string }> = [];
  let start = 0;
  while (start < clean.length) {
    const end = Math.min(start + CHUNK_SIZE, clean.length);
    chunks.push({ content: clean.slice(start, end) });
    if (end >= clean.length) break;
    start = Math.max(start + 1, end - OVERLAP);
  }
  return chunks;
};

const readDocxText = async (path: string): Promise<string> => {
  const base64 = await RNFS.readFile(path, "base64");
  const binary = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const result = await mammoth.extractRawText({ arrayBuffer: binary.buffer });
  return String(result.value ?? "");
};

const readWorkbookText = async (path: string): Promise<string> => {
  const base64 = await RNFS.readFile(path, "base64");
  const workbook = XLSX.read(base64, { type: "base64" });
  return workbook.SheetNames.map((name) => {
    const rows = XLSX.utils.sheet_to_json(workbook.Sheets[name], { header: 1 }) as unknown[][];
    return `# Sheet: ${name}\n${rows.slice(0, 120).map((row) => row.map((cell) => String(cell ?? "")).join(" | ")).join("\n")}`;
  }).join("\n\n");
};

/** Extracts text from supported local files. Empty text is reported, never invented. */
export const extractDocumentText = async (documentId: string): Promise<Array<{ pageNumber: number | null; text: string }>> => {
  const doc = officeDocumentRepository.get(documentId);
  if (!doc) throw new Error("Document not found");
  const path = String(doc.path ?? "");
  const ext = String(doc.extension ?? path.split(".").pop() ?? "").toLowerCase();

  if (ext === "pdf") {
    const pages = await extractPdfPages(path);
    return pages.map((text, index) => ({ pageNumber: index + 1, text }));
  }
  if (ext === "docx") {
    return [{ pageNumber: null, text: await readDocxText(path) }];
  }
  if (ext === "xlsx" || ext === "xls") {
    return [{ pageNumber: null, text: await readWorkbookText(path) }];
  }
  if (ext === "html") {
    return [{ pageNumber: null, text: stripHtml(await RNFS.readFile(path, "utf8")) }];
  }
  if (["txt", "md", "csv", "json"].includes(ext)) {
    return [{ pageNumber: null, text: await RNFS.readFile(path, "utf8") }];
  }
  throw new Error(`Text extraction is not available for .${ext || "unknown"} files`);
};

/** Builds a local lexical index. No embedding model is downloaded or loaded. */
export const indexDocumentForChat = async (documentId: string): Promise<number> => {
  const pages = await extractDocumentText(documentId);
  const doc = officeDocumentRepository.get(documentId);
  const chunks: DocumentChunk[] = [];
  for (const page of pages) {
    for (const piece of chunkText(page.text)) {
      chunks.push({
        chunkIndex: chunks.length,
        pageNumber: page.pageNumber,
        sourceRef: page.pageNumber ? `page:${page.pageNumber}` : String(doc?.path ?? "document"),
        content: piece.content,
      });
    }
  }
  documentEmbeddingRepository.replace(documentId, chunks);
  return chunks.length;
};

const tokenize = (value: string): string[] =>
  value.toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 3 && !STOP_WORDS.has(token));

const scoreChunk = (chunk: string, query: string): number => {
  const terms = tokenize(query);
  if (terms.length === 0) return 0;
  const lower = chunk.toLowerCase();
  let score = 0;
  for (const term of terms) {
    const matches = lower.split(term).length - 1;
    score += Math.min(matches, 3);
  }
  if (lower.includes(query.trim().toLowerCase())) score += 4;
  return score;
};

export const chatWithDocument = async (
  documentId: string,
  question: string,
): Promise<{ answer: string; sources: DocumentSource[]; jobId: string }> => {
  const doc = officeDocumentRepository.get(documentId);
  if (!doc) throw new Error("Document not found");
  const jobId = aiDocumentJobRepository.create({
    kind: "chat",
    documentId,
    mode: "local",
    prompt: question,
  });
  try {
    let chunks = documentEmbeddingRepository.list(documentId);
    if (chunks.length === 0) {
      await indexDocumentForChat(documentId);
      chunks = documentEmbeddingRepository.list(documentId);
    }
    const ranked = chunks
      .map((chunk) => ({
        chunk,
        score: scoreChunk(String(chunk.content ?? ""), question),
      }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);

    if (ranked.length === 0) {
      const answer = "I could not find a relevant passage in this document, so I will not guess an answer.";
      aiDocumentJobRepository.update(jobId, { status: "completed", progress: 100, output_ref: answer });
      return { answer, sources: [], jobId };
    }

    const sources: DocumentSource[] = ranked.map(({ chunk }) => ({
      documentTitle: String(doc.title),
      pageNumber: chunk.page_number ? Number(chunk.page_number) : null,
      chunkIndex: Number(chunk.chunk_index),
      excerpt: String(chunk.content ?? "").slice(0, 280),
    }));
    const context = ranked
      .map(({ chunk }, index) => {
        const ref = chunk.page_number ? `page ${chunk.page_number}` : "document";
        return `[Source ${index + 1} — ${String(doc.title)}, ${ref}]\n${String(chunk.content ?? "")}`;
      })
      .join("\n\n");
    const prompt = `Question: ${question}\n\nAnswer only from the following passages. Cite source numbers when used. If the passages do not answer the question, say so.\n\n${context}`;
    const result = await runTextTask("document_analysis", prompt, {
      sourceKind: "office_document",
      sourceId: documentId,
    });
    aiDocumentJobRepository.update(jobId, {
      status: "completed",
      progress: 100,
      output_ref: result.savedRef,
    });
    return { answer: result.output, sources, jobId };
  } catch (error) {
    aiDocumentJobRepository.update(jobId, {
      status: "failed",
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
};
