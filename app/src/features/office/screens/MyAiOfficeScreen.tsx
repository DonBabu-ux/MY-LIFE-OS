import React, { useCallback, useState } from "react";
import { Alert, ScrollView, StyleSheet, TextInput, View } from "react-native";
import DocumentPicker from "react-native-document-picker";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useTheme } from "@design";
import { Badge, Button, Chip, GlassCard, Header, Text } from "../../../components";
import { Screen } from "../../../components/layout/Screen";
import { documentFolderRepository, officeDocumentRepository, type OfficeRow } from "../../../db/repositories/officeRepositories";
import { Routes } from "../../../navigation/routes";
import { getAiCapabilities, runAiTask } from "../../../services/ai/orchestrator";
import {
  createDocxDocument,
  createTextDocument,
  generateStructuredDocument,
  listOfficeJobs,
  listTranslationJobs,
  runDocumentToPresentationWorkflow,
  runLectureWorkflow,
  runPdfResearchWorkflow,
  runScanToDocumentWorkflow,
  runSpreadsheetInsightsWorkflow,
  runTextToDocumentWorkflow,
  spellcheckText,
  translateOfficeDocument,
  translateText,
  type DocumentSource,
} from "../../../services/office";

type TaskKey = "summarize" | "rewrite" | "proofread" | "explain" | "simplify" | "expand" | "outline";

const TASKS: Array<{ key: TaskKey; label: string }> = [
  { key: "summarize", label: "Summarize" },
  { key: "rewrite", label: "Rewrite" },
  { key: "proofread", label: "Proofread" },
  { key: "explain", label: "Explain" },
  { key: "simplify", label: "Simplify" },
  { key: "expand", label: "Expand" },
  { key: "outline", label: "Outline" },
];

const WORKFLOWS = ["lecture", "scan", "pdf_research", "professional_document", "presentation", "insights"] as const;
type WorkflowKey = (typeof WORKFLOWS)[number];

const WORKFLOW_LABELS: Record<WorkflowKey, string> = {
  lecture: "A · Lecture → Study Package",
  scan: "B · Scan → Editable Document",
  pdf_research: "C · PDF → Research Assistant",
  professional_document: "D · Text → Professional Document",
  presentation: "E · Document → Presentation",
  insights: "F · Spreadsheet → Insights",
};

const STATUS_TONE = (status: string): "success" | "warning" | "danger" | "neutral" => {
  if (status === "completed") return "success";
  if (status === "running" || status === "queued") return "warning";
  if (status === "failed") return "danger";
  return "neutral";
};

