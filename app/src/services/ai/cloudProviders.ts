/*
 * MyLifeOS — Backend-mediated cloud providers
 * Original Author: Don Babu
 * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
 * Copyright (c) 2026 Don Babu.
 *
 * DO NOT remove or modify this copyright notice.
 *
 * There is no provider API key in this file, in preferences or in the APK. The
 * app posts to a user-configured HTTPS backend which owns the credential and
 * enforces the user's subscription. A provider only becomes callable after the
 * user grants consent, and every AI task still asks for per-request consent
 * before private content leaves the device.
 */

import type {
  AiCloudProviderDescriptor,
  AiExecutionTier,
} from "@shared/entities/AiModel";
import { cloudProviderRepository } from "../../db/repositories/aiModelHubRepositories";
import type { CloudAiProvider, GenerationOptions } from "./types";
import { AiUnavailableError } from "./types";

export interface CloudProviderPreset {
  id: string;
  displayName: string;
  defaultModel: string;
  dataPolicy: string;
}

/**
 * Presets describe a provider's hosted models, not a credential. The endpoint
 * is always supplied by the user or their organisation.
 */
export const CLOUD_PROVIDER_PRESETS: readonly CloudProviderPreset[] = [
  {
    id: "openai",
    displayName: "OpenAI (via your backend)",
    defaultModel: "gpt-4o-mini",
    dataPolicy: "Your backend forwards the request to OpenAI under your account.",
  },
  {
    id: "anthropic",
    displayName: "Anthropic (via your backend)",
    defaultModel: "claude-3-5-sonnet-latest",
    dataPolicy: "Your backend forwards the request to Anthropic under your account.",
  },
  {
    id: "google",
    displayName: "Google AI (via your backend)",
    defaultModel: "gemini-1.5-flash",
    dataPolicy: "Your backend forwards the request to Google under your account.",
  },
  {
    id: "custom",
    displayName: "Custom HTTPS backend",
    defaultModel: "default",
    dataPolicy: "Your organisation controls the backend and its data handling.",
  },
];

const isHttpsEndpoint = (value: string): boolean => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname.length > 0;
  } catch {
    return false;
  }
};

const toDescriptor = (row: Record<string, any>): AiCloudProviderDescriptor => ({
  id: String(row.provider_id),
  displayName: String(row.display_name ?? row.provider_id),
  endpoint: String(row.endpoint ?? ""),
  model: String(row.model ?? ""),
  enabled: Number(row.enabled ?? 0) === 1,
  consentGranted: Number(row.consent_granted ?? 0) === 1,
  consentAt: row.consent_at ? String(row.consent_at) : null,
  dataPolicy: String(row.data_policy ?? ""),
});

export const listCloudProviders = (): AiCloudProviderDescriptor[] =>
  cloudProviderRepository.list().map(toDescriptor);

/** Installs the presets once. Existing endpoints and consent are preserved. */
export const seedCloudProviderPresets = (): void => {
  for (const preset of CLOUD_PROVIDER_PRESETS) {
    if (cloudProviderRepository.get(preset.id)) continue;
    cloudProviderRepository.upsert({
      id: preset.id,
      displayName: preset.displayName,
      endpoint: "",
      model: preset.defaultModel,
      enabled: false,
      consentGranted: false,
      dataPolicy: preset.dataPolicy,
    });
  }
};

export const configureCloudProvider = (input: {
  id: string;
  endpoint: string;
  model: string;
  enabled?: boolean;
}): AiCloudProviderDescriptor => {
  if (input.endpoint && !isHttpsEndpoint(input.endpoint)) {
    throw new AiUnavailableError("cloud", "Cloud backends must use an HTTPS endpoint");
  }
  const preset = CLOUD_PROVIDER_PRESETS.find((item) => item.id === input.id);
  cloudProviderRepository.upsert({
    id: input.id,
    displayName: preset?.displayName ?? input.id,
    endpoint: input.endpoint.trim(),
    model: input.model.trim() || preset?.defaultModel || "default",
    enabled: input.enabled ?? Boolean(input.endpoint),
    dataPolicy: preset?.dataPolicy ?? "Custom backend",
  });
  const row = cloudProviderRepository.get(input.id);
  if (!row) throw new AiUnavailableError("cloud", "Provider configuration could not be saved");
  return toDescriptor(row);
};

