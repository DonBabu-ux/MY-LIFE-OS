/*
 * MyLifeOS — Model manager tests
 * Copyright (c) 2026 Don Babu. DO NOT remove or modify this notice.
 */

jest.mock("react-native-fs", () => ({
  __esModule: true,
  default: {
    DocumentDirectoryPath: "/docs",
    exists: jest.fn(),
    readFile: jest.fn(),
    readDir: jest.fn(),
    mkdir: jest.fn(async () => undefined),
  },
}));

jest.mock("../../../db/repositories/aiRepositories", () => ({
  aiJobRepository: { create: jest.fn(() => "job-1"), update: jest.fn(), list: jest.fn(() => []) },
  aiModelRepository: { get: jest.fn(() => null), upsert: jest.fn(), list: jest.fn(() => []) },
  modelPreferenceRepository: { get: jest.fn(() => ""), set: jest.fn() },
}));

jest.mock("../nativeBridge", () => ({
  cancelAiModelDownload: jest.fn(async () => undefined),
  deleteAiModel: jest.fn(async () => true),
  downloadAiModel: jest.fn(),
  getAiStorageInfo: jest.fn(async () => ({ availableBytes: 100, totalBytes: 200 })),
  refreshAiCapabilities: jest.fn(async () => ({})),
  subscribeToAiProgress: jest.fn(() => jest.fn()),
}));

import * as repositories from "../../../db/repositories/aiRepositories";
import * as bridge from "../nativeBridge";
import {
  cancelModelDownload,
  deleteModel,
  downloadModel,
  getDefaultModel,
  isModelDownloading,
  seedKnownModels,
} from "../modelManager";

const repo = repositories as any;
const native = bridge as any;
const checksum = "a".repeat(64);

const readyModel = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
  id: "gemma-4-E2B-it-litertlm",
  model_id: "gemma-4-E2B-it-litertlm",
  name: "Gemma 4 E2B IT",
  kind: "llm",
  status: "ready",
  source_url: "https://example.invalid/model.litertlm",
  checksum_sha256: checksum,
  size_bytes: 100,
  local_path: "/docs/ai/models/gemma/model.litertlm",
  ...overrides,
});

describe("model manager", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    repo.aiJobRepository.create.mockReturnValue("job-1");
    repo.aiModelRepository.get.mockReturnValue(null);
    repo.aiModelRepository.list.mockReturnValue([]);
    repo.modelPreferenceRepository.get.mockReturnValue("");
    native.cancelAiModelDownload.mockResolvedValue(undefined);
    native.deleteAiModel.mockResolvedValue(true);
    native.getAiStorageInfo.mockResolvedValue({ availableBytes: 100, totalBytes: 200 });
    native.refreshAiCapabilities.mockResolvedValue({});
    native.subscribeToAiProgress.mockReturnValue(jest.fn());
  });

  it("seeds catalogue metadata without downloading any model", () => {
    seedKnownModels();

    expect(repo.aiModelRepository.upsert).toHaveBeenCalledTimes(5);
    expect(native.downloadAiModel).not.toHaveBeenCalled();
    expect(repo.aiModelRepository.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "whisper-base",
        status: "not_installed",
        checksum_sha256: expect.stringMatching(/^[a-f0-9]{64}$/),
      }),
    );
  });

  it("marks a verified explicit download ready with preserved checksum metadata", async () => {
    repo.aiModelRepository.get.mockReturnValue(readyModel({ status: "not_installed", local_path: null }));
    native.downloadAiModel.mockResolvedValue({
      path: "/docs/ai/models/gemma/model.litertlm",
      size: 100,
      checksum,
    });
    const onProgress = jest.fn();

    const path = await downloadModel("gemma-4-E2B-it-litertlm", onProgress);

    expect(path).toBe("/docs/ai/models/gemma/model.litertlm");
    expect(native.downloadAiModel).toHaveBeenCalledWith(
      "job-1",
      "gemma-4-E2B-it-litertlm",
      "https://example.invalid/model.litertlm",
      expect.stringContaining("/ai/models/gemma-4-E2B-it-litertlm/"),
      checksum,
      100,
    );
    expect(repo.aiModelRepository.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "ready",
        local_path: path,
        checksum_sha256: checksum,
      }),
    );
    expect(repo.aiJobRepository.update).toHaveBeenCalledWith(
      "job-1",
      expect.objectContaining({ status: "completed" }),
    );
    expect(native.subscribeToAiProgress).toHaveBeenCalledWith("job-1", onProgress);
    expect(native.refreshAiCapabilities).toHaveBeenCalled();
  });

  it("rejects a checksum that does not match the published value", async () => {
    repo.aiModelRepository.get.mockReturnValue(readyModel({ status: "not_installed", local_path: null }));
    native.downloadAiModel.mockResolvedValue({
      path: "/docs/ai/models/gemma/model.litertlm",
      size: 100,
      checksum: "b".repeat(64),
    });

    await expect(downloadModel("gemma-4-E2B-it-litertlm")).rejects.toThrow(
      "Model checksum could not be verified",
    );
    expect(repo.aiModelRepository.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ status: "verification_failed" }),
    );
    expect(repo.aiJobRepository.update).toHaveBeenCalledWith(
      "job-1",
      expect.objectContaining({ status: "failed" }),
    );
  });

  it("keeps a cancelled download cancelled and clears its active state", async () => {
    repo.aiModelRepository.get.mockReturnValue(readyModel({ status: "not_installed", local_path: null }));
    let finishDownload: ((value: Record<string, unknown>) => void) | undefined;
    native.downloadAiModel.mockReturnValue(
      new Promise((resolve) => {
        finishDownload = resolve;
      }),
    );

    const pending = downloadModel("gemma-4-E2B-it-litertlm");
    expect(isModelDownloading("gemma-4-E2B-it-litertlm")).toBe(true);

    await cancelModelDownload("gemma-4-E2B-it-litertlm");
    expect(native.cancelAiModelDownload).toHaveBeenCalledWith("job-1");

    finishDownload?.({ path: "/docs/model", size: 100, checksum });
    await expect(pending).rejects.toThrow("Model download was cancelled");

    expect(repo.aiJobRepository.update).toHaveBeenCalledWith("job-1", {
      status: "cancelled",
    });
    expect(repo.aiJobRepository.update).toHaveBeenCalledWith(
      "job-1",
      expect.objectContaining({ status: "cancelled", error: null }),
    );
    expect(isModelDownloading("gemma-4-E2B-it-litertlm")).toBe(false);
  });

  it("deletes the file but preserves published checksum metadata", async () => {
    const model = readyModel();
    repo.aiModelRepository.get.mockReturnValue(model);

    await deleteModel("gemma-4-E2B-it-litertlm");

    expect(native.deleteAiModel).toHaveBeenCalledWith(model.local_path);
    expect(repo.aiModelRepository.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "not_installed",
        local_path: null,
        checksum_sha256: checksum,
      }),
    );
  });

  it("only selects installed models as defaults", () => {
    repo.aiModelRepository.list.mockReturnValue([
      { id: "missing", kind: "llm", status: "not_installed", is_default: 1 },
      { id: "installed", kind: "llm", status: "ready", is_default: 0, local_path: "/models/installed" },
    ]);

    const selected = getDefaultModel("llm");
    expect(selected?.id).toBe("installed");
  });
});
