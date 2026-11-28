import React, { useEffect, useState } from "react";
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
  Text,
} from "../../../components";
import { Screen } from "../../../components/layout/Screen";
import type { AiRow } from "../../../db/repositories/aiRepositories";
import {
  generateAiPdf,
  importScannedDocument,
  listDocumentPages,
  listDocuments,
} from "../../../services/ai/orchestrator";
import { mlKitScanner } from "../../../services/ai/nativeBridge";
import { AiProgress } from "../components/AiProgress";
import { AiStatusBanner } from "../components/AiStatusBanner";
import { AiTextArea } from "../components/AiTextArea";
import { useAiCapabilities } from "../hooks/useAiCapabilities";

const formatDate = (value: unknown): string => {
  if (typeof value !== "string") return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString();
};

export const ScannerScreen: React.FC = () => {
  const theme = useTheme();
  const navigation = useNavigation<any>();
  const capabilities = useAiCapabilities();

  const [title, setTitle] = useState("Scanned document");
  const [pageLimit, setPageLimit] = useState(10);
  const [galleryImport, setGalleryImport] = useState(true);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [documents, setDocuments] = useState<AiRow[]>([]);
  const [pages, setPages] = useState<AiRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const refresh = () => setDocuments(listDocuments(30));

  useEffect(() => {
    refresh();
  }, []);

  const handleScan = async () => {
    setBusy(true);
    setError(null);
    setProgress(0);
    setStage("Opening scanner");
    try {
      const scan = await mlKitScanner.scan({ pageLimit, galleryImport });
      setStage("Saving pages");
      const documentId = await importScannedDocument(
        title.trim() || "Scanned document",
        scan.pages,
        scan.pdfPath,
        (value) => setProgress(Math.round(value / 2)),
      );
      const savedPages = listDocumentPages(documentId);
      setPages(savedPages);
      setSelectedId(documentId);
      setStage("Building searchable PDF");
      const ocrText = savedPages
        .map((page, index) => `--- Page ${index + 1} ---\n${String(page.ocr_text ?? "")}`)
        .filter((section) => section.trim().length > 20)
        .join("\n\n");
      if (ocrText) {
        await generateAiPdf({
          title: `${title.trim() || "Scanned document"} — searchable`,
          blocks: [{ text: ocrText }],
          sourceKind: "document",
          sourceId: documentId,
          template: "standard",
        });
      }
      setProgress(100);
      refresh();
    } catch (scanError) {
      setError(scanError instanceof Error ? scanError.message : String(scanError));
    } finally {
      setBusy(false);
    }
  };

  const handleSelect = (documentId: string) => {
    setSelectedId(documentId);
    setPages(listDocumentPages(documentId));
  };

  return (
    <Screen scroll>
      <Header
        title="Document Scanner"
        subtitle="ML Kit detection, cropping and on-device OCR"
        onBack={() => navigation.goBack()}
        rightAction={{ icon: "Models", onPress: () => navigation.navigate("AiModelManager") }}
      />

      <AiStatusBanner title="ML Kit document scanner" capability={capabilities.scanner} />
      <View style={{ height: theme.spacing.md }} />
      <AiStatusBanner title="Text Recognition v2" capability={capabilities.ocr} />

      <GlassCard intensity="strong" style={{ marginVertical: theme.spacing.lg, gap: theme.spacing.md }}>
        <AiTextArea label="Document title" value={title} onChangeText={setTitle} minHeight={56} />
        <View style={{ gap: theme.spacing.sm }}>
          <Text variant="captionStrong" color="textMuted">Page limit</Text>
          <View style={{ flexDirection: "row", gap: theme.spacing.sm }}>
            {[5, 10, 20].map((limit) => (
              <Chip key={limit} label={`${limit} pages`} selected={pageLimit === limit} onPress={() => setPageLimit(limit)} />
            ))}
          </View>
        </View>
        <Chip label="Allow gallery import" selected={galleryImport} onPress={() => setGalleryImport(!galleryImport)} />
        <Button
          label="Scan document"
          icon={<Icon name="camera" size={18} color={theme.colors.onAccent} />}
          onPress={handleScan}
          loading={busy}
          fullWidth
        />
        {!capabilities.scanner.available && capabilities.scanner.reason ? (
          <Text variant="caption" color="warning">
            {capabilities.scanner.reason} The first scan may download scanner resources from Google Play services.
          </Text>
        ) : null}
        {busy ? <AiProgress label={stage || "Scanning"} value={progress} /> : null}
        {error ? <Text variant="caption" color="danger">{error}</Text> : null}
      </GlassCard>

      {selectedId && pages.length > 0 ? (
        <GlassCard style={{ marginBottom: theme.spacing.lg, gap: theme.spacing.sm }}>
          <Text variant="bodyStrong">Latest scan</Text>
          {pages.map((page) => (
            <View key={String(page.id)}>
              <Text variant="captionStrong">Page {Number(page.page_number)}</Text>
              <Text variant="caption" color="textMuted" numberOfLines={4}>
                {String(page.ocr_text || "No OCR text was extracted for this page.")}
              </Text>
              <Divider />
            </View>
          ))}
        </GlassCard>
      ) : null}

      <Text variant="h3" style={{ marginBottom: theme.spacing.sm }}>Scanned documents</Text>
      {documents.length === 0 ? (
        <GlassCard intensity="subtle">
          <Text variant="caption" color="textMuted">No scanned documents yet.</Text>
        </GlassCard>
      ) : (
        documents.map((document) => (
          <GlassCard
            key={String(document.id)}
            style={{ marginBottom: theme.spacing.sm }}
            intensity={selectedId === String(document.id) ? "strong" : "subtle"}
          >
            <Button
              label={String(document.title)}
              variant="ghost"
              fullWidth
              onPress={() => handleSelect(String(document.id))}
            />
            <Text variant="caption" color="textMuted">
              {Number(document.page_count || 0)} pages · {formatDate(document.created_at)}
            </Text>
            {selectedId === String(document.id) ? (
              <Badge label="Selected" variant="accent" size="small" />
            ) : null}
          </GlassCard>
        ))
      )}
    </Screen>
  );
};

export default ScannerScreen;
