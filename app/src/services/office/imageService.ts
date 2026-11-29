import RNFS from "react-native-fs";
import { officeDocumentRepository, documentVersionRepository } from "../../db/repositories/officeRepositories";
import { nativeImageProvider } from "../ai/nativeBridge";
import { AiUnavailableError } from "../ai/types";
import { ensureOfficeStorage, OFFICE_DIRS, sanitizeFileName, uniquePath } from "./officeStorage";

export type ImageEditOptions = {
  rotation: number;
  cropSquare: boolean;
  scale: number;
  effect: "none" | "grayscale" | "sepia";
  brightness: number;
  contrast: number;
  quality: number;
};

export const DEFAULT_IMAGE_EDIT: ImageEditOptions = {
  rotation: 0,
  cropSquare: false,
  scale: 1,
  effect: "none",
  brightness: 0,
  contrast: 1,
  quality: 88,
};

/**
 * Uses the native bitmap editor only. No model is loaded and nothing leaves the
 * device. Visual effects are deterministic and easy to verify offline.
 */
export const editLocalImage = async (input: {
  sourcePath: string;
  title: string;
  options?: Partial<ImageEditOptions>;
}): Promise<{ id: string; path: string; sizeBytes: number }> => {
  const capability = await nativeImageProvider.availability();
  if (!capability.available) {
    throw new AiUnavailableError("model", capability.reason ?? "Native image editing is unavailable");
  }
  await ensureOfficeStorage();
  const options = { ...DEFAULT_IMAGE_EDIT, ...(input.options ?? {}) };
  const safeTitle = sanitizeFileName(input.title || "Edited image").replace(/\.[^.]+$/, "");
  const outputPath = await uniquePath(OFFICE_DIRS.images, `${safeTitle}-edited.jpg`);
  const path = await nativeImageProvider.edit(input.sourcePath, outputPath, options);
  const stat = await RNFS.stat(path);
  const sizeBytes = Number(stat.size ?? 0);
  const id = officeDocumentRepository.create({
    title: `${safeTitle} — edited`,
    kind: "image",
    mime: "image/jpeg",
    path,
    extension: "jpg",
    size_bytes: sizeBytes,
    source_kind: "image_editor",
    metadata: { engine: "native-bitmap", editOptions: options },
  });
  documentVersionRepository.create(id, 1, path, sizeBytes, "Native local image edit");
  return { id, path, sizeBytes };
};
