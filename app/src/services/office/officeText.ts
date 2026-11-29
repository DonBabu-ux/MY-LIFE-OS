import * as XLSX from "xlsx";

export type StructuredSection = { heading?: string; body: string };

/** Converts heading-marked text into editable DOCX sections; unknown lines stay body text. */
export const parseSections = (output: string): StructuredSection[] => {
  const sections: StructuredSection[] = [];
  let current: StructuredSection | null = null;
  for (const rawLine of output.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    if (/^#{1,6}\s+/.test(line)) {
      if (current) sections.push(current);
      current = { heading: line.replace(/^#{1,6}\s+/, ""), body: "" };
    } else if (current) {
      current.body += `${current.body ? "\n" : ""}${line}`;
    } else {
      current = { body: line };
    }
  }
  if (current) sections.push(current);
  return sections.length ? sections : [{ body: output }];
};

export const extractOfficeText = async (path: string, ext: string): Promise<string> => {
  const lower = ext.toLowerCase();
  if (lower === "txt" || lower === "md" || lower === "csv" || lower === "html") {
    const RNFS = (await import("react-native-fs")).default;
    const text = await RNFS.readFile(path, "utf8");
    if (lower === "html") return text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    return text;
  }
  if (lower === "xlsx" || lower === "xls") {
    const RNFS = (await import("react-native-fs")).default;
    const b64 = await RNFS.readFile(path, "base64");
    const wb = XLSX.read(b64, { type: "base64" });
    return wb.SheetNames.slice(0, 3).map((n) => {
      const ws = wb.Sheets[n];
      const rows = XLSX.utils.sheet_to_json(ws, { header: 1 }) as any[][];
      return `# ${n}\n` + rows.slice(0, 60).map((r) => r.join(" | ")).join("\n");
    }).join("\n\n");
  }
  return "";
};