export const MyAiOfficeScreen: React.FC = () => {
  const theme = useTheme();
  const navigation = useNavigation<any>();
  const [prompt, setPrompt] = useState("");
  const [output, setOutput] = useState("");
  const [targetLanguage, setTargetLanguage] = useState("English");
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [documents, setDocuments] = useState<OfficeRow[]>([]);
  const [sources, setSources] = useState<DocumentSource[]>([]);
  const [lastDocumentId, setLastDocumentId] = useState<string | null>(null);
  const [workflow, setWorkflow] = useState<WorkflowKey>("lecture");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const caps = getAiCapabilities();

  const refresh = useCallback(() => {
    setDocuments(officeDocumentRepository.list(80));
    setLastDocumentId((current) => current ?? null);
  }, []);
  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  const runTask = async (task: TaskKey) => {
    if (!prompt.trim()) return;
    setBusy(true);
    setNotice(null);
    try {
      const result = await runAiTask({ task, text: prompt.trim() });
      setOutput(result.text);
      setNotice(`Saved output reference: ${result.ref}`);
    } catch (error) {
      Alert.alert("AI task failed", error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };

  const requireDocument = (kinds?: string[]): string => {
    if (!selectedDocId) throw new Error("Select a document from the local library first.");
    if (kinds) {
      const doc = officeDocumentRepository.get(selectedDocId);
      if (!doc || !kinds.includes(String(doc.kind))) throw new Error(`Select a ${kinds.join(" or ")} document.`);
    }
    return selectedDocId;
  };

  const runWorkflow = async () => {
    setBusy(true);
    setNotice(null);
    setSources([]);
    try {
      if (workflow === "lecture") {
        if (!prompt.trim()) throw new Error("Paste a transcript in the input field first.");
        const result = await runLectureWorkflow({ transcript: prompt.trim(), title: `Lecture ${new Date().toLocaleDateString()}` });
        setOutput(result.outputs.map((item) => `## ${item.label}\n${item.text}`).join("\n\n"));
        setLastDocumentId(result.outputs[0]?.documentId ?? result.originalId);
        setNotice(`Saved the original transcript${result.timestampedId ? ", timestamped transcript" : ""} and ${result.outputs.length} study outputs.`);
      } else if (workflow === "scan") {
        const picked = await DocumentPicker.pickSingle({ type: [DocumentPicker.types.images], copyTo: "cachesDirectory" });
        const result = await runScanToDocumentWorkflow({
          sourcePath: ((picked as any).fileCopyUri ?? picked.uri) as string,
          name: picked.name ?? `scan-${Date.now()}.jpg`,
        });
        setOutput(result.text);
        setLastDocumentId(result.editableDocumentId);
        setNotice("OCR text and an editable DOCX were saved locally.");
      } else if (workflow === "pdf_research") {
        const documentId = requireDocument(["pdf", "document", "transcript", "scan"]);
        const result = await runPdfResearchWorkflow(documentId, prompt.trim() || "Summarise the grounded findings in this document.");
        setOutput(result.answer);
        setSources(result.sources);
        setNotice(`${result.sources.length} local source passage(s) cited.`);
      } else if (workflow === "professional_document") {
        if (!prompt.trim()) throw new Error("Write a brief in the input field first.");
        const result = await runTextToDocumentWorkflow({ brief: prompt.trim(), title: `Professional Document ${new Date().toLocaleDateString()}` });
        setOutput(result.text);
        setLastDocumentId(result.documentId);
        setNotice("A real DOCX was created and remains editable.");
      } else if (workflow === "presentation") {
        const sourceText = prompt.trim();
        if (!selectedDocId && !sourceText) throw new Error("Select a document or paste source text.");
        const result = await runDocumentToPresentationWorkflow({
          title: `Presentation ${new Date().toLocaleDateString()}`,
          documentId: selectedDocId ?? undefined,
          text: sourceText || undefined,
        });
        setOutput(result.outline);
        setLastDocumentId(result.presentationId);
        setNotice("Editable PPTX slides were created from the outline.");
      } else {
        const documentId = requireDocument(["spreadsheet"]);
        const result = await runSpreadsheetInsightsWorkflow({ documentId, explain: caps.llmAvailable });
        setOutput(result.explanation ?? result.stats);
        setLastDocumentId(result.insightId);
        setNotice(caps.llmAvailable ? "Local statistics and AI explanation were saved." : "Local statistics were saved; install an LLM for explanation.");
      }
      refresh();
    } catch (error) {
      if (!DocumentPicker.isCancel(error)) Alert.alert(`${WORKFLOW_LABELS[workflow]} failed`, error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };

  const runTranslation = async () => {
    if (!targetLanguage.trim()) return;
    setBusy(true);
    setNotice(null);
    try {
      const result = selectedDocId && !prompt.trim()
        ? await translateOfficeDocument({ documentId: selectedDocId, targetLanguage: targetLanguage.trim() })
        : await translateText({
            text: prompt.trim(),
            targetLanguage: targetLanguage.trim(),
            documentId: selectedDocId ?? null,
          });
      setOutput(result.text);
      setLastDocumentId(result.documentId);
      setNotice(`Translation job ${result.translationId} completed; no cloud request was made.`);
      refresh();
    } catch (error) {
      Alert.alert("Translation failed", error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };

  const runStructured = async () => {
    if (!prompt.trim()) return;
    setBusy(true);
    try {
      const result = await generateStructuredDocument({ brief: prompt.trim(), title: `Structured Document ${new Date().toLocaleDateString()}` });
      setOutput(result.raw);
      setLastDocumentId(result.documentId);
      setNotice(`${result.sections.length} editable DOCX section(s) generated.`);
      refresh();
    } catch (error) {
      Alert.alert("Generation failed", error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };

  const runSpellcheck = async () => {
    if (!prompt.trim()) return;
    setBusy(true);
    try {
      const result = await spellcheckText({ text: prompt.trim(), title: `Spellcheck Review ${new Date().toLocaleDateString()}` });
      setOutput(result.suggestions);
      setLastDocumentId(result.documentId);
      setNotice("Original and suggested edits were saved in a review DOCX.");
      refresh();
    } catch (error) {
      Alert.alert("Spellcheck failed", error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };

  const saveOutput = async (extension: "docx" | "txt") => {
    if (!output.trim()) return;
    const id = extension === "docx"
      ? await createDocxDocument({ title: "AI Office Output", sections: [{ body: output }], sourceKind: "ai_office" })
      : await createTextDocument({ title: "AI Office Output", content: output, extension: "txt", kind: "ai_generated", sourceKind: "ai_office" });
    setLastDocumentId(id);
    refresh();
    Alert.alert("Saved", "The output was saved in MyFiles.");
  };

  const jobs = [...listOfficeJobs(undefined, 5), ...listTranslationJobs(undefined, 5)]
    .sort((left, right) => String(right.created_at).localeCompare(String(left.created_at)))
    .slice(0, 6);
  const selectedDoc = documents.find((row) => String(row.id) === selectedDocId);
  const folders = documentFolderRepository.list().length;

  return (
    <Screen edges={["top"]} style={styles.screen}>
      <Header
        title="MyAI Office"
        subtitle="Local-first writing, translation and document workflows"
        showBack
        onBack={() => navigation.goBack()}
        right={<Badge label={caps.mode} variant="accent" size="small" />}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <GlassCard intensity="regular" style={styles.card}>
          <Text variant="bodyStrong">Local engine</Text>
          <Text variant="caption" color={caps.llmAvailable ? "success" : "warning"}>
            LLM: {caps.llmAvailable ? `installed${caps.loadedLlmModelId ? ` · loaded ${caps.loadedLlmModelId}` : " · lazy-loaded per task"}` : "not installed"}
          </Text>
          <Text variant="caption" color="textMuted">
            Whisper: {caps.whisperAvailable ? "installed" : "not installed"} · OCR/PDF: native engines · Folders: {folders}
          </Text>
          <Text variant="caption" color="textMuted">
            Automatic mode never uses the cloud unless the caller records explicit per-request consent. These office
            actions request local processing only.
          </Text>
          {lastDocumentId ? <Button label="Open last saved output" size="small" variant="secondary" onPress={() => navigation.navigate(Routes.OfficeDocument, { id: lastDocumentId })} /> : null}
        </GlassCard>

        <GlassCard intensity="regular" style={styles.card}>
          <Text variant="bodyStrong">Source library</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {documents.map((doc) => (
              <Chip
                key={String(doc.id)}
                label={`${String(doc.kind).slice(0, 4)}: ${String(doc.title).slice(0, 20)}`}
                selected={selectedDocId === String(doc.id)}
                onPress={() => setSelectedDocId(String(doc.id))}
              />
            ))}
          </ScrollView>
          {selectedDoc ? <Text variant="caption" color="textMuted">Selected: {String(selectedDoc.title)}</Text> : null}
          {selectedDoc ? <Button label="Ask this document" size="small" variant="ghost" onPress={() => navigation.navigate(Routes.DocumentChat, { id: selectedDocId })} /> : null}
        </GlassCard>

        <GlassCard intensity="regular" style={styles.card}>
          <TextInput value={prompt} onChangeText={setPrompt} multiline placeholder="Paste text, a transcript, a brief or a research question..." placeholderTextColor={theme.colors.textMuted} style={[styles.input, styles.inputText, { color: theme.colors.text, borderColor: theme.colors.border }]} />
          <Text variant="caption" color="textMuted">Output is editable before you save or export it.</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {TASKS.map((task) => (
              <Button key={task.key} label={task.label} size="small" variant="secondary" disabled={busy || !prompt.trim()} onPress={() => void runTask(task.key)} />
            ))}
          </ScrollView>
        </GlassCard>

        <GlassCard intensity="regular" style={styles.card}>
          <Text variant="bodyStrong">Translation</Text>
          <TextInput value={targetLanguage} onChangeText={setTargetLanguage} placeholder="Target language" placeholderTextColor={theme.colors.textMuted} style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border }]} />
          <Button label="Translate local text or selected document" size="small" onPress={runTranslation} loading={busy} disabled={!targetLanguage.trim() || (!prompt.trim() && !selectedDocId)} />
          <Button label="Generate structured DOCX" size="small" variant="secondary" disabled={busy || !prompt.trim()} onPress={runStructured} />
          <Button label="Spellcheck / grammar review" size="small" variant="secondary" disabled={busy || !prompt.trim()} onPress={runSpellcheck} />
        </GlassCard>

        <GlassCard intensity="regular" style={styles.card}>
          <Text variant="bodyStrong">Document workflows</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {WORKFLOWS.map((item) => (
              <Chip key={item} label={WORKFLOW_LABELS[item]} selected={workflow === item} onPress={() => setWorkflow(item)} />
            ))}
          </ScrollView>
          <Button label={`Run ${WORKFLOW_LABELS[workflow]}`} size="small" onPress={runWorkflow} loading={busy} />
          <Text variant="caption" color="textMuted">
            A keeps original and timestamped transcripts; B uses on-device OCR; C cites local source passages; D/E/F
            create editable local files. Missing models or OCR produce an error, never fabricated content.
          </Text>
        </GlassCard>

        <GlassCard intensity="regular" style={styles.card}>
          <Text variant="bodyStrong">Output</Text>
          <TextInput value={output} onChangeText={setOutput} multiline placeholder="Editable output..." placeholderTextColor={theme.colors.textMuted} style={[styles.input, styles.output, { color: theme.colors.text, borderColor: theme.colors.border }]} />
          <View style={styles.row}>
            <Button label="Save DOCX" size="small" disabled={!output.trim()} onPress={() => void saveOutput("docx")} />
            <Button label="Save TXT" size="small" variant="secondary" disabled={!output.trim()} onPress={() => void saveOutput("txt")} />
          </View>
          {notice ? <Text variant="caption" color="success">{notice}</Text> : null}
        </GlassCard>

        {sources.length > 0 ? (
          <GlassCard intensity="regular" style={styles.card}>
            <Text variant="bodyStrong">Grounded sources</Text>
            {sources.map((source, index) => (
              <View key={`${source.documentTitle}-${source.chunkIndex}-${index}`} style={styles.source}>
                <Text variant="captionStrong">{source.documentTitle}{source.pageNumber ? ` · page ${source.pageNumber}` : " · document"}</Text>
                <Text variant="caption" color="textMuted" numberOfLines={3}>{source.excerpt}</Text>
              </View>
            ))}
          </GlassCard>
        ) : null}

        {jobs.length > 0 ? (
          <GlassCard intensity="regular" style={styles.card}>
            <Text variant="bodyStrong">Recent jobs</Text>
            {jobs.map((job) => (
              <View key={String(job.id)} style={styles.row}>
                <Text variant="caption" style={{ flex: 1 }}>{String(job.kind)} · {String(job.status)}</Text>
                <Badge label={String(job.status)} variant={STATUS_TONE(String(job.status))} size="small" />
              </View>
            ))}
          </GlassCard>
        ) : null}
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  card: { padding: 16, gap: 10 },
  row: { flexDirection: "row", gap: 8, flexWrap: "wrap", alignItems: "center" },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10 },
  inputText: { minHeight: 110, textAlignVertical: "top" },
  output: { minHeight: 150, textAlignVertical: "top" },
  source: { gap: 3, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: "#8884" },
});