export const setCloudConsent = (providerId: string, granted: boolean): void => {
  cloudProviderRepository.setConsent(providerId, granted);
};

export const setCloudProviderEnabled = (providerId: string, enabled: boolean): void => {
  cloudProviderRepository.setEnabled(providerId, enabled);
};

export const getConsentedProvider = (): AiCloudProviderDescriptor | null => {
  const provider = listCloudProviders().find(
    (item) => item.enabled && item.consentGranted && isHttpsEndpoint(item.endpoint),
  );
  return provider ?? null;
};

export const hasConsentedCloudProvider = (): boolean => getConsentedProvider() !== null;

interface BackendResponse {
  text?: string;
  output?: string;
  error?: string;
}

/**
 * Provider that talks to a backend endpoint. The body never contains a secret;
 * the backend is responsible for provider authentication and rate limiting.
 */
export const createBackendCloudProvider = (
  config: AiCloudProviderDescriptor,
): CloudAiProvider => ({
  id: `backend:${config.id}`,
  availability: async () =>
    isHttpsEndpoint(config.endpoint) && config.enabled && config.consentGranted
      ? { available: true }
      : {
          available: false,
          reason: !isHttpsEndpoint(config.endpoint)
            ? "Add an HTTPS backend endpoint in AI Provider Settings"
            : !config.enabled
              ? "This provider is disabled"
              : "Cloud processing is not consented",
        },
  generate: async (prompt: string, options: GenerationOptions): Promise<string> => {
    if (!isHttpsEndpoint(config.endpoint)) {
      throw new AiUnavailableError("cloud", "Cloud backend endpoint is not configured");
    }
    if (!config.consentGranted) {
      throw new AiUnavailableError("cloud", "Cloud processing requires explicit consent");
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 90_000);
    try {
      const response = await fetch(config.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          provider: config.id,
          model: config.model,
          prompt,
          maxTokens: options.maxTokens,
          temperature: options.temperature,
        }),
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new AiUnavailableError("cloud", `Cloud backend returned HTTP ${response.status}`);
      }
      const payload = (await response.json()) as BackendResponse;
      if (payload.error) {
        throw new AiUnavailableError("cloud", "The cloud backend reported an error");
      }
      const text = payload.text ?? payload.output;
      if (typeof text !== "string" || !text.trim()) {
        throw new AiUnavailableError("cloud", "The cloud backend returned no text");
      }
      return text;
    } catch (error) {
      if (error instanceof AiUnavailableError) throw error;
      throw new AiUnavailableError(
        "cloud",
        error instanceof Error && error.name === "AbortError"
          ? "Cloud request timed out"
          : "Cloud request failed. Check your connection and backend settings.",
      );
    } finally {
      clearTimeout(timeout);
    }
  },
});

/**
 * Connectivity probe that only contacts the configured backend. No third-party
 * ping service is used, so probing does not leak the fact that AI was used.
 */
export const probeCloudConnectivity = async (): Promise<boolean | null> => {
  const provider = getConsentedProvider();
  if (!provider) return null;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4_000);
    try {
      await fetch(provider.endpoint, { method: "HEAD", signal: controller.signal });
      return true;
    } finally {
      clearTimeout(timeout);
    }
  } catch {
    return false;
  }
};

export const describeTier = (tier: AiExecutionTier | "blocked"): string => {
  if (tier === "local") return "On-device model";
  if (tier === "bundled") return "Built-in engine";
  if (tier === "cloud") return "Cloud (consented)";
  if (tier === "queued") return "Queued until online";
  return "Blocked";
};
