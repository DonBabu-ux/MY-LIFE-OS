/*
 * MyLifeOS — Model manifest/path security tests
 * Copyright (c) 2026 Don Babu. DO NOT remove or modify this notice.
 */

import { AI_MODEL_CATALOG } from "../modelCatalog";
import {
  assertSafeFileName,
  assertSafeModelId,
  buildModelPath,
  manifestDigest,
  verifyDownloadArtifact,
  verifyRemoteManifest,
} from "../modelManifest";

describe("modelManifest", () => {
  it("rejects unsafe ids and file names", () => {
    expect(() => assertSafeModelId("../escape")).toThrow();
    expect(() => assertSafeModelId("bad/id")).toThrow();
    expect(() => assertSafeFileName("../../model.bin")).toThrow();
    expect(assertSafeFileName("ggml-base.bin")).toBe("ggml-base.bin");
  });

  it("builds paths inside the private root", () => {
    const path = buildModelPath("/data/app/files/ai/models", "whisper-base", "1", "ggml-base.bin");
    expect(path).toBe("/data/app/files/ai/models/whisper-base/1/ggml-base.bin");
    expect(() => buildModelPath("/data/app/files/ai/models", "../x", "1", "a.bin")).toThrow();
  });

  it("verifies download artifacts by checksum and size", () => {
    const entry = AI_MODEL_CATALOG.find((m) => m.id === "whisper-tiny")!;
    const ok = verifyDownloadArtifact(
      { path: "/data/app/files/ai/models/whisper-tiny/1/ggml-tiny.bin", size: entry.sizeBytes, checksum: entry.checksumSha256 },
      entry,
    );
    expect(ok.ok).toBe(true);
    const bad = verifyDownloadArtifact(
      { path: "/data/app/files/ai/models/whisper-tiny/1/ggml-tiny.bin", size: entry.sizeBytes, checksum: "0".repeat(64) },
      entry,
    );
    expect(bad.ok).toBe(false);
  });

  it("accepts only remote manifests whose digests match the compiled catalogue", () => {
    const entry = AI_MODEL_CATALOG.find((m) => m.id === "whisper-base")!;
    const manifest = JSON.stringify({
      schemaVersion: 1,
      generatedAt: "2026-12-01T00:00:00Z",
      models: [{ id: entry.id, version: entry.version, digest: manifestDigest(entry) }],
    });
    const result = verifyRemoteManifest(manifest, AI_MODEL_CATALOG);
    expect(result.accepted).toHaveLength(1);
    expect(result.rejected).toHaveLength(0);

    const tampered = JSON.stringify({
      schemaVersion: 1,
      generatedAt: "2026-12-01T00:00:00Z",
      models: [{ id: entry.id, version: entry.version, digest: "f".repeat(64) }],
    });
    const bad = verifyRemoteManifest(tampered, AI_MODEL_CATALOG);
    expect(bad.accepted).toHaveLength(0);
    expect(bad.rejected[0].reason).toMatch(/digest/i);
  });
});
