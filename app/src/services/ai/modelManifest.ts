/*
 * MyLifeOS — Model manifest and path security
 * Original Author: Don Babu
 * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
 * Copyright (c) 2026 Don Babu.
 *
 * DO NOT remove or modify this copyright notice.
 *
 * Security model
 * - The compiled catalogue is the trust anchor. It is shipped inside the app
 *   bundle, so a network response can never silently add a model or a URL.
 * - A remote manifest only *announces* ids, versions and digests. Every digest
 *   must match the canonical digest of a compiled entry, otherwise it is
 *   rejected. This blocks registry tampering and downgrade-style substitution.
 * - File names are derived from the catalogue and are validated again before a
 *   path is built, so a hostile manifest or model id cannot escape the private
 *   model directory.
 * - A model is never marked installed until the native downloader confirms the
 *   expected size and SHA-256.
 */

import { z } from "zod";
import type { AiModelDescriptor } from "@shared/entities/AiModel";
import { sha256Hex } from "../../security/crypto";

const SHA256_PATTERN = /^[a-f0-9]{64}$/;
const SAFE_MODEL_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/;
const SAFE_FILE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
const SAFE_VERSION = /^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$/;

export class ModelSecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ModelSecurityError";
  }
}

export const isSha256 = (value: unknown): value is string =>
  typeof value === "string" && SHA256_PATTERN.test(value.toLowerCase());

/**
 * Canonical security payload. Field order is fixed here and is part of the
 * format: changing it invalidates every previously pinned digest.
 */
export const canonicalManifestPayload = (
  entry: Pick<
    AiModelDescriptor,
    "id" | "version" | "format" | "runtimeId" | "sourceUrl" | "fileName" | "sizeBytes" | "checksumSha256"
  > & { licenseId?: string },
): string =>
  JSON.stringify({
    id: entry.id,
    version: entry.version,
    format: entry.format,
    runtimeId: entry.runtimeId,
    sourceUrl: entry.sourceUrl,
    fileName: entry.fileName,
    sizeBytes: entry.sizeBytes,
    checksumSha256: entry.checksumSha256.toLowerCase(),
    licenseId: entry.licenseId ?? "",
  });

export const manifestDigest = (
  entry: AiModelDescriptor,
): string =>
  sha256Hex(
    canonicalManifestPayload({ ...entry, licenseId: entry.license.id }),
  );

const remoteManifestSchema = z
  .object({
    schemaVersion: z.literal(1),
    generatedAt: z.string().min(1).max(64),
    models: z
      .array(
        z
          .object({
            id: z.string().min(1).max(64),
            version: z.string().min(1).max(32),
            digest: z.string().regex(SHA256_PATTERN),
          })
          .strict(),
      )
      .max(200),
  })
  .strict();

export type RemoteModelManifest = z.infer<typeof remoteManifestSchema>;

export interface RemoteManifestVerification {
  accepted: Array<{ id: string; version: string }>;
  rejected: Array<{ id: string; reason: string }>;
}

/**
 * Verifies a remote manifest against the compiled catalogue. Unknown ids,
 * mismatched versions and mismatched digests are rejected individually; a
 * malformed document is rejected as a whole.
 */
export const verifyRemoteManifest = (
  json: string,
  catalog: readonly AiModelDescriptor[],
): RemoteManifestVerification => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new ModelSecurityError("Model manifest is not valid JSON");
  }
  const manifest = remoteManifestSchema.parse(parsed);
  const trusted = new Map(catalog.map((entry) => [entry.id, entry]));
  const accepted: RemoteManifestVerification["accepted"] = [];
  const rejected: RemoteManifestVerification["rejected"] = [];

  for (const remote of manifest.models) {
    const entry = trusted.get(remote.id);
    if (!entry) {
      rejected.push({ id: remote.id, reason: "Model is not in the trusted catalogue" });
      continue;
    }
    if (entry.version !== remote.version) {
      rejected.push({ id: remote.id, reason: "Version does not match the trusted catalogue" });
      continue;
    }
    const digest = manifestDigest(entry);
    if (digest !== remote.digest.toLowerCase()) {
      rejected.push({ id: remote.id, reason: "Manifest digest does not match the trusted entry" });
      continue;
    }
    accepted.push({ id: remote.id, version: remote.version });
  }
  return { accepted, rejected };
};

export const assertSafeModelId = (modelId: string): string => {
  if (!SAFE_MODEL_ID.test(modelId) || modelId.includes("..")) {
    throw new ModelSecurityError("Model id is not safe to use as a storage key");
  }
  return modelId;
};

export const assertSafeVersion = (version: string): string => {
  if (!SAFE_VERSION.test(version) || version === "." || version === "..") {
    throw new ModelSecurityError("Model version is not safe to use as a storage key");
  }
  return version;
};

export const assertSafeFileName = (fileName: string): string => {
  if (
    !SAFE_FILE_NAME.test(fileName) ||
    fileName.includes("..") ||
    fileName.includes("/") ||
    fileName.includes("\\") ||
    fileName.includes("\0")
  ) {
    throw new ModelSecurityError("Model file name is not safe");
  }
  return fileName;
};

/**
 * Builds an app-private path for one model version. Every segment is validated
 * and the result is checked to stay inside the supplied root.
 */
export const buildModelPath = (
  rootDirectory: string,
  modelId: string,
  version: string,
  fileName: string,
): string => {
  const root = rootDirectory.replace(/\/+$/, "");
  if (!root.startsWith("/")) {
    throw new ModelSecurityError("Model root must be an absolute app-private path");
  }
  const safeId = assertSafeModelId(modelId);
  const safeVersion = assertSafeVersion(version);
  const safeFile = assertSafeFileName(fileName);
  const target = `${root}/${safeId}/${safeVersion}/${safeFile}`;
  if (!target.startsWith(`${root}/`)) {
    throw new ModelSecurityError("Model path escaped the private model directory");
  }
  if (target.split("/").some((segment) => segment === ".." || segment === ".")) {
    throw new ModelSecurityError("Model path contains an unsafe segment");
  }
  return target;
};

export interface DownloadArtifact {
  path: string;
  size: number;
  checksum: string;
}

export interface ArtifactVerification {
  ok: boolean;
  reasons: string[];
}

/**
 * Checks the native downloader's result before any metadata is flipped to
 * "installed". A partial or corrupted file can never pass this gate.
 */
export const verifyDownloadArtifact = (
  artifact: DownloadArtifact,
  entry: AiModelDescriptor,
): ArtifactVerification => {
  const reasons: string[] = [];
  const checksum = String(artifact.checksum ?? "").trim().toLowerCase();
  if (!isSha256(checksum)) {
    reasons.push("The downloader did not return a valid SHA-256 checksum");
  } else if (checksum !== entry.checksumSha256.toLowerCase()) {
    reasons.push("The downloaded file does not match the published checksum");
  }
  if (entry.sizeBytes > 0 && Number(artifact.size) !== entry.sizeBytes) {
    reasons.push("The downloaded file size does not match the published size");
  }
  if (!artifact.path || artifact.path.startsWith("..")) {
    reasons.push("The downloader returned an unsafe destination path");
  }
  return { ok: reasons.length === 0, reasons };
};

/** Redacts a checksum for display; never logs full model paths or contents. */
export const shortChecksum = (checksum: string): string =>
  `${checksum.slice(0, 12)}…${checksum.slice(-4)}`;
