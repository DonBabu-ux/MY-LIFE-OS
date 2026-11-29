import mammoth from "mammoth";
import RNFS from "react-native-fs";
import { createTextDocument } from "./documentService";

export const importDocxAsTextDocument = async (input: { sourcePath: string; title: string }): Promise<string> => {
  const base64 = await RNFS.readFile(input.sourcePath, "base64");
  const binary = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const result = await mammoth.extractRawText({ arrayBuffer: binary.buffer });
  const text = (result.value || "").trim();
  return createTextDocument({
    title: input.title,
    content: text || "[No extractable text found in DOCX]",
    extension: "txt",
    kind: "document",
    sourceKind: "docx_import",
    mime: "text/plain",
  });
};
