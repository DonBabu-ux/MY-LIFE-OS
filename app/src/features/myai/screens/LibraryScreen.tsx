import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useTheme } from "@design";
import { Badge, Button, Chip, Divider, GlassCard, Header, Text } from "../../../components";
import { Screen } from "../../../components/layout/Screen";
import type { AiRow } from "../../../db/repositories/aiRepositories";
import {
  listAiJobs,
  listDocumentPages,
  listDocuments,
  listGeneratedPdfs,
  listLectureRecordings,
  listTranscriptsForRecording,
} from "../../../services/ai/orchestrator";

type LibrarySection = "recordings" | "documents" | "pdfs" | "jobs";

const formatDuration = (ms: number): string => {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};

const formatBytes = (bytes: number): string =>
  bytes > 0 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : "Unknown size";

export const LibraryScreen: React.FC = () => {
  const theme = useTheme();
  const navigation = useNavigation<any>();

  const [section, setSection] = useState<LibrarySection>("recordings");
  const [recordings, setRecordings] = useState<AiRow[]>([]);
  const [documents, setDocuments] = useState<AiRow[]>([]);
  const [pdfs, setPdfs] = useState<AiRow[]>([]);
  const [jobs, setJobs] = useState<AiRow[]>([]);
  const [selectedRecording, setSelectedRecording] = useState<AiRow | null>(null);
  const [selectedDocument, setSelectedDocument] = useState<AiRow | null>(null);
  const [pages, setPages] = useState<AiRow[]>([]);

  useEffect(() => {
    setRecordings(listLectureRecordings(60));
    setDocuments(listDocuments(60));
    setPdfs(listGeneratedPdfs(60));
    setJobs(listAiJobs(60));
  }, []);

  const sections: Array<{ value: LibrarySection; label: string }> = [
    { value: "recordings", label: "Recordings" },
    { value: "documents", label: "Documents" },
    { value: "pdfs", label: "PDFs" },
    { value: "jobs", label: "AI Jobs" },
  ];

  return (
    <Screen scroll>
      <Header
        title="My Library"
        subtitle="Everything created locally, indexed in SQLite"
        onBack={() => navigation.goBack()}
        rightAction={{ icon: "Models", onPress: () => navigation.navigate("AiModelManager") }}
      />

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm, marginBottom: theme.spacing.lg }}>
        {sections.map((item) => (
          <Chip key={item.value} label={item.label} selected={section === item.value} onPress={() => setSection(item.value)} />
        ))}
      </View>

      {section === "recordings" ? (
        <>
          {recordings.length === 0 ? (
            <GlassCard intensity="subtle"><Text variant="caption" color="textMuted">No recordings yet.</Text></GlassCard>
          ) : recordings.map((recording) => (
            <GlassCard key={String(recording.id)} style={{ marginBottom: theme.spacing.sm, gap: theme.spacing.sm }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: theme.spacing.sm }}>
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong">{String(recording.title)}</Text>
                  <Text variant="caption" color="textMuted">
                    {formatDuration(Number(recording.duration_ms || 0))} · {formatBytes(Number(recording.size_bytes || 0))}
                  </Text>
                </View>
                <Badge label={String(recording.status ?? "stopped")} variant="success" size="small" />
              </View>
              <Button label="Transcripts" size="sm" variant="secondary" onPress={() => setSelectedRecording(recording)} />
              {selectedRecording && String(selectedRecording.id) === String(recording.id) ? (
                <View style={{ gap: theme.spacing.sm }}>
                  <Divider />
                  {listTranscriptsForRecording(String(recording.id)).map((transcript) => (
                    <View key={String(transcript.id)}>
                      <Text variant="captionStrong" color="accent">{String(transcript.kind)} · {String(transcript.language ?? "auto")}</Text>
                      <Text variant="caption" color="textMuted" numberOfLines={8}>{String(transcript.text ?? "")}</Text>
                      <Divider />
                    </View>
                  ))}
                </View>
              ) : null}
            </GlassCard>
          ))}
        </>
      ) : null}

      {section === "documents" ? (
        <>
          {documents.length === 0 ? (
            <GlassCard intensity="subtle"><Text variant="caption" color="textMuted">No scanned documents yet.</Text></GlassCard>
          ) : documents.map((document) => (
            <GlassCard key={String(document.id)} style={{ marginBottom: theme.spacing.sm, gap: theme.spacing.sm }}>
              <Text variant="bodyStrong">{String(document.title)}</Text>
              <Text variant="caption" color="textMuted">{Number(document.page_count || 0)} pages · {String(document.mime ?? "")}</Text>
              <Button
                label="View OCR pages"
                size="sm"
                variant="secondary"
                onPress={() => {
                  setSelectedDocument(document);
                  setPages(listDocumentPages(String(document.id)));
                }}
              />
              {selectedDocument && String(selectedDocument.id) === String(document.id) ? (
                <View style={{ gap: theme.spacing.sm }}>
                  <Divider />
                  {pages.map((page) => (
                    <View key={String(page.id)}>
                      <Text variant="captionStrong">Page {Number(page.page_number)}</Text>
                      <Text variant="caption" color="textMuted" numberOfLines={5}>{String(page.ocr_text || "No OCR text")}</Text>
                      <Divider />
                    </View>
                  ))}
                </View>
              ) : null}
            </GlassCard>
          ))}
        </>
      ) : null}

      {section === "pdfs" ? (
        <>
          {pdfs.length === 0 ? (
            <GlassCard intensity="subtle"><Text variant="caption" color="textMuted">No PDFs generated yet.</Text></GlassCard>
          ) : pdfs.map((pdf) => (
            <GlassCard key={String(pdf.id)} style={{ marginBottom: theme.spacing.sm }}>
              <Text variant="bodyStrong">{String(pdf.title)}</Text>
              <Text variant="caption" color="textMuted">
                {String(pdf.source_kind ?? "text")} · {Number(pdf.page_count || 0)} pages · {formatBytes(Number(pdf.size_bytes || 0))}
              </Text>
            </GlassCard>
          ))}
          <Button label="Open PDF Studio" variant="secondary" onPress={() => navigation.navigate("AiPdfStudio")} />
        </>
      ) : null}

      {section === "jobs" ? (
        <>
          {jobs.length === 0 ? (
            <GlassCard intensity="subtle"><Text variant="caption" color="textMuted">No AI jobs recorded yet.</Text></GlassCard>
          ) : jobs.map((job) => (
            <GlassCard key={String(job.id)} style={{ marginBottom: theme.spacing.sm }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <Text variant="bodyStrong">{String(job.kind).replace(/_/g, " ")}</Text>
                <Badge label={String(job.status)} variant={job.status === "completed" ? "success" : job.status === "failed" ? "danger" : "warning"} size="small" />
              </View>
              <Text variant="caption" color="textMuted">
                {String(job.mode ?? "local")} · {Number(job.progress || 0)}% · {String(job.created_at ?? "")}
              </Text>
              {job.error ? <Text variant="caption" color="danger">{String(job.error)}</Text> : null}
            </GlassCard>
          ))}
        </>
      ) : null}
    </Screen>
  );
};

export default LibraryScreen;
