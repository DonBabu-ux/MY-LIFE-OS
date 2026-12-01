/*
 * MyLifeOS — AI Model Hub
 * Original Author: Don Babu
 * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
 * Copyright (c) 2026 Don Babu.
 *
 * DO NOT remove or modify this copyright notice.
 */

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Linking, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useTheme } from "@design";
import {
  Badge,
  Button,
  Chip,
  Divider,
  GlassCard,
  Header,
  Icon,
  Input,
  Text,
} from "../../../components";
import { Screen } from "../../../components/layout/Screen";
import type { AiResourceMode } from "@shared/entities/AiModel";
import { CATEGORY_ORDER, RUNTIME_LABELS } from "../../../services/ai/modelCatalog";
import {
  cancelModelDownloadFor,
  formatBytes,
  getModelHubView,
  installModel,
  makeDefaultModel,
  removeModel,
  resumeModelDownload,
  rollbackModel,
  setHubAiMode,
  setHubAllowMobileDownloads,
  setHubLargeDownloadThreshold,
  setHubResourceMode,
  type HubModel,
  type ModelHubView,
} from "../../../services/ai/modelHubService";
import {
  configureCloudProvider,
  listCloudProviders,
  setCloudConsent,
  setCloudProviderEnabled,
} from "../../../services/ai/cloudProviders";
import { retryAiTask } from "../../../services/ai/aiTaskQueue";
import { AiProgress } from "../components/AiProgress";
import { useAiCapabilities } from "../hooks/useAiCapabilities";

const statusTone = (status: string): "success" | "warning" | "danger" | "neutral" | "accent" => {
  if (status === "installed" || status === "ready") return "success";
  if (["downloading", "verifying", "queued", "update_available", "paused"].includes(status)) return "warning";
  if (["error", "verification_failed", "failed"].includes(status)) return "danger";
  if (status === "available") return "neutral";
  return "accent";
};

const categoryFor = (model: HubModel): string[] =>
  model.entry.bundled ? ["Built-in", ...model.entry.categories] : model.entry.categories;

