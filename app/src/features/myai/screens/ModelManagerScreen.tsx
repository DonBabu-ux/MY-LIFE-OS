import React, { useCallback, useEffect, useState } from "react";
import { Alert, View } from "react-native";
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
  Text,
} from "../../../components";
import { Screen } from "../../../components/layout/Screen";
import type { AiRow } from "../../../db/repositories/aiRepositories";
import {
  cancelModelDownload,
  deleteModel,
  downloadModel,
  getAiMode,
  getAllowMobileDownloads,
  getLlmBackend,
  getStorage,
  isModelDownloading,
  listModels,
  setAiMode,
  setAllowMobileDownloads,
  setDefaultModel,
  setLlmBackend,
} from "../../../services/ai/modelManager";
import type { AiMode } from "../../../services/ai/types";
import { AiProgress } from "../components/AiProgress";
import { useAiCapabilities } from "../hooks/useAiCapabilities";

const formatBytes = (bytes: number): string => {
  if (bytes <= 0) return "Unknown";
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(unit === 0 ? 0 : 1)} ${units[unit]}`;
};

const statusTone = (status: string): "success" | "warning" | "danger" | "neutral" => {
  if (status === "ready") return "success";
  if (status === "downloading" || status === "queued" || status === "running") return "warning";
  if (status === "error" || status === "verification_failed") return "danger";
  return "neutral";
};

export const ModelManagerScreen: React.FC = () => {
  const theme = useTheme();
  const navigation = useNavigation<any>();
  const capabilities = useAiCapabilities();

  const [models, setModels] = useState<AiRow[]>([]);
  const [storage, setStorage] = useState({ availableBytes: 0, totalBytes: 0 });
  const [mode, setMode] = useState<AiMode>(getAiMode());
  const [backend, setBackend] = useState<"CPU" | "GPU">(getLlmBackend() === "GPU" ? "GPU" : "CPU");
  const [allowMobile, setAllowMobile] = useState(false);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);
  const [, setTick] = useState(0);

  const refresh = useCallback(() => {
    setModels(listModels());
    void getStorage().then(setStorage);
    void getAllowMobileDownloads().then(setAllowMobile);
    setTick((value) => value + 1);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const handleDownload = async (model: AiRow) => {
    const size = Number(model.size_bytes || 0);
    if (storage.availableBytes > 0 && size > storage.availableBytes) {
      Alert.alert(
        "Not enough storage",
        `${String(model.name)} needs ${formatBytes(size)}, but only ${formatBytes(storage.availableBytes)} is free.`,
      );
      return;
    }
    setError(null);
    setProgress((current) => ({ ...current, [String(model.id)]: 0 }));
    try {
      await downloadModel(String(model.id), (value) => {
        setProgress((current) => ({ ...current, [String(model.id)]: value }));
      });
      refresh();
    } catch (downloadError) {
      setError(downloadError instanceof Error ? downloadError.message : String(downloadError));
      refresh();
    }
  };

  const handleCancel = async (model: AiRow) => {
    try {
      await cancelModelDownload(String(model.id));
      refresh();
    } catch (cancelError) {
      setError(cancelError instanceof Error ? cancelError.message : String(cancelError));
    }
  };

  const handleDelete = (model: AiRow) => {
    Alert.alert(
      "Delete model",
      `Remove ${String(model.name)} from this device? Your records and metadata remain untouched.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            void deleteModel(String(model.id)).then(refresh).catch((deleteError: unknown) => {
              setError(deleteError instanceof Error ? deleteError.message : String(deleteError));
            });
          },
        },
      ],
    );
  };

  return (
    <Screen scroll>
      <Header
        title="Model Manager"
        subtitle="Explicit downloads, verified files and runtime status"
        onBack={() => navigation.goBack()}
      />

      <GlassCard intensity="strong" style={{ marginBottom: theme.spacing.lg, gap: theme.spacing.md }}>
        <Text variant="captionStrong" color="accent">DEVICE READINESS</Text>
        <Text variant="h2">Available storage: {formatBytes(storage.availableBytes)}</Text>
        <Text variant="caption" color="textMuted">Total storage: {formatBytes(storage.totalBytes)}</Text>
        <View style={{ gap: theme.spacing.sm }}>
          <Text variant="captionStrong" color="textMuted">AI MODE</Text>
          <View style={{ flexDirection: "row", gap: theme.spacing.sm }}>
            {(["local", "automatic", "online"] as AiMode[]).map((item) => (
              <Chip key={item} label={item} selected={mode === item} onPress={() => { setMode(item); setAiMode(item); }} />
            ))}
          </View>
          <Text variant="caption" color="textMuted">
            Cloud fallback also requires explicit consent on every AI Assistant request.
          </Text>
        </View>
        <View style={{ gap: theme.spacing.sm }}>
          <Text variant="captionStrong" color="textMuted">LLM BACKEND</Text>
          <View style={{ flexDirection: "row", gap: theme.spacing.sm }}>
            {(["CPU", "GPU"] as const).map((item) => (
              <Chip key={item} label={item} selected={backend === item} onPress={() => { setBackend(item); setLlmBackend(item); }} />
            ))}
          </View>
          <Text variant="caption" color="textMuted">
            GPU/NPU performance must be benchmarked on the device before relying on it.
          </Text>
        </View>
        <Text variant="caption" color={capabilities.llm.available ? "success" : "warning"}>
          LiteRT-LM: {capabilities.llm.available ? capabilities.llm.runtimeVersion ?? "available" : capabilities.llm.reason}
        </Text>
        <View style={{ gap: theme.spacing.xs }}>
          <Text variant="captionStrong" color="textMuted">ENGINE STATUS</Text>
          {([
            ["Language model", capabilities.llm],
            ["Whisper ASR", capabilities.asr],
            ["Live ASR", capabilities.liveAsr],
            ["Recorder", capabilities.recorder],
            ["Document scanner", capabilities.scanner],
            ["OCR", capabilities.ocr],
            ["PDF", capabilities.pdf],
            ["Cloud provider", capabilities.cloud],
          ] as const).map(([label, capability]) => (
            <View key={label} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: theme.spacing.sm }}>
              <Text variant="caption" style={{ flex: 1 }}>{label}: {capability.available ? capability.runtimeVersion ?? "available" : capability.reason}</Text>
              <Badge label={capability.available ? "ready" : "unavailable"} variant={capability.available ? "success" : "neutral"} size="small" />
            </View>
          ))}
          <Text variant="caption" color="textMuted">
            Office file generation uses the native PDF, sheet, slide and bitmap engines. No engine downloads itself.
          </Text>
          <Badge label="Device benchmark: pending" variant="warning" size="small" />
        </View>
        <View style={{ gap: theme.spacing.sm }}>
          <Text variant="captionStrong" color="textMuted">MODEL DOWNLOAD NETWORK</Text>
          <View style={{ flexDirection: "row", gap: theme.spacing.sm }}>
            <Chip label="Wi-Fi only" selected={!allowMobile} onPress={() => { setAllowMobile(false); void setAllowMobileDownloads(false); }} />
            <Chip label="Allow mobile data" selected={allowMobile} onPress={() => { setAllowMobile(true); void setAllowMobileDownloads(true); }} />
          </View>
          <Text variant="caption" color="textMuted">Downloads default to Wi-Fi/Ethernet. Mobile data is an explicit persisted opt-in.</Text>
        </View>
      </GlassCard>

      {error ? (
        <GlassCard style={{ marginBottom: theme.spacing.lg }}>
          <Text variant="caption" color="danger">{error}</Text>
        </GlassCard>
      ) : null}

      <GlassCard intensity="regular" style={{ marginBottom: theme.spacing.lg, gap: theme.spacing.sm }}>
        <Text variant="captionStrong" color="accent">OPTIONAL EXPERIMENTAL MODELS</Text>
        <Text variant="caption" color="textMuted">
          BRIA RMBG-2.0 (CC BY-NC), NLLB-200 distilled (CC BY-NC, research use) and unresolved Real-ESRGAN weights are
          not listed as installable defaults. They require a separate licence decision, verified source and device
          benchmark before any explicit download. See MODEL_LICENSES.md.
        </Text>
      </GlassCard>

      {models.map((model) => {
        const status = String(model.status ?? "not_installed");
        const downloading = isModelDownloading(String(model.id)) || status === "downloading";
        const ready = status === "ready" && Boolean(model.local_path);
        return (
          <GlassCard key={String(model.id)} style={{ marginBottom: theme.spacing.md, gap: theme.spacing.sm }}>
            <View style={{ flexDirection: "row", alignItems: "flex-start", gap: theme.spacing.sm }}>
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">{String(model.name)}</Text>
                <Text variant="caption" color="textMuted">
                  {String(model.kind).toUpperCase()} · v{String(model.version ?? "1")} · {formatBytes(Number(model.size_bytes || 0))}
                </Text>
                <Text variant="caption" color="textMuted">{String(model.runtime_compatibility ?? "unknown runtime")}</Text>
                {model.checksum_sha256 ? (
                  <Text variant="caption" color="textMuted">SHA-256: {String(model.checksum_sha256).slice(0, 16)}…</Text>
                ) : null}
              </View>
              <Badge label={status.replace(/_/g, " ")} variant={statusTone(status)} size="small" />
            </View>
            {model.is_default === 1 ? <Badge label="Default" variant="accent" size="small" /> : null}
            {downloading ? <AiProgress label="Downloading and verifying" value={progress[String(model.id)] ?? 0} /> : null}
            <Divider />
            <View style={{ flexDirection: "row", gap: theme.spacing.sm, flexWrap: "wrap" }}>
              {!ready ? (
                <Button
                  label={downloading ? "Downloading" : "Download"}
                  size="sm"
                  icon={<Icon name="cloud-download-outline" size={16} color={theme.colors.onAccent} />}
                  onPress={() => void handleDownload(model)}
                  disabled={downloading}
                  loading={downloading}
                />
              ) : null}
              {downloading ? (
                <Button label="Cancel" size="sm" variant="danger" onPress={() => void handleCancel(model)} />
              ) : null}
              {ready ? (
                <Button label="Set default" size="sm" variant="secondary" onPress={() => { setDefaultModel(String(model.id)); refresh(); }} />
              ) : null}
              {ready ? (
                <Button label="Delete" size="sm" variant="ghost" icon={<Icon name="trash-outline" size={16} color={theme.colors.danger} />} onPress={() => handleDelete(model)} />
              ) : null}
            </View>
            {String(model.id).includes("E4B") ? (
              <Text variant="caption" color="warning">
                Optional upgrade only. Benchmark E2B on this device before installing E4B.
              </Text>
            ) : null}
          </GlassCard>
        );
      })}
    </Screen>
  );
};

export default ModelManagerScreen;
