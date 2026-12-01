/*
 * MyLifeOS — AI orchestrator tests
 * Copyright (c) 2026 Don Babu. DO NOT remove or modify this notice.
 */

jest.mock("react-native", () => ({
  AppState: {
    currentState: "active",
    addEventListener: jest.fn(() => ({ remove: jest.fn() })),
  },
}));

jest.mock("react-native-fs", () => ({
  __esModule: true,
  default: {
    DocumentDirectoryPath: "/docs",
    exists: jest.fn(),
    readFile: jest.fn(),
    readDir: jest.fn(),
    mkdir: jest.fn(),
  },
}));

jest.mock("../../../db/repositories/aiRepositories", () => ({
  aiJobRepository: { create: jest.fn(), update: jest.fn(), list: jest.fn(() => []) },
  aiModelRepository: { get: jest.fn(), upsert: jest.fn(), list: jest.fn(() => []) },
  aiSummaryRepository: { create: jest.fn(() => "summary-1"), list: jest.fn(() => []) },
  documentRepository: { create: jest.fn(), list: jest.fn(() => []), get: jest.fn() },
  documentPageRepository: { create: jest.fn(), list: jest.fn(() => []) },
  flashcardRepository: { create: jest.fn(), listForMaterial: jest.fn(() => []) },
  generatedPdfRepository: { create: jest.fn(), update: jest.fn(), list: jest.fn(() => []) },
  modelPreferenceRepository: { get: jest.fn(() => ""), set: jest.fn() },
  recordingRepository: { create: jest.fn(), update: jest.fn(), list: jest.fn(() => []), get: jest.fn() },
  recordingSegmentRepository: { create: jest.fn(), sync: jest.fn(), list: jest.fn(() => []) },
  studyMaterialRepository: { create: jest.fn(() => "material-1"), list: jest.fn(() => []) },
  transcriptRepository: { create: jest.fn(() => "transcript-1"), listForRecording: jest.fn(() => []), get: jest.fn() },
  transcriptSegmentRepository: { insertAll: jest.fn(), list: jest.fn(() => []) },
}));

jest.mock("../modelManager", () => ({
  getAiMode: jest.fn(() => "local"),
  getDefaultModel: jest.fn(() => null),
  listModels: jest.fn(() => []),
  seedKnownModels: jest.fn(),
}));

jest.mock("../cloudProviders", () => ({
  getConsentedProvider: jest.fn(() => null),
  probeCloudConnectivity: jest.fn(async () => true),
  createBackendCloudProvider: jest.fn(),
}));

jest.mock("../resourceManager", () => ({
  getResourceMode: jest.fn(() => "balanced"),
  getResourceSnapshot: jest.fn(async () => ({
    totalRamMb: 8192,
    appRamBudgetMb: 4096,
    freeStorageBytes: 64 * 1024 * 1024 * 1024,
    batteryLevel: 80,
    isCharging: false,
    lowPowerMode: false,
    thermalStatus: 0,
    cpuLoadPercent: null,
  })),
}));

jest.mock("../nativeBridge", () => ({
  configuredCloudProvider: { generate: jest.fn() },
  getAiDeviceStatus: jest.fn(async () => ({
    availableBytes: null,
    totalBytes: null,
    batteryLevel: null,
    isCharging: null,
    lowPowerMode: null,
    thermalStatus: null,
  })),
  litertLanguageModel: { load: jest.fn(), stream: jest.fn(), cancel: jest.fn(), unload: jest.fn() },
  mlKitOcr: { recognize: jest.fn() },
  mlKitScanner: { scan: jest.fn() },
  nativePdfProvider: { generate: jest.fn(), merge: jest.fn(), split: jest.fn(), compress: jest.fn() },
  nativeSpeechRecorder: { start: jest.fn(), pause: jest.fn(), resume: jest.fn(), stop: jest.fn(), addMarker: jest.fn() },
  whisperSpeechRecognizer: { transcribe: jest.fn(), cancel: jest.fn() },
}));

import { chunkText, runTextTask, transcribeRecordingSegments } from "../orchestrator";

const repo: any = jest.requireMock("../../../db/repositories/aiRepositories");
const native: any = jest.requireMock("../nativeBridge");
const manager: any = jest.requireMock("../modelManager");
const fs: any = jest.requireMock("react-native-fs").default;

const installLlmModel = (): Record<string, unknown> => {
  const model = {
    id: "llm-1",
    kind: "llm",
    status: "ready",
    local_path: "/models/gemma.litertlm",
  };
  manager.getDefaultModel.mockReturnValue(model);
  repo.aiModelRepository.get.mockReturnValue(model);
  return model;
};

