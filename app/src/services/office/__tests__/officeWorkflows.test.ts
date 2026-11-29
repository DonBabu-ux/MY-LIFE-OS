/*
 * MyLifeOS — Office workflow tests
 * Copyright (c) 2026 Don Babu. DO NOT remove or modify this notice.
 */

jest.mock("../../../db/repositories/officeRepositories", () => ({
  aiDocumentJobRepository: {
    create: jest.fn(() => "job-1"),
    update: jest.fn(),
    list: jest.fn(() => []),
  },
  officeDocumentRepository: {
    get: jest.fn(() => null),
    create: jest.fn(() => "doc-1"),
  },
  translationJobRepository: {
    create: jest.fn(() => "translation-1"),
    update: jest.fn(),
    list: jest.fn(() => []),
  },
}));

jest.mock("../../ai/orchestrator", () => ({
  runTextTask: jest.fn(async () => ({ jobId: "ai-1", output: "Sourced output", savedRef: "ref-1" })),
}));

jest.mock("../../ai/nativeBridge", () => ({
  mlKitOcr: {
    availability: jest.fn(async () => ({ available: false, reason: "OCR unavailable in test" })),
    recognize: jest.fn(async () => ""),
  },
}));

jest.mock("../documentChatService", () => ({
  extractDocumentText: jest.fn(async () => [{ pageNumber: 1, text: "Local PDF text" }]),
  chatWithDocument: jest.fn(async () => ({
    answer: "Grounded answer",
    sources: [{ documentTitle: "Paper", pageNumber: 1, chunkIndex: 0, excerpt: "Local PDF text" }],
  })),
}));

jest.mock("../documentService", () => ({
  createTextDocument: jest.fn(async (input: { title: string }) => `doc-${input.title.length}`),
  createDocxDocument: jest.fn(async (input: { title: string }) => `docx-${input.title.length}`),
}));

jest.mock("../officeDocumentService", () => ({
  importExternalFile: jest.fn(async () => "scan-1"),
}));

jest.mock("../presentationService", () => ({
  createPresentationFromOutline: jest.fn(async () => "presentation-1"),
}));

jest.mock("../spreadsheetService", () => ({
  readWorkbookDocument: jest.fn(async () => ({ document: { title: "Budget" }, sheets: [[]] })),
  describeWorkbookInsights: jest.fn(() => [{ label: "Total", value: "42" }]),
}));

import { runTextTask } from "../../ai/orchestrator";
import { mlKitOcr } from "../../ai/nativeBridge";
import { createTextDocument } from "../documentService";
import {
  runLectureWorkflow,
  runPdfResearchWorkflow,
  runScanToDocumentWorkflow,
  runSpreadsheetInsightsWorkflow,
} from "../workflowService";
import { translateText } from "../translationService";

const repositories: any = jest.requireMock("../../../db/repositories/officeRepositories");

describe("office workflows", () => {
  beforeEach(() => jest.clearAllMocks());

  it("keeps the lecture transcript and saves every requested study output", async () => {
    const result = await runLectureWorkflow({ title: "Biology", transcript: "Only sourced lesson text." });

    expect(result.originalId).toBeTruthy();
    expect(result.outputs).toHaveLength(8);
    expect(runTextTask).toHaveBeenCalledTimes(8);
    expect(createTextDocument).toHaveBeenCalledWith(expect.objectContaining({
      title: "Biology — transcript",
      content: "Only sourced lesson text.",
    }));
    expect(repositories.aiDocumentJobRepository.update).toHaveBeenCalledWith(
      "job-1",
      expect.objectContaining({ status: "completed", progress: 100 }),
    );
  });

  it("uses local statistics without inventing an AI explanation when not requested", async () => {
    const result = await runSpreadsheetInsightsWorkflow({ documentId: "sheet-1", explain: false });

    expect(result.stats).toBe("Total: 42");
    expect(result.explanation).toBeUndefined();
    expect(runTextTask).not.toHaveBeenCalled();
    expect(createTextDocument).toHaveBeenCalledWith(expect.objectContaining({
      title: "Budget — insights",
      content: "Total: 42",
    }));
  });

  it("records translation as a local job and saves the output", async () => {
    const result = await translateText({ text: "Hello", targetLanguage: "Swahili" });

    expect(result.text).toBe("Sourced output");
    expect(runTextTask).toHaveBeenCalledWith("translate", expect.stringContaining("Swahili"), expect.any(Object));
    expect(repositories.translationJobRepository.update).toHaveBeenCalledWith(
      "translation-1",
      expect.objectContaining({ status: "completed", output_ref: result.documentId }),
    );
  });

  it("returns grounded PDF sources without fabricating citations", async () => {
    const result = await runPdfResearchWorkflow("pdf-1", "What does it say?");

    expect(result.answer).toBe("Grounded answer");
    expect(result.sources[0]).toMatchObject({ documentTitle: "Paper", excerpt: "Local PDF text" });
  });

  it("refuses to invent OCR text when the native OCR engine is unavailable", async () => {
    await expect(runScanToDocumentWorkflow({ sourcePath: "/scan.jpg", name: "scan.jpg" }))
      .rejects.toThrow("OCR unavailable in test");
    expect(mlKitOcr.availability).toHaveBeenCalled();
    expect(repositories.officeDocumentRepository.create).not.toHaveBeenCalled();
  });
});
