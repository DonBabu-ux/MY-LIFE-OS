/*
 * MyLifeOS — Office service tests
 * Copyright (c) 2026 Don Babu. DO NOT remove or modify this notice.
 */

jest.mock("react-native-fs", () => ({
  __esModule: true,
  default: {
    DocumentDirectoryPath: "/docs",
    exists: jest.fn(async () => false),
    mkdir: jest.fn(async () => undefined),
    writeFile: jest.fn(async () => undefined),
    stat: jest.fn(async () => ({ size: 2048 })),
    readFile: jest.fn(async () => ""),
    copyFile: jest.fn(async () => undefined),
  },
}));

jest.mock("../../../db/repositories/officeRepositories", () => ({
  officeDocumentRepository: {
    create: jest.fn((input) => `doc-${input.title.length}-${input.kind}`),
    get: jest.fn(() => null),
    update: jest.fn(),
    list: jest.fn(() => []),
    listByKind: jest.fn(() => []),
  },
  documentVersionRepository: { create: jest.fn(), list: jest.fn(() => []) },
  documentFolderRepository: { list: jest.fn(() => []) },
  spreadsheetRepository: {
    ensure: jest.fn(() => "sheet-row"),
    clearSheets: jest.fn(),
    saveSheet: jest.fn(),
    get: jest.fn(() => null),
    listSheets: jest.fn(() => []),
  },
  presentationRepository: {
    ensure: jest.fn(() => "presentation-row"),
    saveSlides: jest.fn(),
    slidesForDocument: jest.fn(() => []),
  },
}));

import { evaluateWhitelistedFormula } from "../formulaService";
import { buildBarChartSvg } from "../chartService";
import { parseSections } from "../officeText";
import { createDocxDocument } from "../documentService";
import { createPresentationDocument } from "../presentationService";
import { createWorkbookDocument } from "../spreadsheetService";

const fs: any = jest.requireMock("react-native-fs").default;
const repositories: any = jest.requireMock("../../../db/repositories/officeRepositories");

describe("office services", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    fs.exists.mockResolvedValue(false);
    fs.stat.mockResolvedValue({ size: 2048 });
  });

  it("supports only the documented offline formula subset", () => {
    const rows = [["Name", "Value"], ["A", 10], ["B", "20"], ["C", 30]];
    expect(evaluateWhitelistedFormula("=SUM(B2:B4)", rows)).toEqual({ supported: true, value: 60 });
    expect(evaluateWhitelistedFormula("=AVERAGE(B2:B4)", rows)).toEqual({ supported: true, value: 20 });
    expect(evaluateWhitelistedFormula("=MIN(B2:B4)", rows)).toEqual({ supported: true, value: 10 });
    expect(evaluateWhitelistedFormula("=MAX(B2:B4)", rows)).toEqual({ supported: true, value: 30 });
    expect(evaluateWhitelistedFormula("=COUNT(B2:B4)", rows)).toEqual({ supported: true, value: 3 });
    expect(evaluateWhitelistedFormula("=SUM(B2:B4)+1", rows).supported).toBe(false);
    expect(evaluateWhitelistedFormula("=VLOOKUP(B2:B4)", rows).supported).toBe(false);
  });

  it("escapes chart labels and parses structured AI sections", () => {
    const svg = buildBarChartSvg([1, 2], ["<script>", "A&B"], "Sales & costs");
    expect(svg).toContain("&lt;script&gt;");
    expect(svg).toContain("A&amp;B");
    expect(svg).not.toContain("<script>");
    expect(parseSections("## Summary\nOnly sourced facts.\n\n## Questions\nQ: one?")).toEqual([
      { heading: "Summary", body: "Only sourced facts." },
      { heading: "Questions", body: "Q: one?" },
    ]);
  });

  it("generates real DOCX, PPTX and XLSX payloads with honest metadata", async () => {
    await createDocxDocument({ title: "Report", sections: [{ heading: "Summary", body: "Local only." }] });
    await createPresentationDocument({ title: "Deck", slides: [{ title: "One", bullets: ["Fact"], notes: "Note" }] });
    await createWorkbookDocument({
      title: "Budget",
      sheets: [{ name: "Sheet1", rows: [["Item", "Amount"], ["A", 10], ["Total", "=SUM(B2:B2)"]] }],
    });

    expect(fs.writeFile.mock.calls.length).toBeGreaterThanOrEqual(3);
    const writes = fs.writeFile.mock.calls.map((call: any[]) => ({ path: String(call[0]), content: String(call[1]), encoding: String(call[2]) }));
    expect(writes.some((write) => write.path.endsWith(".docx") && write.encoding === "base64" && write.content.startsWith("UEsDB"))).toBe(true);
    expect(writes.some((write) => write.path.endsWith(".pptx") && write.encoding === "base64" && write.content.startsWith("UEsDB"))).toBe(true);
    expect(writes.some((write) => write.path.endsWith(".xlsx") && write.encoding === "base64" && write.content.startsWith("UEsDB"))).toBe(true);

    const created = repositories.officeDocumentRepository.create.mock.calls.map((call: any[]) => call[0]);
    expect(created).toEqual(expect.arrayContaining([
      expect.objectContaining({ title: "Report", extension: "docx", metadata: expect.objectContaining({ engine: "docx-js" }) }),
      expect.objectContaining({ title: "Deck", extension: "pptx", metadata: expect.objectContaining({ engine: "pptxgenjs" }) }),
      expect.objectContaining({
        title: "Budget",
        extension: "xlsx",
        metadata: expect.objectContaining({ engine: "sheetjs", formulaEngine: "whitelisted-local-subset" }),
      }),
    ]));
    expect(repositories.presentationRepository.saveSlides).toHaveBeenCalled();
    expect(repositories.spreadsheetRepository.saveSheet).toHaveBeenCalled();
  });
});
