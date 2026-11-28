import React, { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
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
import { checkAndroidPermission, requestAppPermission } from "../../../permissions";
import {
  addRecordingMarker,
  finishLectureRecording,
  listLectureRecordings,
  listRecordingSegments,
  pauseLectureRecording,
  processLectureRecording,
  recoverInterruptedRecordings,
  resumeLectureRecording,
  startLectureRecording,
  syncLectureRecording,
} from "../../../services/ai/orchestrator";
import { getDefaultModel } from "../../../services/ai/modelManager";
import {
  playAiRecording,
  stopAiPlayback,
  subscribeToPlaybackFinished,
  subscribeToRecordingLevels,
  subscribeToRecordingStopped,
} from "../../../services/ai/nativeBridge";
import type { AiRow } from "../../../db/repositories/aiRepositories";
import { AiProgress } from "../components/AiProgress";
import { AiStatusBanner } from "../components/AiStatusBanner";
import { AiTextArea } from "../components/AiTextArea";
import { Waveform } from "../components/Waveform";
import { useAiCapabilities } from "../hooks/useAiCapabilities";

type RecorderStatus = "idle" | "recording" | "paused" | "stopped";

const formatDuration = (ms: number): string => {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return [hours, minutes, seconds].map((part) => String(part).padStart(2, "0")).join(":");
};

const formatBytes = (bytes: number): string => {
  if (bytes <= 0) return "0 MB";
  const value = bytes / (1024 * 1024);
  return `${value.toFixed(value >= 10 ? 0 : 1)} MB`;
};

const audioPathFor = (recording: AiRow): string | null => {
  const segments = listRecordingSegments(String(recording.id));
  const segment = segments.find((item) => typeof item.path === "string" && item.path.endsWith(".m4a"));
  return segment ? String(segment.path) : null;
};

export const RecorderScreen: React.FC = () => {
  const theme = useTheme();
  const navigation = useNavigation<any>();
  const capabilities = useAiCapabilities();

  const [title, setTitle] = useState("University lecture");
  const [subject, setSubject] = useState("");
  const [quality, setQuality] = useState("medium");
  const [status, setStatus] = useState<RecorderStatus>("idle");
  const [recordingId, setRecordingId] = useState<string | null>(null);
  const [storagePath, setStoragePath] = useState("");
  const [levels, setLevels] = useState<number[]>([]);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [startedAt, setStartedAt] = useState(0);
  const [markerLabel, setMarkerLabel] = useState("Important moment");
  const [markers, setMarkers] = useState<Array<{ label: string; atMs: number }>>([]);
  const [recordings, setRecordings] = useState<AiRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [stage, setStage] = useState("");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const elapsedRef = useRef(0);

  const refreshRecordings = useCallback(() => {
    setRecordings(listLectureRecordings(30));
  }, []);

  useEffect(() => {
    refreshRecordings();
  }, [refreshRecordings]);

  useEffect(() => {
    elapsedRef.current = elapsedMs;
  }, [elapsedMs]);

  useEffect(() => {
    if (status !== "recording") return;
    const timer = setInterval(() => {
      if (startedAt > 0) setElapsedMs(Date.now() - startedAt);
    }, 500);
    return () => clearInterval(timer);
  }, [status, startedAt]);

  useEffect(() => {
    if (!recordingId) return;
    return subscribeToRecordingLevels(recordingId, (amplitude) => {
      setLevels((current) => [...current.slice(-79), amplitude]);
    });
  }, [recordingId]);

  useEffect(() => subscribeToRecordingStopped((event) => {
    if (!event.recordingId) return;
    void syncLectureRecording(event.recordingId, event.path)
      .then(refreshRecordings)
      .catch(() => undefined);
    setStatus((current) => (current === "recording" || current === "paused" ? "stopped" : current));
    if (event.recordingId === recordingId && event.path) setStoragePath(event.path);
  }), [recordingId, refreshRecordings]);

  useEffect(() => subscribeToPlaybackFinished(() => setPlayingId(null)), []);

  const ensureMicrophone = async (): Promise<boolean> => {
    const alreadyGranted = await checkAndroidPermission("microphone");
    if (alreadyGranted) return true;
    return requestAppPermission("microphone");
  };

  const handleStart = async () => {
    setError(null);
    const granted = await ensureMicrophone();
    if (!granted) {
      setError("Microphone access is required before recording. You can grant it in Permissions.");
      return;
    }
    setBusy(true);
    try {
      const effectiveTitle = title.trim() || `Lecture ${new Date().toLocaleDateString()}`;
      const id = await startLectureRecording({
        title: effectiveTitle,
        subject: subject.trim() || undefined,
        quality,
      });
      setRecordingId(id);
      setStatus("recording");
      setElapsedMs(0);
      setStartedAt(Date.now());
      setLevels([]);
      setMarkers([]);
      setStoragePath("");
      refreshRecordings();
    } catch (startError) {
      setError(startError instanceof Error ? startError.message : String(startError));
    } finally {
      setBusy(false);
    }
  };

  const handlePause = async () => {
    try {
      await pauseLectureRecording();
      setElapsedMs(elapsedRef.current);
      setStatus("paused");
    } catch (pauseError) {
      setError(pauseError instanceof Error ? pauseError.message : String(pauseError));
    }
  };

  const handleResume = async () => {
    try {
      await resumeLectureRecording();
      setStartedAt(Date.now() - elapsedRef.current);
      setStatus("recording");
    } catch (resumeError) {
      setError(resumeError instanceof Error ? resumeError.message : String(resumeError));
    }
  };

  const handleStop = async () => {
    if (!recordingId) return;
    setBusy(true);
    try {
      const result = await finishLectureRecording(recordingId);
      setStoragePath(result.path);
      setElapsedMs(result.durationMs);
      setStatus("stopped");
      refreshRecordings();
    } catch (stopError) {
      setError(stopError instanceof Error ? stopError.message : String(stopError));
    } finally {
      setBusy(false);
    }
  };

  const handleMarker = async () => {
    try {
      await addRecordingMarker(markerLabel.trim() || "Important moment");
      setMarkers((current) => [...current, { label: markerLabel.trim() || "Important moment", atMs: elapsedRef.current }]);
    } catch (markerError) {
      setError(markerError instanceof Error ? markerError.message : String(markerError));
    }
  };

  const handleProcess = async () => {
    if (!recordingId || !storagePath) {
      setError("Stop the recording before creating its lecture pack.");
      return;
    }
    setProcessing(true);
    setProgress(0);
    setError(null);
    try {
      await processLectureRecording({
        recordingId,
        audioPath: storagePath,
        title: title.trim() || "Lecture",
        onProgress: (nextStage, value) => {
          setStage(nextStage);
          setProgress(value);
        },
      });
      refreshRecordings();
    } catch (processError) {
      setError(processError instanceof Error ? processError.message : String(processError));
    } finally {
      setProcessing(false);
    }
  };

  const handlePlay = async (recording: AiRow) => {
    if (playingId === String(recording.id)) {
      await stopAiPlayback();
      setPlayingId(null);
      return;
    }
    const path = audioPathFor(recording);
    if (!path) {
      setError("This recording has no playable segment yet.");
      return;
    }
    try {
      await playAiRecording(path);
      setPlayingId(String(recording.id));
    } catch (playError) {
      setError(playError instanceof Error ? playError.message : String(playError));
    }
  };

  const handleRecover = async () => {
    try {
      const count = await recoverInterruptedRecordings();
      refreshRecordings();
      setError(count > 0 ? `Rebuilt metadata for ${count} recording(s).` : "No interrupted recordings found.");
    } catch (recoverError) {
      setError(recoverError instanceof Error ? recoverError.message : String(recoverError));
    }
  };

  const asrModel = getDefaultModel("asr");
  const llmModel = getDefaultModel("llm");
  const isActive = status === "recording" || status === "paused";

  return (
    <Screen scroll>
      <Header
        title="Lecture Recorder"
        subtitle="Native foreground recording with durable segments"
        onBack={() => navigation.goBack()}
        rightAction={{ icon: "Models", onPress: () => navigation.navigate("AiModelManager") }}
      />

      <AiStatusBanner title="Foreground recorder" capability={capabilities.recorder} />

      <GlassCard intensity="strong" style={{ marginVertical: theme.spacing.lg, gap: theme.spacing.md }}>
        <Text variant="captionStrong" color="textMuted">
          {status === "recording" ? "RECORDING" : status === "paused" ? "PAUSED" : status === "stopped" ? "SAVED" : "READY"}
        </Text>
        <Text variant="display" color="text" style={{ textAlign: "center" }}>
          {formatDuration(elapsedMs)}
        </Text>
        <Waveform levels={levels} active={status === "recording"} />

        <View style={{ flexDirection: "row", gap: theme.spacing.sm, justifyContent: "center" }}>
          {status !== "recording" && status !== "paused" ? (
            <Button label="Start" icon={<Icon name="mic" size={18} color={theme.colors.onAccent} />} onPress={handleStart} loading={busy} />
          ) : null}
          {status === "recording" ? (
            <Button label="Pause" variant="secondary" icon={<Icon name="pause" size={18} color={theme.colors.text} />} onPress={handlePause} />
          ) : null}
          {status === "paused" ? (
            <Button label="Resume" icon={<Icon name="play" size={18} color={theme.colors.onAccent} />} onPress={handleResume} />
          ) : null}
          {isActive ? (
            <Button label="Stop" variant="danger" icon={<Icon name="stop" size={18} color={theme.colors.onAccent} />} onPress={handleStop} loading={busy} />
          ) : null}
        </View>

        {isActive ? (
          <View style={{ gap: theme.spacing.sm }}>
            <AiTextArea
              label="Important moment"
              value={markerLabel}
              onChangeText={setMarkerLabel}
              minHeight={56}
              placeholder="e.g. Exam hint"
            />
            <Button label="Add marker" variant="secondary" size="sm" onPress={handleMarker} />
            {markers.length > 0 ? (
              <Text variant="caption" color="textMuted">
                Markers: {markers.map((marker) => `${formatDuration(marker.atMs)} ${marker.label}`).join(" · ")}
              </Text>
            ) : null}
          </View>
        ) : null}
      </GlassCard>

      <GlassCard style={{ marginBottom: theme.spacing.lg, gap: theme.spacing.md }}>
        <Text variant="bodyStrong">Recording details</Text>
        <AiTextArea label="Title" value={title} onChangeText={setTitle} minHeight={56} />
        <AiTextArea label="Subject" value={subject} onChangeText={setSubject} minHeight={56} placeholder="Optional" />
        <View style={{ gap: theme.spacing.sm }}>
          <Text variant="captionStrong" color="textMuted">Quality</Text>
          <View style={{ flexDirection: "row", gap: theme.spacing.sm }}>
            {["low", "medium", "high"].map((option) => (
              <Chip key={option} label={option} selected={quality === option} onPress={() => setQuality(option)} />
            ))}
          </View>
        </View>
        <Text variant="caption" color="textMuted">
          Whisper: {asrModel ? "installed" : "not installed"} · LLM: {llmModel ? "installed" : "not installed"}
        </Text>
      </GlassCard>

      {error ? (
        <GlassCard style={{ marginBottom: theme.spacing.lg }}>
          <Text variant="caption" color="warning">{error}</Text>
        </GlassCard>
      ) : null}

      {processing ? (
        <GlassCard style={{ marginBottom: theme.spacing.lg }}>
          <AiProgress label={stage || "Processing"} value={progress} />
        </GlassCard>
      ) : null}

      {status === "stopped" && recordingId ? (
        <Button
          label="Create full lecture pack"
          icon={<Icon name="sparkles" size={18} color={theme.colors.onAccent} />}
          onPress={handleProcess}
          loading={processing}
          fullWidth
          style={{ marginBottom: theme.spacing.lg }}
        />
      ) : null}

      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: theme.spacing.sm }}>
        <Text variant="h3">Recording history</Text>
        <Pressable onPress={handleRecover} hitSlop={8}>
          <Text variant="captionStrong" color="accent">Recover</Text>
        </Pressable>
      </View>

      {recordings.length === 0 ? (
        <GlassCard intensity="subtle">
          <Text variant="caption" color="textMuted">No recordings yet. Your lectures will appear here.</Text>
        </GlassCard>
      ) : (
        recordings.map((recording) => (
          <GlassCard key={String(recording.id)} style={{ marginBottom: theme.spacing.sm, gap: theme.spacing.sm }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: theme.spacing.sm }}>
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">{String(recording.title)}</Text>
                <Text variant="caption" color="textMuted">
                  {recording.subject ? `${recording.subject} · ` : ""}{formatDuration(Number(recording.duration_ms || 0))} · {formatBytes(Number(recording.size_bytes || 0))}
                </Text>
              </View>
              <Badge label={String(recording.status ?? "stopped")} variant={recording.status === "recording" ? "warning" : "success"} size="small" />
            </View>
            <Divider />
            <Button
              label={playingId === String(recording.id) ? "Stop playback" : "Play"}
              variant="ghost"
              size="sm"
              icon={<Icon name={playingId === String(recording.id) ? "stop" : "play"} size={16} color={theme.colors.accent} />}
              onPress={() => void handlePlay(recording)}
            />
          </GlassCard>
        ))
      )}
    </Screen>
  );
};

export default RecorderScreen;
