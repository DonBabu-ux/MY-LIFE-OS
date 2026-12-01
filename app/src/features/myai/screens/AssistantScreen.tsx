import React, { useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useTheme } from "@design";
import { Button, Chip, GlassCard, Header, Icon, Text } from "../../../components";
import { Screen } from "../../../components/layout/Screen";
import { uuidv4 } from "../../../security/uuid";
import { cancelAiJob, generateAiPdf, runTextTask } from "../../../services/ai/orchestrator";
import { getAiMode, getDefaultModel, setAiMode } from "../../../services/ai/modelManager";
import type { AiMode, AiTaskKind } from "../../../services/ai/types";
import { AiProgress } from "../components/AiProgress";
import { AiStatusBanner } from "../components/AiStatusBanner";
import { AiTextArea } from "../components/AiTextArea";
import { useAiCapabilities } from "../hooks/useAiCapabilities";

const TASKS: Array<{ kind: AiTaskKind; label: string }> = [
  { kind: "summarize", label: "Summarize" },
  { kind: "humanize", label: "Humanize" },
  { kind: "rewrite", label: "Rewrite" },
  { kind: "simplify", label: "Simplify" },
  { kind: "expand", label: "Expand" },
  { kind: "proofread", label: "Proofread" },
  { kind: "explain", label: "Explain" },
  { kind: "outline", label: "Outline" },
  { kind: "study_notes", label: "Study notes" },
  { kind: "questions", label: "Questions" },
  { kind: "flashcards", label: "Flashcards" },
  { kind: "document_analysis", label: "Analyse document" },
];

const MODES: Array<{ value: AiMode; label: string }> = [
  { value: "local", label: "Local" },
  { value: "automatic", label: "Automatic" },
  { value: "online", label: "Online" },
];

