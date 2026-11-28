import React, { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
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
import type { AiRow } from "../../../db/repositories/aiRepositories";
import {
  compressGeneratedPdf,
  generateAiPdf,
  listGeneratedPdfs,
  mergeGeneratedPdfs,
  splitGeneratedPdf,
} from "../../../services/ai/orchestrator";
import { AiStatusBanner } from "../components/AiStatusBanner";
import { AiTextArea } from "../components/AiTextArea";
import { useAiCapabilities } from "../hooks/useAiCapabilities";

const TEMPLATES = ["standard", "professional", "academic"] as const;

const parseRanges = (value: string): Array<[number, number]> =>
  value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [start, end] = part.split("-").map((segment) => Number(segment.trim()));
      return [start, end] as [number, number];
    })
    .filter(([start, end]) => Number.isInteger(start) && Number.isInteger(end) && start > 0 && end >= start);

export const PdfStudioScreen: React.FC = () => {
  const theme = useTheme();
  const navigation = useNavigation<any>();
  const capabilities = useAiCapabilities();

  const [title, setTitle] = useState("MyLifeOS document");
  const [content, setContent] = useState("");
  const [template, setTemplate] = useState<(typeof TEMPLATES)[number]>("standard");
  const [header, setHeader] = useState("");
  const [footer, setFooter] = useState("");
  const [watermark, setWatermark] = useState("");
  const [ranges, setRanges] = useState("1-2");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pdfs, setPdfs] = useState<AiRow[]>([]);
  const [mergeSelection, setMergeSelection] = useState<string[]>([]);
  const [activePdf, setActivePdf] = useState<AiRow | null>(null);

  const refresh = useCallback(() => setPdfs(listGeneratedPdfs(40)), []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
      refresh();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : String(actionError));
    } finally {
      setBusy(false);
    }
  };

  const handleGenerate = () => run(async () => {
    if (!content.trim()) throw new Error("Add text, a transcript or AI notes first.");
    const result = await generateAiPdf({
      title: title.trim() || "MyLifeOS document",
      blocks: [{ text: content }],
      sourceKind: "text",
      template,
      header: header.trim() || undefined,
      footer: footer.trim() || undefined,
      watermark: watermark.trim() || undefined,
    });
    setNotice(`PDF ready with ${result.pageCount || 1} page(s).`);
    setContent("");
  });

  const handleMerge = () => run(async () => {
    const paths = mergeSelection
      .map((id) => pdfs.find((item) => String(item.id) === id))
      .filter((item): item is AiRow => Boolean(item && item.path))
      .map((item) => String(item.path));
    await mergeGeneratedPdfs(paths, "Merged document");
    setMergeSelection([]);
    setNotice("Selected PDFs were merged on device.");
  });

  const handleSplit = () => run(async () => {
    if (!activePdf?.path) throw new Error("Choose a PDF to split first.");
    const parsed = parseRanges(ranges);
    if (parsed.length === 0) throw new Error("Enter page ranges like 1-2,3-4.");
    const parts = await splitGeneratedPdf(String(activePdf.id), String(activePdf.path), parsed);
    setNotice(`Created ${parts.length} PDF part(s).`);
  });

  const handleCompress = () => run(async () => {
    if (!activePdf?.path) throw new Error("Choose a PDF to compress first.");
    await compressGeneratedPdf(String(activePdf.id), String(activePdf.path));
    setNotice("Compressed PDF created.");
  });

  const toggleMerge = (id: string) => {
    setMergeSelection((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  };

  return (
    <Screen scroll>
      <Header
        title="PDF Studio"
        subtitle="Native generation, merge, split and compression"
        onBack={() => navigation.goBack()}
        rightAction={{ icon: "Library", onPress: () => navigation.navigate("AiLibrary") }}
      />

      <AiStatusBanner title="Native PDF engine" capability={capabilities.pdf} />

      <GlassCard intensity="strong" style={{ marginVertical: theme.spacing.lg, gap: theme.spacing.md }}>
        <Text variant="captionStrong" color="textMuted">TEXT / TRANSCRIPT / NOTES TO PDF</Text>
        <Input label="Document title" value={title} onChangeText={setTitle} />
        <AiTextArea
          label="Content"
          value={content}
          onChangeText={setContent}
          placeholder="Paste text, a transcript or edited AI notes"
          minHeight={180}
        />
        <View style={{ gap: theme.spacing.sm }}>
          <Text variant="captionStrong" color="textMuted">Template</Text>
          <View style={{ flexDirection: "row", gap: theme.spacing.sm }}>
            {TEMPLATES.map((item) => (
              <Chip key={item} label={item} selected={template === item} onPress={() => setTemplate(item)} />
            ))}
          </View>
        </View>
        <Input label="Header" value={header} onChangeText={setHeader} />
        <Input label="Footer" value={footer} onChangeText={setFooter} />
        <Input label="Watermark" value={watermark} onChangeText={setWatermark} />
        <Button label="Generate PDF" icon={<Icon name="document-text-outline" size={18} color={theme.colors.onAccent} />} onPress={handleGenerate} loading={busy} fullWidth />
        <Text variant="caption" color="textMuted">
          The native engine renders pages, headers, footers, watermarks and page numbering. No AI model is used for layout.
        </Text>
      </GlassCard>

      <GlassCard style={{ marginBottom: theme.spacing.lg, gap: theme.spacing.md }}>
        <Text variant="bodyStrong">Merge, split and compress</Text>
        <Text variant="caption" color="textMuted">Select two or more PDFs for merging, or choose one for split/compress.</Text>
        <Input label="Split ranges" value={ranges} onChangeText={setRanges} hint="Example: 1-2,3-4" />
        <View style={{ flexDirection: "row", gap: theme.spacing.sm, flexWrap: "wrap" }}>
          <Button label={`Merge (${mergeSelection.length})`} variant="secondary" onPress={handleMerge} disabled={mergeSelection.length < 2 || busy} />
          <Button label="Split" variant="secondary" onPress={handleSplit} disabled={!activePdf || busy} />
          <Button label="Compress" variant="secondary" onPress={handleCompress} disabled={!activePdf || busy} />
        </View>
        {notice ? <Text variant="caption" color="success">{notice}</Text> : null}
        {error ? <Text variant="caption" color="danger">{error}</Text> : null}
      </GlassCard>

      <Text variant="h3" style={{ marginBottom: theme.spacing.sm }}>Generated PDFs</Text>
      {pdfs.length === 0 ? (
        <GlassCard intensity="subtle">
          <Text variant="caption" color="textMuted">No PDFs generated yet.</Text>
        </GlassCard>
      ) : (
        pdfs.map((pdf) => (
          <GlassCard key={String(pdf.id)} style={{ marginBottom: theme.spacing.sm, gap: theme.spacing.sm }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: theme.spacing.sm }}>
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong" numberOfLines={1}>{String(pdf.title)}</Text>
                <Text variant="caption" color="textMuted">
                  {String(pdf.source_kind ?? "text")} · {Number(pdf.page_count || 0)} pages
                </Text>
              </View>
              <Badge label={String(pdf.template ?? "standard")} variant="neutral" size="small" />
            </View>
            <Divider />
            <View style={{ flexDirection: "row", gap: theme.spacing.sm }}>
              <Chip label={mergeSelection.includes(String(pdf.id)) ? "Selected" : "Merge"} selected={mergeSelection.includes(String(pdf.id))} onPress={() => toggleMerge(String(pdf.id))} />
              <Button label="Use" size="sm" variant="secondary" onPress={() => setActivePdf(pdf)} />
            </View>
            {activePdf && String(activePdf.id) === String(pdf.id) ? (
              <Text variant="captionStrong" color="accent">Active for split/compress</Text>
            ) : null}
          </GlassCard>
        ))
      )}
    </Screen>
  );
};

export default PdfStudioScreen;