describe("AI orchestration", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    repo.aiJobRepository.create.mockReturnValue("job-1");
    repo.aiSummaryRepository.create.mockReturnValue("summary-1");
    repo.studyMaterialRepository.create.mockReturnValue("material-1");
    repo.transcriptRepository.create.mockReturnValue("transcript-1");
    manager.getAiMode.mockReturnValue("local");
    manager.getDefaultModel.mockReturnValue(null);
    fs.exists.mockResolvedValue(false);
  });

  it("chunks long input with overlap so no section is discarded", () => {
    expect(chunkText("short")).toEqual(["short"]);

    const chunks = chunkText("0123456789", 4, 2);
    expect(chunks).toEqual(["0123", "2345", "4567", "6789"]);

    const recovered = chunks.map((chunk) => chunk[0]).join("");
    expect(recovered).toBe("0246");
    for (let index = 0; index < 10; index += 1) {
      expect(chunks.some((chunk) => chunk.includes(String(index)))).toBe(true);
    }
  });

  it("runs a real local task and persists only its actual output", async () => {
    installLlmModel();
    native.litertLanguageModel.stream.mockResolvedValue("Accurate summary.");
    expect(manager.getDefaultModel("llm")).toMatchObject({ id: "llm-1" });

    const result = await runTextTask("summarize", "A recorded lecture.", {
      jobId: "job-1",
      sourceKind: "recording",
      sourceId: "rec-1",
    });

    expect(native.litertLanguageModel.stream).toHaveBeenCalledWith(
      expect.stringContaining("Do not invent facts"),
      expect.objectContaining({ jobId: "job-1", modelId: "llm-1" }),
    );
    expect(repo.aiSummaryRepository.create).toHaveBeenCalledWith(
      "recording",
      "rec-1",
      "Accurate summary.",
      "llm-1",
    );
    expect(repo.aiJobRepository.update).toHaveBeenCalledWith(
      "job-1",
      expect.objectContaining({ status: "completed", output_ref: "summary-1" }),
    );
    expect(result.output).toBe("Accurate summary.");
  });

  it("requires explicit consent before automatic mode uses the cloud", async () => {
    manager.getAiMode.mockReturnValue("automatic");
    installLlmModel();
    native.litertLanguageModel.stream.mockRejectedValue(new Error("Local model failed"));
    native.configuredCloudProvider.generate.mockResolvedValue("Cloud output");

    await expect(runTextTask("summarize", "Private lecture notes")).rejects.toThrow("Local model failed");
    expect(native.configuredCloudProvider.generate).not.toHaveBeenCalled();

    const result = await runTextTask("summarize", "Private lecture notes", {
      allowCloudFallback: true,
    });
    expect(native.configuredCloudProvider.generate).toHaveBeenCalledTimes(1);
    expect(result.output).toBe("Cloud output");
  });

  it("does not persist output for a cancelled task", async () => {
    const signal = { cancelled: true };

    await expect(
      runTextTask("summarize", "Private lecture notes", { jobId: "job-1", signal }),
    ).rejects.toThrow("Task was cancelled");

    expect(native.litertLanguageModel.stream).not.toHaveBeenCalled();
    expect(repo.aiSummaryRepository.create).not.toHaveBeenCalled();
    expect(repo.aiJobRepository.update).toHaveBeenCalledWith(
      "job-1",
      expect.objectContaining({ status: "failed", error: "Task was cancelled" }),
    );
  });

  it("transcribes durable segments with rebuilt offsets and skips failed segments", async () => {
    manager.getDefaultModel.mockReturnValue({
      id: "whisper-base",
      kind: "asr",
      status: "ready",
      local_path: "/models/ggml-base.bin",
    });
    fs.exists.mockResolvedValue(true);
    fs.readFile.mockResolvedValue(
      JSON.stringify({
        segments: [
          { path: "/docs/recordings/rec-1/seg-a.m4a", durationMs: 1000, status: "complete" },
          { path: "/docs/recordings/rec-1/bad.m4a", durationMs: 5000, status: "failed" },
          { path: "/docs/recordings/rec-1/seg-b.m4a", durationMs: 2000, status: "complete" },
        ],
      }),
    );
    native.whisperSpeechRecognizer.transcribe.mockImplementation(async (path: string) => {
      if (path.endsWith("seg-a.m4a")) {
        return {
          text: "First point",
          segments: [{ startMs: 0, endMs: 900, text: "First point" }],
          language: "en",
          engine: "whisper.cpp",
        };
      }
      if (path.endsWith("seg-b.m4a")) {
        return {
          text: "Second point",
          segments: [{ startMs: 100, endMs: 800, text: "Second point" }],
          language: "en",
          engine: "whisper.cpp",
        };
      }
      throw new Error("Failed segment was transcribed");
    });

    const result = await transcribeRecordingSegments("rec-1", "/docs/recordings/rec-1");

    expect(native.whisperSpeechRecognizer.transcribe).toHaveBeenCalledTimes(2);
    expect(result.result.text).toBe("First point\n\nSecond point");

    const inserted = repo.transcriptSegmentRepository.insertAll.mock.calls[0][1];
    expect(inserted).toEqual([
      expect.objectContaining({ start_ms: 0, end_ms: 900, text: "First point" }),
      expect.objectContaining({ start_ms: 1100, end_ms: 1800, text: "Second point" }),
    ]);

    const transcripts = repo.transcriptRepository.create.mock.calls.map((call: any[]) => call[0]);
    expect(transcripts[0]).toMatchObject({ kind: "original", text: "First point\n\nSecond point" });
    expect(transcripts[1]).toMatchObject({ kind: "timestamped" });
    expect(transcripts[1].text).toContain("[00:00:01–00:00:01] Second point");
    expect(repo.aiJobRepository.update).toHaveBeenCalledWith(
      "job-1",
      expect.objectContaining({ status: "completed" }),
    );
  });
});
