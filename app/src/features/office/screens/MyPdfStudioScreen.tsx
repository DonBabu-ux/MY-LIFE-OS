import React, { useCallback, useState } from "react";
import { Alert, Linking, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useFocusEffect, useNavigation, useRoute } from "@react-navigation/native";
import DocumentPicker from "react-native-document-picker";
import { useTheme } from "@design";
import { Badge, Button, Chip, GlassCard, Header, Text } from "../../../components";
import { Screen } from "../../../components/layout/Screen";
import { Routes } from "../../../navigation/routes";
import type { OfficeRow } from "../../../db/repositories/officeRepositories";
import {
  annotatePdf,
  applyPdfPageOperation,
  createSearchablePdf,
  importPdfForStudio,
  listStudioPdfs,
  loadPdfForStudio,
  savePdfTextAsDocument,
  type PdfStampInput,
} from "../../../services/office";

type StampKind = "text" | "form_field" | "visual_signature";

const STAMP_KINDS: StampKind[] = ["text", "form_field", "visual_signature"];

const parseNumbers = (value: string): number[] =>
  value
    .split(",")
    .map((part) => Number(part.trim()))
    .filter((number) => Number.isInteger(number) && number > 0);

export const MyPdfStudioScreen: React.FC = () => {
  const theme = useTheme();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const initialId = route.params?.id as string | undefined;
  const [pdfs, setPdfs] = useState<OfficeRow[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [document, setDocument] = useState<OfficeRow | null>(null);
  const [pages, setPages] = useState<string[]>([]);
  const [annotations, setAnnotations] = useState<OfficeRow[]>([]);
  const [signatures, setSignatures] = useState<OfficeRow[]>([]);
  const [activePage, setActivePage] = useState(1);
  const [stampKind, setStampKind] = useState<StampKind>("text");
  const [stampText, setStampText] = useState("");
  const [stampX, setStampX] = useState("48");
  const [stampY, setStampY] = useState("60");
  const [signer, setSigner] = useState("");
  const [fieldName, setFieldName] = useState("");
  const [pageInput, setPageInput] = useState("1");
  const [orderInput, setOrderInput] = useState("");
  const [rotation, setRotation] = useState("90");
  const [ocrText, setOcrText] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = useCallback(() => {
    const rows = listStudioPdfs(150);
    setPdfs(rows);
    setActiveId((current) => current ?? initialId ?? rows[0]?.id ?? null);
  }, []);

  useFocusEffect(useCallback(() => { refresh(); }, [refresh, initialId]));

  const openDocument = useCallback(async (id: string) => {
    setBusy(true);
    setNotice(null);
    try {
      const loaded = await loadPdfForStudio(id);
      setActiveId(id);
      setDocument(loaded.document);
      setPages(loaded.pages);
      setAnnotations(loaded.annotations);
      setSignatures(loaded.signatures);
      setActivePage(1);
    } catch (error) {
      Alert.alert("Could not read PDF", error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }, []);

  React.useEffect(() => {
    if (activeId && !document) void openDocument(activeId);
  }, [activeId, document, openDocument]);

  const importPdf = async () => {
    try {
      const result = await DocumentPicker.pickSingle({
        type: [DocumentPicker.types.pdf],
        copyTo: "cachesDirectory",
      });
      const sourcePath = (result as any).fileCopyUri ?? result.uri;
      const name = result.name ?? `import-${Date.now()}.pdf`;
      const id = await importPdfForStudio(sourcePath, name);
      refresh();
      await openDocument(id);
      setNotice("PDF copied into the shared local library.");
    } catch (error) {
      if (DocumentPicker.isCancel(error)) return;
      Alert.alert("Import failed", error instanceof Error ? error.message : String(error));
    }
  };

  const runAction = async (label: string, action: () => Promise<void>) => {
    if (!activeId) return Alert.alert("No PDF selected", "Import or select a PDF first.");
    setBusy(true);
    setNotice(null);
    try {
      await action();
      await openDocument(activeId);
      refresh();
      setNotice(`${label} completed. The result is in MyFiles.`);
    } catch (error) {
      Alert.alert(`${label} failed`, error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };

  const applyStamp = () => runAction("Annotation", async () => {
    if (!stampText.trim()) throw new Error("Enter the text to place on the PDF.");
    const stamp: PdfStampInput = {
      page: activePage,
      x: Math.max(0, Number(stampX) || 0),
      y: Math.max(0, Number(stampY) || 0),
      width: Math.max(60, stampText.length * 5),
      height: 22,
      text: stampText.trim(),
      fontSize: 11,
      label: stampKind === "form_field" ? "Form field" : "Annotation",
      fieldName: stampKind === "form_field" ? fieldName.trim() || undefined : undefined,
      signatureSigner: stampKind === "visual_signature" ? signer.trim() || "User" : undefined,
    };
    if (stampKind === "visual_signature") {
      stamp.text = `Signed: ${stamp.text}${signer.trim() ? ` — ${signer.trim()}` : ""}`;
    }
    await annotatePdf(String(activeId), [stamp]);
    setStampText("");
  });

  const applyOperation = (kind: "reorder" | "delete" | "rotate") => runAction("Page operation", async () => {
    const pagesToUse = parseNumbers(pageInput);
    if (pagesToUse.length === 0) throw new Error("Enter 1-based page numbers such as 1,3,4.");
    if (kind === "reorder") {
      const order = pagesToUse.length > 1 ? pagesToUse : parseNumbers(orderInput);
      if (order.length === 0) throw new Error("Enter the new page order, e.g. 3,1,2.");
      await applyPdfPageOperation(String(activeId), { kind: "reorder", order });
    } else if (kind === "delete") {
      await applyPdfPageOperation(String(activeId), { kind: "delete", pages: pagesToUse });
    } else {
      const degrees = Number(rotation) || 90;
      await applyPdfPageOperation(String(activeId), { kind: "rotate", pages: pagesToUse, degrees });
    }
  });

  const makeSearchable = () => runAction("Searchable PDF", async () => {
    if (!ocrText.trim()) throw new Error("Paste OCR text for the scanned pages first.");
    const lines = ocrText.split(/\n\s*---\s*page\s*\d+\s*---\s*\n/i).filter((part) => part.trim());
    const textPages = lines.length > 1 ? lines : ocrText.split("\n\n");
    const result = await createSearchablePdf(String(activeId), textPages);
    setNotice(`Added an invisible text layer to ${result.pagesUpdated} page(s).`);
  });

  const exportText = () => runAction("Text export", async () => {
    const id = await savePdfTextAsDocument(String(activeId));
    navigation.navigate(Routes.OfficeDocument, { id });
  });

  const pageText = pages[activePage - 1] ?? pages[0] ?? "";

  return (
    <Screen edges={["top"]} style={styles.screen}>
      <Header
        title="MyPDF Studio"
        subtitle="Local PDF reading, annotation and page tools"
        showBack
        onBack={() => navigation.goBack()}
        right={<Badge label="On device" variant="accent" size="small" />}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <GlassCard intensity="regular" style={styles.card}>
          <Text variant="caption" color="textMuted">Library</Text>
          <Button label="Import PDF" size="small" onPress={importPdf} disabled={busy} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {pdfs.map((pdf) => (
              <Chip
                key={String(pdf.id)}
                label={String(pdf.title).slice(0, 28)}
                selected={String(pdf.id) === String(activeId)}
                onPress={() => { setActiveId(String(pdf.id)); setDocument(null); void openDocument(String(pdf.id)); }}
              />
            ))}
          </ScrollView>
          {document ? (
            <View style={styles.meta}>
              <Text variant="bodyStrong">{String(document.title)}</Text>
              <Text variant="caption" color="textMuted">{pages.length} page(s) · {Number(document.size_bytes ?? 0)} bytes</Text>
              <Button
                label="Open in external viewer"
                size="small"
                variant="secondary"
                onPress={() => {
                  const path = String(document.path);
                  void Linking.openURL(path.startsWith("file://") ? path : `file://${path}`).catch(() =>
                    Alert.alert("No viewer", "No installed app can open this PDF."),
                  );
                }}
              />
            </View>
          ) : (
            <Text variant="caption" color="textMuted">No PDF selected. Import one or create a PDF in MyAI Studio.</Text>
          )}
        </GlassCard>

        {document ? (
          <>
            <GlassCard intensity="regular" style={styles.card}>
              <Text variant="bodyStrong">Text by page</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {pages.map((_, index) => (
                  <Chip
                    key={index}
                    label={String(index + 1)}
                    selected={activePage === index + 1}
                    onPress={() => setActivePage(index + 1)}
                  />
                ))}
              </ScrollView>
              <ScrollView style={styles.textBox} nestedScrollEnabled>
                <Text variant="caption" color="textMuted">{pageText || "This page has no embedded text."}</Text>
              </ScrollView>
              <Button label="Save extracted text" size="small" variant="secondary" onPress={exportText} disabled={busy} />
            </GlassCard>

            <GlassCard intensity="regular" style={styles.card}>
              <Text variant="bodyStrong">Visible annotation / form value / signature</Text>
              <Text variant="caption" color="textMuted">
                Signatures here are visible ink records only and are never presented as cryptographic digital signatures.
              </Text>
              <View style={styles.row}>
                {STAMP_KINDS.map((kind) => (
                  <Chip key={kind} label={kind === "visual_signature" ? "visual signature" : kind} selected={stampKind === kind} onPress={() => setStampKind(kind)} />
                ))}
              </View>
              <TextInput value={stampText} onChangeText={setStampText} placeholder="Text to place on page" placeholderTextColor={theme.colors.textMuted} style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border }]} />
              <View style={styles.row}>
                <TextInput value={stampX} onChangeText={setStampX} keyboardType="numeric" placeholder="X" placeholderTextColor={theme.colors.textMuted} style={[styles.input, styles.smallInput, { color: theme.colors.text, borderColor: theme.colors.border }]} />
                <TextInput value={stampY} onChangeText={setStampY} keyboardType="numeric" placeholder="Y" placeholderTextColor={theme.colors.textMuted} style={[styles.input, styles.smallInput, { color: theme.colors.text, borderColor: theme.colors.border }]} />
                {stampKind === "form_field" ? (
                  <TextInput value={fieldName} onChangeText={setFieldName} placeholder="Field name" placeholderTextColor={theme.colors.textMuted} style={[styles.input, { flex: 1, color: theme.colors.text, borderColor: theme.colors.border }]} />
                ) : null}
                {stampKind === "visual_signature" ? (
                  <TextInput value={signer} onChangeText={setSigner} placeholder="Signer" placeholderTextColor={theme.colors.textMuted} style={[styles.input, { flex: 1, color: theme.colors.text, borderColor: theme.colors.border }]} />
                ) : null}
              </View>
              <Button label={`Place on page ${activePage}`} size="small" onPress={applyStamp} loading={busy} disabled={!stampText.trim()} />
              {annotations.length > 0 ? (
                <Text variant="caption" color="textMuted">{annotations.length} annotation record(s) saved.</Text>
              ) : null}
              {signatures.length > 0 ? (
                <Text variant="caption" color="warning">{signatures.length} visual signature record(s), verification: not verified.</Text>
              ) : null}
            </GlassCard>

            <GlassCard intensity="regular" style={styles.card}>
              <Text variant="bodyStrong">Page operations</Text>
              <TextInput value={pageInput} onChangeText={setPageInput} placeholder="Pages: 1,3,4" placeholderTextColor={theme.colors.textMuted} style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border }]} />
              <TextInput value={orderInput} onChangeText={setOrderInput} placeholder="New order: 3,1,2 (for reorder)" placeholderTextColor={theme.colors.textMuted} style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border }]} />
              <View style={styles.row}>
                <Button label="Reorder" size="small" variant="secondary" onPress={() => void applyOperation("reorder")} disabled={busy} />
                <Button label="Delete" size="small" variant="danger" onPress={() => void applyOperation("delete")} disabled={busy} />
              </View>
              <View style={styles.row}>
                <TextInput value={rotation} onChangeText={setRotation} keyboardType="numeric" placeholder="Degrees" placeholderTextColor={theme.colors.textMuted} style={[styles.input, styles.smallInput, { color: theme.colors.text, borderColor: theme.colors.border }]} />
                <Button label="Rotate" size="small" variant="secondary" onPress={() => void applyOperation("rotate")} disabled={busy} />
              </View>
            </GlassCard>

            <GlassCard intensity="regular" style={styles.card}>
              <Text variant="bodyStrong">Searchable PDF</Text>
              <Text variant="caption" color="textMuted">
                Paste OCR text from the scanner, separated by blank lines or "--- page N ---". Pages with existing text are
                skipped. The invisible text layer uses the standard PDF font and may replace non-Latin characters.
              </Text>
              <TextInput value={ocrText} onChangeText={setOcrText} multiline placeholder="OCR text for scanned pages..." placeholderTextColor={theme.colors.textMuted} style={[styles.input, styles.ocrInput, { color: theme.colors.text, borderColor: theme.colors.border }]} />
              <Button label="Create searchable PDF" size="small" onPress={makeSearchable} loading={busy} disabled={!ocrText.trim()} />
            </GlassCard>

            {notice ? <Text variant="caption" color="success">{notice}</Text> : null}
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  card: { padding: 16, gap: 10 },
  meta: { gap: 6, paddingTop: 6 },
  row: { flexDirection: "row", gap: 8, flexWrap: "wrap", alignItems: "center" },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10 },
  smallInput: { width: 90 },
  textBox: { maxHeight: 190 },
  ocrInput: { minHeight: 120, textAlignVertical: "top" },
});
