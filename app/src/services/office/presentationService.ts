import PptxGenJS from "pptxgenjs";
import {
  officeDocumentRepository,
  documentVersionRepository,
  presentationRepository,
} from "../../db/repositories/officeRepositories";
import { ensureOfficeStorage, writeTextFile } from "./officeStorage";

export type SlideInput = {
  title: string;
  bullets?: string[];
  notes?: string;
};

export type PresentationTheme = "default" | "professional" | "academic" | "minimal";

const THEME_COLORS: Record<PresentationTheme, { title: string; body: string; background?: string }> = {
  default: { title: "1F2937", body: "374151" },
  professional: { title: "0F172A", body: "334155" },
  academic: { title: "1E3A5F", body: "475569" },
  minimal: { title: "111827", body: "4B5563" },
};

const buildPresentationFile = async (
  title: string,
  slides: SlideInput[],
  theme: PresentationTheme,
): Promise<{ path: string; size: number }> => {
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = "MyLifeOS";
  pptx.title = title;
  const colors = THEME_COLORS[theme] ?? THEME_COLORS.default;

  for (const slideInput of slides) {
    const slide = pptx.addSlide();
    slide.background = { color: "FFFFFF" };
    slide.addText(slideInput.title, {
      x: 0.5,
      y: 0.4,
      w: 12,
      h: 0.8,
      fontSize: 28,
      bold: true,
      color: colors.title,
    });
    const bullets = (slideInput.bullets ?? []).filter(Boolean);
    if (bullets.length) {
      slide.addText(bullets.map((bullet) => ({ text: bullet, options: { bullet: true, breakLine: true } })) as any, {
        x: 0.8,
        y: 1.5,
        w: 11.5,
        h: 4.8,
        fontSize: 18,
        color: colors.body,
      });
    }
    if (slideInput.notes) slide.addNotes(slideInput.notes);
  }

  const base64 = (await pptx.write({ outputType: "base64" })) as string;
  return writeTextFile("presentations", `${title}.pptx`, base64, "base64");
};

const persistPresentation = async (
  input: {
    title: string;
    slides: SlideInput[];
    folderId?: string | null;
    sourceKind?: string;
    sourceId?: string;
    theme?: PresentationTheme;
  },
  existingId?: string,
): Promise<string> => {
  await ensureOfficeStorage();
  const theme = input.theme ?? "default";
  const file = await buildPresentationFile(input.title, input.slides, theme);
  let id = existingId ?? "";

  if (existingId) {
    const row = officeDocumentRepository.get(existingId);
    if (!row) throw new Error("Presentation not found");
    const versions = documentVersionRepository.list(existingId);
    const nextVersion = Number(versions[0]?.version_number ?? 0) + 1;
    officeDocumentRepository.update(existingId, {
      title: input.title,
      path: file.path,
      size_bytes: file.size,
      page_count: input.slides.length,
      metadata: {
        engine: "pptxgenjs",
        theme,
        slideCount: input.slides.length,
      },
    });
    documentVersionRepository.create(existingId, nextVersion, file.path, file.size, "Edited in MySlides");
  } else {
    id = officeDocumentRepository.create({
      title: input.title,
      kind: "presentation",
      mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      path: file.path,
      extension: "pptx",
      folder_id: input.folderId ?? null,
      size_bytes: file.size,
      page_count: input.slides.length,
      source_kind: input.sourceKind ?? "office",
      source_id: input.sourceId ?? null,
      metadata: { engine: "pptxgenjs", theme, slideCount: input.slides.length },
    });
    documentVersionRepository.create(id, 1, file.path, file.size, "Initial presentation");
  }

  const presentationId = presentationRepository.ensure(id, file.path, input.slides.length, theme);
  presentationRepository.saveSlides(
    presentationId,
    input.slides.map((slide, index) => ({
      position: index,
      title: slide.title,
      bullets: slide.bullets ?? [],
      notes: slide.notes,
    })),
  );
  return id;
};

export const createPresentationDocument = async (input: {
  title: string;
  slides: SlideInput[];
  folderId?: string | null;
  sourceKind?: string;
  sourceId?: string;
  theme?: PresentationTheme;
}): Promise<string> => persistPresentation(input);

/** Regenerates a real PPTX and replaces editable slide metadata for the app. */
export const updatePresentationDocument = async (
  id: string,
  input: { title: string; slides: SlideInput[]; theme?: PresentationTheme },
): Promise<void> => {
  await persistPresentation(input, id);
};

/** Used by Workflow E: text/AI outline to genuinely editable slides. */
export const createPresentationFromOutline = async (input: {
  title: string;
  outline: string;
  sourceKind?: string;
  sourceId?: string;
}): Promise<string> => {
  const blocks = input.outline.split(/\n\s*\n/).map((block) => block.trim()).filter(Boolean);
  const slides: SlideInput[] = blocks.map((block) => {
    const lines = block.split(/\r?\n/).map((line) => line.replace(/^\s*(?:[-*]|\d+[.)])\s*/, "").trim()).filter(Boolean);
    return { title: lines[0] || "Slide", bullets: lines.slice(1, 8) };
  });
  return persistPresentation({
    title: input.title,
    slides: slides.length ? slides : [{ title: input.title, bullets: [] }],
    sourceKind: input.sourceKind ?? "workflow",
    sourceId: input.sourceId ?? undefined,
    theme: "professional",
  });
};