export const AssistantScreen: React.FC = () => {
  const theme = useTheme();
  const navigation = useNavigation<any>();
  const capabilities = useAiCapabilities();

  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [task, setTask] = useState<AiTaskKind>("summarize");
  const [mode, setMode] = useState<AiMode>(getAiMode());
  const [cloudConsent, setCloudConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const signalRef = useRef<{ cancelled: boolean }>({ cancelled: false });
  const streamedRef = useRef("");

  const model = getDefaultModel("llm");

  const [taskState, setTaskState] = useState<"idle" | "queued" | "blocked">("idle");

  const handleRun = async () => {
    if (!input.trim()) {
      setError("Add some source text first.");
      return;
    }
    if (mode !== "local" && !cloudConsent) {
      setError("Cloud processing requires explicit consent for this request.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    setTaskState("idle");
    setOutput("");
    setProgress(0);
    streamedRef.current = "";
    signalRef.current = { cancelled: false };
    const currentJobId = uuidv4();
    setJobId(currentJobId);
    try {
      const result = await runTextTask(task, input, {
        jobId: currentJobId,
        mode,
        allowCloudFallback: cloudConsent,
        queueWhenOffline: true,
        signal: signalRef.current,
        onToken: (token) => {
          streamedRef.current += token;
          setOutput(streamedRef.current);
        },
        onProgress: setProgress,
      });
      setOutput(streamedRef.current.trim() || result.output);
      setNotice("Output is editable. Export it when you are satisfied.");
    } catch (runError) {
      if (runError instanceof Error && runError.name === "AiTaskQueuedError") {
        setTaskState("queued");
        setNotice(`Queued: ${runError.message} You can retry from Model Hub → Pending tasks.`);
      } else {
        setError(runError instanceof Error ? runError.message : String(runError));
      }
    } finally {
      setBusy(false);
      setJobId(null);
    }
  };

  const handleCancel = async () => {
    signalRef.current.cancelled = true;
    if (jobId) await cancelAiJob(jobId);
    setBusy(false);
    setNotice("Generation cancelled. No partial AI output was saved.");
  };

  const handleExport = async () => {
    if (!output.trim()) return;
    setError(null);
    try {
      await generateAiPdf({
        title: `${TASKS.find((item) => item.kind === task)?.label ?? "AI writing"} — MyLifeOS`,
        blocks: [{ text: output }],
        sourceKind: "text",
        template: "professional",
        header: "MyAI Studio",
        footer: "Generated on device",
      });
      setNotice("PDF saved. Find it in PDF Studio and My Library.");
    } catch (exportError) {
      setError(exportError instanceof Error ? exportError.message : String(exportError));
    }
  };

  return (
    <Screen scroll>
      <Header
        title="AI Assistant"
        subtitle="Local-first writing, rewriting and analysis"
        onBack={() => navigation.goBack()}
        rightAction={{ icon: "PDF", onPress: () => navigation.navigate("AiPdfStudio") }}
      />

      <AiStatusBanner title="Local language model" capability={capabilities.llm} />

      <GlassCard intensity="strong" style={{ marginVertical: theme.spacing.lg, gap: theme.spacing.md }}>
        <Text variant="caption" color="textMuted">
          Routing: bundled Lite for basic writing when no local model is installed; downloaded models are preferred offline. Cloud runs only with a consented backend and your per-request permission.
        </Text>
        <Text variant="captionStrong" color="textMuted">TASK</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm }}>
          {TASKS.map((item) => (
            <Chip
              key={item.kind}
              label={item.label}
              selected={task === item.kind}
              disabled={busy}
              onPress={() => setTask(item.kind)}
            />
          ))}
        </View>

        <Text variant="captionStrong" color="textMuted">MODE</Text>
        <View style={{ flexDirection: "row", gap: theme.spacing.sm }}>
          {MODES.map((item) => (
            <Chip
              key={item.value}
              label={item.label}
              selected={mode === item.value}
              disabled={busy}
              onPress={() => {
                setMode(item.value);
                setAiMode(item.value);
              }}
            />
          ))}
        </View>

        {mode !== "local" ? (
          <Pressable onPress={() => setCloudConsent(!cloudConsent)} hitSlop={8}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: theme.spacing.sm }}>
              <Icon name={cloudConsent ? "checkmark-circle" : "close-outline"} size={18} color={cloudConsent ? theme.colors.success : theme.colors.textMuted} />
              <Text variant="caption" color="text">
                I explicitly allow this request to use the configured cloud provider.
              </Text>
            </View>
          </Pressable>
        ) : null}

        <AiTextArea
          label="Source text"
          value={input}
          onChangeText={setInput}
          placeholder="Paste lecture notes, an essay or a document excerpt"
          minHeight={160}
          editable={!busy}
        />

        <View style={{ flexDirection: "row", gap: theme.spacing.sm }}>
          <Button
            label="Generate"
            icon={<Icon name="sparkles" size={18} color={theme.colors.onAccent} />}
            onPress={handleRun}
            loading={busy}
            disabled={!input.trim()}
            style={{ flex: 1 }}
          />
          {busy ? (
            <Button label="Cancel" variant="danger" onPress={handleCancel} />
          ) : null}
        </View>
        {busy ? <AiProgress label="Working through the source" value={progress} /> : null}
        {model ? (
          <Text variant="caption" color="textMuted">Using installed model: {String(model.name)}</Text>
        ) : (
          <Text variant="caption" color="warning">No local model installed. Basic tasks use the built-in Lite engine; install a model in Model Hub for higher quality.</Text>
        )}
        {notice ? <Text variant="caption" color={taskState === "queued" ? "warning" : "success"}>{notice}</Text> : null}
        {error ? <Text variant="caption" color="danger">{error}</Text> : null}
      </GlassCard>

      <GlassCard style={{ gap: theme.spacing.md, marginBottom: theme.spacing.lg }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text variant="bodyStrong">Editable output</Text>
          <Button label="Export PDF" variant="secondary" size="sm" onPress={handleExport} disabled={!output.trim()} />
        </View>
        <AiTextArea
          value={output}
          onChangeText={setOutput}
          placeholder="AI output appears here and can be edited before export"
          minHeight={220}
          editable={!busy}
        />
        {notice ? <Text variant="caption" color="success">{notice}</Text> : null}
        {error ? <Text variant="caption" color="danger">{error}</Text> : null}
      </GlassCard>
    </Screen>
  );
};

export default AssistantScreen;