export const ModelHubScreen: React.FC = () => {
  const theme = useTheme();
  const navigation = useNavigation<any>();
  const capabilities = useAiCapabilities();
  const [view, setView] = useState<ModelHubView | null>(null);
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [threshold, setThreshold] = useState("1024");
  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(null);
  const [providerEndpoint, setProviderEndpoint] = useState("");
  const [providerModel, setProviderModel] = useState("");

  const refresh = useCallback(async () => {
    try {
      const next = await getModelHubView();
      setView(next);
      setThreshold(String(next.largeDownloadThresholdMb));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const providers = useMemo(() => listCloudProviders(), [view]);
  const activeProvider =
    providers.find((item) => item.id === selectedProviderId) ??
    providers.find((item) => item.enabled) ??
    providers[0];

  useEffect(() => {
    if (activeProvider) {
      if (!selectedProviderId) setSelectedProviderId(activeProvider.id);
      setProviderEndpoint(activeProvider.endpoint);
      setProviderModel(activeProvider.model);
    }
  }, [activeProvider?.id, selectedProviderId]);

  const models = useMemo(() => {
    if (!view) return [];
    const needle = query.trim().toLowerCase();
    return view.models.filter((model) => {
      const inCategory = category === "All" || categoryFor(model).includes(category);
      if (!inCategory) return false;
      if (!needle) return true;
      const haystack = [
        model.entry.displayName,
        model.entry.developer,
        model.entry.description,
        model.entry.tasks.join(" "),
        model.entry.runtimeId,
      ].join(" ").toLowerCase();
      return haystack.includes(needle);
    });
  }, [view, category, query]);

  const handleInstall = async (model: HubModel, confirmLargeDownload = false) => {
    setBusyId(model.entry.id);
    setError(null);
    setNotice(null);
    try {
      await installModel(model.entry.id, {
        confirmLargeDownload,
        onProgress: (value) => setProgress((current) => ({ ...current, [model.entry.id]: value })),
      });
      setNotice(`${model.entry.displayName} is installed and verified.`);
      await refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (/Confirm large downloads/i.test(message) && !confirmLargeDownload) {
        Alert.alert(
          "Large download",
          `${model.entry.displayName} is ${formatBytes(model.entry.sizeBytes)}. Download it now?`,
          [
            { text: "Cancel", style: "cancel" },
            { text: "Download", onPress: () => void handleInstall(model, true) },
          ],
        );
      } else {
        setError(message);
      }
      await refresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = (model: HubModel) => {
    Alert.alert(
      "Remove model",
      `Remove ${model.entry.displayName} from this device? Your notes, documents and AI history stay on the device.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => {
            setBusyId(model.entry.id);
            void removeModel(model.entry.id)
              .then(() => refresh())
              .catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)))
              .finally(() => setBusyId(null));
          },
        },
      ],
    );
  };

  const handleRollback = async (model: HubModel) => {
    setBusyId(model.entry.id);
    setError(null);
    try {
      await rollbackModel(model.entry.id);
      setNotice(`Restored the previous version of ${model.entry.displayName}.`);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  };

  const saveProvider = () => {
    if (!activeProvider) return;
    try {
      configureCloudProvider({
        id: activeProvider.id,
        endpoint: providerEndpoint.trim(),
        model: providerModel.trim() || activeProvider.model,
        enabled: true,
      });
      setNotice("Cloud provider saved. Private content still needs per-request consent.");
      void refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const mode = view?.mode ?? "local";
  const resourceMode = view?.resourceMode ?? "balanced";

  return (
    <Screen scroll>
      <Header
        title="AI Model Hub"
        subtitle="Bundled, downloaded and consented cloud AI"
        onBack={() => navigation.goBack()}
      />

      <GlassCard intensity="strong" style={{ marginBottom: theme.spacing.lg, gap: theme.spacing.md }}>
        <Text variant="captionStrong" color="accent">DEVICE & STORAGE</Text>
        <Text variant="h2">Free storage: {formatBytes(view?.storage.freeBytes ?? 0)}</Text>
        <Text variant="caption" color="textMuted">
          Total {formatBytes(view?.storage.totalBytes ?? 0)} · Installed models {formatBytes(view?.storage.usedBytes ?? 0)}
        </Text>
        <View style={{ flexDirection: "row", gap: theme.spacing.sm, flexWrap: "wrap" }}>
          <Badge label={`Mode ${mode}`} variant="accent" size="small" />
          <Badge label={`${resourceMode.replace("_", " ")}`} variant="neutral" size="small" />
          <Badge label={view?.allowMobileDownloads ? "Mobile data allowed" : "Wi-Fi only"} variant={view?.allowMobileDownloads ? "warning" : "neutral"} size="small" />
        </View>
        <Text variant="caption" color="textMuted">
          LiteRT-LM {capabilities.llm.available ? capabilities.llm.runtimeVersion ?? "available" : capabilities.llm.reason ?? "unavailable"} ·
          Whisper {capabilities.asr.available ? "available" : capabilities.asr.reason ?? "unavailable"}
        </Text>
      </GlassCard>

      {error ? (
        <GlassCard style={{ marginBottom: theme.spacing.md }}>
          <Text variant="caption" color="danger">{error}</Text>
        </GlassCard>
      ) : null}
      {notice ? (
        <GlassCard style={{ marginBottom: theme.spacing.md }}>
          <Text variant="caption" color="success">{notice}</Text>
        </GlassCard>
      ) : null}

      <GlassCard style={{ marginBottom: theme.spacing.lg, gap: theme.spacing.sm }}>
        <Text variant="captionStrong" color="textMuted">AI MODE</Text>
        <View style={{ flexDirection: "row", gap: theme.spacing.sm, flexWrap: "wrap" }}>
          {(["local", "automatic", "online"] as const).map((item) => (
            <Chip key={item} label={item} selected={mode === item} onPress={() => { setHubAiMode(item); void refresh(); }} />
          ))}
        </View>
        <Text variant="caption" color="textMuted">
          Local prefers on-device models. Automatic uses cloud only with per-request consent. Online never silently falls back.
        </Text>

        <Divider />
        <Text variant="captionStrong" color="textMuted">RESOURCE MODE</Text>
        <View style={{ flexDirection: "row", gap: theme.spacing.sm, flexWrap: "wrap" }}>
          {([
            ["battery_saver", "Battery saver"],
            ["balanced", "Balanced"],
            ["performance", "Performance"],
          ] as Array<[AiResourceMode, string]>).map(([value, label]) => (
            <Chip key={value} label={label} selected={resourceMode === value} onPress={() => { setHubResourceMode(value); void refresh(); }} />
          ))}
        </View>

        <Divider />
        <Text variant="captionStrong" color="textMuted">DOWNLOADS</Text>
        <View style={{ flexDirection: "row", gap: theme.spacing.sm, flexWrap: "wrap" }}>
          <Chip label="Wi-Fi only" selected={!view?.allowMobileDownloads} onPress={() => { void setHubAllowMobileDownloads(false).then(refresh); }} />
          <Chip label="Allow mobile data" selected={Boolean(view?.allowMobileDownloads)} onPress={() => { void setHubAllowMobileDownloads(true).then(refresh); }} />
        </View>
        <View style={{ flexDirection: "row", gap: theme.spacing.sm, alignItems: "flex-end" }}>
          <View style={{ flex: 1 }}>
            <Input
              label="Large-download threshold (MB)"
              value={threshold}
              onChangeText={setThreshold}
              keyboardType="numeric"
            />
          </View>
          <Button
            label="Save"
            size="sm"
            variant="secondary"
            onPress={() => {
              setHubLargeDownloadThreshold(Number(threshold));
              setNotice("Large-download threshold saved.");
              void refresh();
            }}
          />
        </View>
      </GlassCard>

      {view?.pendingTasks.length ? (
        <GlassCard style={{ marginBottom: theme.spacing.lg, gap: theme.spacing.sm }}>
          <Text variant="captionStrong" color="accent">PENDING AI TASKS</Text>
          <Text variant="caption" color="textMuted">
            Failed or offline tasks keep their original input. You can retry them when a model or connection is ready.
          </Text>
          {view.pendingTasks.slice(0, 4).map((task) => (
            <View key={task.id} style={{ gap: 4 }}>
              <Text variant="bodyStrong">{task.task.replace(/_/g, " ")}</Text>
              <Text variant="caption" color="textMuted">{task.reason ?? task.lastError ?? task.status}</Text>
              <View style={{ flexDirection: "row", gap: theme.spacing.sm }}>
                <Button label="Retry" size="sm" variant="secondary" onPress={() => { retryAiTask(task.id, { resetAttempts: true }); void refresh(); }} />
              </View>
            </View>
          ))}
        </GlassCard>
      ) : null}

      <GlassCard style={{ marginBottom: theme.spacing.lg, gap: theme.spacing.sm }}>
        <Text variant="captionStrong" color="accent">MODELS</Text>
        <Input label="Search models" value={query} onChangeText={setQuery} placeholder="Writer, whisper, qwen..." />
        <View style={{ flexDirection: "row", gap: theme.spacing.sm, flexWrap: "wrap" }}>
          {CATEGORY_ORDER.map((item) => (
            <Chip key={item} label={item} selected={category === item} onPress={() => setCategory(item)} />
          ))}
        </View>
      </GlassCard>

      {models.map((model) => {
        const installed = model.installed;
        const download = model.download;
        const busy = busyId === model.entry.id;
        const showProgress = busy || download?.status === "downloading" || download?.status === "verifying";
        const canInstall = !installed && model.runtimeAvailable;
        const blockedByRuntime = !installed && !model.runtimeAvailable;

        return (
          <GlassCard key={model.entry.id} style={{ marginBottom: theme.spacing.md, gap: theme.spacing.sm }}>
            <View style={{ flexDirection: "row", gap: theme.spacing.sm, alignItems: "flex-start" }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="bodyStrong">{model.entry.displayName}</Text>
                <Text variant="caption" color="textMuted">
                  {model.entry.developer} · {model.entry.version} · {model.entry.bundled ? "Built in" : formatBytes(model.entry.sizeBytes)}
                </Text>
                <Text variant="caption" color="textMuted">{model.entry.description}</Text>
              </View>
              <Badge
                label={model.entry.bundled ? "built-in" : model.updateAvailable ? "update" : installed ? "installed" : "available"}
                variant={statusTone(model.entry.bundled ? "installed" : model.updateAvailable ? "update_available" : installed ? "installed" : "available")}
                size="small"
              />
            </View>

            <View style={{ flexDirection: "row", gap: theme.spacing.xs, flexWrap: "wrap" }}>
              <Badge label={RUNTIME_LABELS[model.entry.runtimeId] ?? model.entry.runtimeId} variant="neutral" size="small" />
              <Badge label={model.entry.offlineCapable ? "offline" : "online"} variant={model.entry.offlineCapable ? "success" : "warning"} size="small" />
              <Badge label={model.entry.license.id} variant="neutral" size="small" />
              {model.entry.recommended ? <Badge label="recommended" variant="accent" size="small" /> : null}
            </View>

            <Text variant="caption" color="textMuted">
              RAM {model.entry.minRamMb} MB min / {model.entry.recommendedRamMb} MB recommended · {model.entry.acceleration}
            </Text>
            <Text variant="caption" color="textMuted">
              Tasks: {model.entry.tasks.slice(0, 5).join(", ")}{model.entry.tasks.length > 5 ? "…" : ""}
            </Text>
            {!model.entry.bundled ? (
              <Text variant="caption" color="textMuted">
                SHA-256: {model.entry.checksumSha256.slice(0, 16)}…
              </Text>
            ) : null}

            {showProgress ? (
              <AiProgress
                label={download?.status === "verifying" ? "Verifying checksum" : "Downloading"}
                value={progress[model.entry.id] ?? download?.progress ?? 0}
              />
            ) : null}

            {blockedByRuntime ? (
              <Text variant="caption" color="warning">
                Runtime unavailable in this build: {RUNTIME_LABELS[model.entry.runtimeId]}. The model can stay in the catalog, but it cannot run until that runtime is compiled in.
              </Text>
            ) : null}
            {!model.compatibility.compatible && !blockedByRuntime && !installed ? (
              <Text variant="caption" color="warning">{model.compatibility.reasons.join(". ")}</Text>
            ) : null}
            {download?.lastError && download.status !== "completed" ? (
              <Text variant="caption" color="danger">{download.lastError}</Text>
            ) : null}

            <Divider />
            <View style={{ flexDirection: "row", gap: theme.spacing.sm, flexWrap: "wrap" }}>
              {canInstall ? (
                <Button
                  label={model.updateAvailable ? "Update" : "Download"}
                  size="sm"
                  icon={<Icon name="cloud-download-outline" size={16} color={theme.colors.onAccent} />}
                  onPress={() => void handleInstall(model)}
                  disabled={busy}
                  loading={busy}
                />
              ) : null}
              {download && ["downloading", "paused", "failed"].includes(download.status) ? (
                <Button label="Cancel" size="sm" variant="danger" onPress={() => { void cancelModelDownloadFor(model.entry.id).then(refresh); }} />
              ) : null}
              {download && ["paused", "failed", "cancelled"].includes(download.status) && !installed ? (
                <Button label="Resume" size="sm" variant="secondary" onPress={() => void handleInstall(model, true)} />
              ) : null}
              {installed && !model.entry.bundled ? (
                <Button label="Set default" size="sm" variant="secondary" onPress={() => { makeDefaultModel(model.entry.id); setNotice(`${model.entry.displayName} is the default.`); void refresh(); }} />
              ) : null}
              {model.previousVersion ? (
                <Button label="Rollback" size="sm" variant="ghost" onPress={() => void handleRollback(model)} />
              ) : null}
              {installed && !model.entry.bundled ? (
                <Button label="Remove" size="sm" variant="ghost" icon={<Icon name="trash-outline" size={16} color={theme.colors.danger} />} onPress={() => handleDelete(model)} />
              ) : null}
              {model.entry.license.url ? (
                <Button label="License" size="sm" variant="ghost" onPress={() => { void Linking.openURL(model.entry.license.url); }} />
              ) : null}
            </View>
          </GlassCard>
        );
      })}

      <GlassCard style={{ marginBottom: theme.spacing.xl, gap: theme.spacing.sm }}>
        <Text variant="captionStrong" color="accent">CLOUD PROVIDERS (OPTIONAL)</Text>
        <Text variant="caption" color="textMuted">
          API keys are never stored in the app. Configure an HTTPS backend you control; it holds provider credentials and enforces access.
        </Text>
        {providers.length ? (
          <View style={{ flexDirection: "row", gap: theme.spacing.sm, flexWrap: "wrap" }}>
            {providers.map((provider) => (
              <Chip
                key={provider.id}
                label={provider.displayName}
                selected={activeProvider?.id === provider.id}
                onPress={() => {
                  setSelectedProviderId(provider.id);
                  setProviderEndpoint(provider.endpoint);
                  setProviderModel(provider.model);
                }}
              />
            ))}
          </View>
        ) : null}
        {activeProvider ? (
          <>
            <Text variant="bodyStrong">{activeProvider.displayName}</Text>
            <Input label="HTTPS backend endpoint" value={providerEndpoint} onChangeText={setProviderEndpoint} autoCapitalize="none" />
            <Input label="Model name" value={providerModel} onChangeText={setProviderModel} autoCapitalize="none" />
            <View style={{ flexDirection: "row", gap: theme.spacing.sm, flexWrap: "wrap" }}>
              <Button label="Save backend" size="sm" variant="secondary" onPress={saveProvider} />
              <Button
                label={activeProvider.consentGranted ? "Revoke consent" : "Grant consent"}
                size="sm"
                variant={activeProvider.consentGranted ? "danger" : "primary"}
                onPress={() => {
                  setCloudConsent(activeProvider.id, !activeProvider.consentGranted);
                  if (!activeProvider.consentGranted) setCloudProviderEnabled(activeProvider.id, true);
                  void refresh();
                }}
              />
            </View>
            <Text variant="caption" color={activeProvider.consentGranted ? "success" : "warning"}>
              {activeProvider.consentGranted
                ? "Provider consented. Each request still asks before sending private content."
                : "Not consented. Cloud tasks will stay local or queued."}
            </Text>
          </>
        ) : (
          <Text variant="caption" color="textMuted">No provider preset available.</Text>
        )}
      </GlassCard>
    </Screen>
  );
};

export default ModelHubScreen;
