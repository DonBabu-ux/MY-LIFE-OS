import RNFS from "react-native-fs";

export const OFFICE_ROOT = `${RNFS.DocumentDirectoryPath}/office`;
export const OFFICE_DIRS = {
  documents: `${OFFICE_ROOT}/documents`,
  spreadsheets: `${OFFICE_ROOT}/spreadsheets`,
  presentations: `${OFFICE_ROOT}/presentations`,
  pdfs: `${OFFICE_ROOT}/pdfs`,
  images: `${OFFICE_ROOT}/images`,
  exports: `${OFFICE_ROOT}/exports`,
  imports: `${OFFICE_ROOT}/imports`,
  versions: `${OFFICE_ROOT}/versions`,
  temp: `${OFFICE_ROOT}/temp`,
} as const;

export type OfficeDir = keyof typeof OFFICE_DIRS;

export const ensureOfficeStorage = async (): Promise<void> => {
  await RNFS.mkdir(OFFICE_ROOT);
  await Promise.all(Object.values(OFFICE_DIRS).map((path) => RNFS.mkdir(path)));
};

export const sanitizeFileName = (name: string): string => {
  const cleaned = name.trim().replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, " ").slice(0, 120);
  return cleaned || "Untitled";
};

export const uniquePath = async (dir: string, fileName: string): Promise<string> => {
  const dot = fileName.lastIndexOf(".");
  const base = dot > 0 ? fileName.slice(0, dot) : fileName;
  const ext = dot > 0 ? fileName.slice(dot) : "";
  let candidate = `${dir}/${base}${ext}`;
  let index = 1;
  while (await RNFS.exists(candidate)) {
    candidate = `${dir}/${base}-${index}${ext}`;
    index += 1;
  }
  return candidate;
};

export const writeTextFile = async (
  dir: OfficeDir,
  fileName: string,
  content: string,
  encoding: "utf8" | "base64" = "utf8",
): Promise<{ path: string; size: number }> => {
  await ensureOfficeStorage();
  const path = await uniquePath(OFFICE_DIRS[dir], sanitizeFileName(fileName));
  await RNFS.writeFile(path, content, encoding);
  const stat = await RNFS.stat(path);
  return { path, size: Number(stat.size ?? 0) };
};

export const copyIntoOffice = async (
  dir: OfficeDir,
  sourcePath: string,
  fileName: string,
): Promise<{ path: string; size: number }> => {
  await ensureOfficeStorage();
  const path = await uniquePath(OFFICE_DIRS[dir], sanitizeFileName(fileName));
  await RNFS.copyFile(sourcePath, path);
  const stat = await RNFS.stat(path);
  return { path, size: Number(stat.size ?? 0) };
};

export const readTextFile = async (path: string): Promise<string> => RNFS.readFile(path, "utf8");

export const removeFileIfExists = async (path: string): Promise<void> => {
  if (await RNFS.exists(path)) await RNFS.unlink(path);
};
