import React, { useCallback, useMemo, useState } from "react";
import { Alert, ScrollView, Share, StyleSheet, TextInput, TouchableOpacity, View } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import DocumentPicker from "react-native-document-picker";
import { useTheme } from "@design";
import { Badge, Button, Chip, GlassCard, Header, Icon, Text } from "../../../components";
import { Screen } from "../../../components/layout/Screen";
import { Routes } from "../../../navigation/routes";
import {
  documentFolderRepository,
  officeDocumentRepository,
  type OfficeRow,
} from "../../../db/repositories/officeRepositories";
import { getStorage } from "../../../services/ai/modelManager";
import {
  createDocxDocument,
  createWorkbookDocument,
  createPresentationDocument,
  importExternalFile,
  duplicateOfficeDocument,
  deleteOfficeDocument,
} from "../../../services/office";

const FILTERS = ["all", "favorites", "trash", "document", "pdf", "spreadsheet", "presentation", "image", "audio", "transcript", "scan", "ai_generated"] as const;
type Filter = (typeof FILTERS)[number];
type DocRow = OfficeRow & { id: string; title: string; kind: string; path: string; updated_at: string; size_bytes: number; is_favorite?: number; folder_id?: string | null; extension?: string | null };

const fmtSize = (bytes: number): string => {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) { value /= 1024; index += 1; }
  return `${value.toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
};

export const MyFilesScreen: React.FC = () => {
  const theme = useTheme();
  const navigation = useNavigation<any>();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<DocRow[]>([]);
  const [folders, setFolders] = useState<OfficeRow[]>([]);
  const [folderFilter, setFolderFilter] = useState<string | null>(null);
  const [newFolderName, setNewFolderName] = useState("");
  const [storage, setStorage] = useState({ availableBytes: 0, totalBytes: 0 });

  const load = useCallback(() => {
    try {
      if (filter === "trash") setRows(officeDocumentRepository.listTrashed(300) as DocRow[]);
      else if (filter === "favorites") setRows(officeDocumentRepository.listFavorites(300) as DocRow[]);
      else setRows(officeDocumentRepository.list(300) as DocRow[]);
      setFolders(documentFolderRepository.list());
      void getStorage().then(setStorage);
    } catch { setRows([]); }
  }, [filter]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const visible = useMemo(() => {
    const byKind = filter === "all" || filter === "trash" || filter === "favorites" ? rows : rows.filter((row) => row.kind === filter);
    const byFolder = folderFilter ? byKind.filter((row) => String(row.folder_id ?? "") === folderFilter) : byKind;
    const search = query.trim().toLowerCase();
    return search ? byFolder.filter((row) => row.title.toLowerCase().includes(search)) : byFolder;
  }, [filter, rows, query, folderFilter]);

  const librarySize = useMemo(() => rows.reduce((total, row) => total + Number(row.size_bytes ?? 0), 0), [rows]);

  const createQuick = async (kind: "docx" | "xlsx" | "pptx") => {
    try {
      if (kind === "docx") await createDocxDocument({ title: `Document ${new Date().toLocaleDateString()}`, sections: [{ heading: "Overview", body: "Start writing here." }] });
      else if (kind === "xlsx") await createWorkbookDocument({ title: `Workbook ${new Date().toLocaleDateString()}`, sheets: [{ name: "Sheet1", rows: [["Item", "Amount"], ["Example", 0]] }] });
      else await createPresentationDocument({ title: `Presentation ${new Date().toLocaleDateString()}`, slides: [{ title: "Title slide", bullets: ["Key point 1", "Key point 2"] }] });
      load();
    } catch (error) { Alert.alert("Could not create file", error instanceof Error ? error.message : String(error)); }
  };

  const createFolder = () => {
    if (!newFolderName.trim()) return;
    documentFolderRepository.create(newFolderName.trim());
    setNewFolderName("");
    load();
  };

  const importFile = async () => {
    try {
      const result = await DocumentPicker.pickSingle({ presentationStyle: "fullScreen", copyTo: "cachesDirectory" });
      const sourcePath = (result as any).fileCopyUri ?? result.uri;
      const name = result.name ?? `import-${Date.now()}`;
      const ext = name.split(".").pop()?.toLowerCase();
      if (ext === "docx") {
        Alert.alert("Import DOCX", "Copy as-is, or import as editable text (formatting may be lost). DOC is copied as-is.", [
          { text: "Cancel", style: "cancel" },
          { text: "Copy file", onPress: async () => { await importExternalFile({ sourcePath, name }); load(); } },
          { text: "Import as text", onPress: async () => { const { importDocxAsTextDocument } = await import("../../../services/office"); await importDocxAsTextDocument({ sourcePath, title: name.replace(/\.docx$/i, "") }); load(); } },
        ]);
        return;
      }
      await importExternalFile({ sourcePath, name });
      load();
    } catch (error) {
      if (DocumentPicker.isCancel(error)) return;
      Alert.alert("Import failed", error instanceof Error ? error.message : String(error));
    }
  };

  const openDocument = (doc: DocRow) => {
    const extension = String(doc.extension ?? doc.path.split(".").pop() ?? "").toLowerCase();
    if (doc.kind === "pdf" && extension === "pdf") return navigation.navigate(Routes.MyPdfStudio, { id: doc.id });
    if (doc.kind === "spreadsheet" && ["xlsx", "xls", "csv"].includes(extension)) return navigation.navigate(Routes.MySheets, { id: doc.id });
    if (doc.kind === "presentation" && extension === "pptx") return navigation.navigate(Routes.SlidesEditor, { id: doc.id });
    if (doc.kind === "image") return navigation.navigate(Routes.MyImage);
    return navigation.navigate(Routes.OfficeDocument, { id: doc.id });
  };

  const moveToFolder = (doc: DocRow) => {
    const actions = [
      { text: "No folder", onPress: () => { officeDocumentRepository.move(doc.id, null); load(); } },
      ...folders.map((folder) => ({
        text: String(folder.name),
        onPress: () => { officeDocumentRepository.move(doc.id, String(folder.id)); load(); },
      })),
      { text: "Cancel", style: "cancel" },
    ];
    Alert.alert("Move to folder", doc.title, actions as any);
  };

  const openActions = (doc: DocRow) => {
    const isTrash = filter === "trash";
    Alert.alert(doc.title, "File actions", [
      { text: "Open in module", onPress: () => openDocument(doc) },
      { text: "Cancel", style: "cancel" },
      !isTrash ? { text: "Share file", onPress: () => void Share.share({ message: doc.title, url: doc.path.startsWith("file://") ? doc.path : `file://${doc.path}` }) } : null,
      !isTrash ? { text: doc.is_favorite ? "Unfavorite" : "Favorite", onPress: () => { officeDocumentRepository.setFavorite(doc.id, !doc.is_favorite); load(); } } : null,
      !isTrash ? { text: "Move to folder", onPress: () => moveToFolder(doc) } : null,
      !isTrash ? { text: "Duplicate", onPress: async () => { await duplicateOfficeDocument(doc.id); load(); } } : null,
      isTrash
        ? { text: "Restore", onPress: () => { officeDocumentRepository.restore(doc.id); load(); } }
        : { text: "Move to Trash", style: "destructive", onPress: () => { officeDocumentRepository.moveToTrash(doc.id); load(); } },
      { text: "Delete permanently", style: "destructive", onPress: async () => { await deleteOfficeDocument(doc.id); load(); } },
    ].filter(Boolean) as any);
  };

  return (
    <Screen edges={["top"]} style={styles.screen}>
      <Header title="MyFiles" subtitle="Unified local document library" showBack onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <GlassCard intensity="regular" style={styles.card}>
          <Text variant="caption" color="textMuted">Library: {rows.length} file(s) · {fmtSize(librarySize)} · Device free: {fmtSize(storage.availableBytes)}</Text>
          <View style={styles.createRow}>
            <Button label="Import" variant="secondary" size="small" onPress={importFile} />
            <Button label="New DOCX" variant="secondary" size="small" onPress={() => createQuick("docx")} />
            <Button label="New XLSX" variant="secondary" size="small" onPress={() => createQuick("xlsx")} />
            <Button label="New PPTX" variant="secondary" size="small" onPress={() => createQuick("pptx")} />
          </View>
          <View style={styles.createRow}>
            <TextInput value={newFolderName} onChangeText={setNewFolderName} placeholder="New folder name" placeholderTextColor={theme.colors.textMuted} style={[styles.search, { flex: 1, color: theme.colors.text, borderColor: theme.colors.border, backgroundColor: theme.colors.surface }]} />
            <Button label="New folder" variant="secondary" size="small" onPress={createFolder} disabled={!newFolderName.trim()} />
          </View>
        </GlassCard>

        <TextInput value={query} onChangeText={setQuery} placeholder="Search files..." placeholderTextColor={theme.colors.textMuted} style={[styles.search, { color: theme.colors.text, borderColor: theme.colors.border, backgroundColor: theme.colors.surface }]} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {FILTERS.map((item) => (
            <Chip
              key={item}
              label={item === "ai_generated" ? "AI" : item[0].toUpperCase() + item.slice(1)}
              selected={item === filter}
              onPress={() => setFilter(item)}
            />
          ))}
        </ScrollView>
        {folders.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
            <Chip label="All folders" selected={!folderFilter} onPress={() => setFolderFilter(null)} />
            {folders.map((folder) => (
              <Chip key={String(folder.id)} label={String(folder.name)} selected={folderFilter === String(folder.id)} onPress={() => setFolderFilter(String(folder.id))} />
            ))}
          </ScrollView>
        ) : null}
        <GlassCard intensity="regular" style={styles.card}>
          {visible.length === 0 ? (
            <Text variant="caption" color="textMuted">No files in this category yet. Created documents, scans, exports and AI outputs will appear here.</Text>
          ) : (
            visible.map((doc) => (
              <TouchableOpacity key={doc.id} style={[styles.row, { borderColor: theme.colors.border }]} onPress={() => openDocument(doc)} onLongPress={() => openActions(doc)}>
                <View style={[styles.icon, { backgroundColor: `${theme.colors.accent}14` }]}><Icon name="document-outline" size={18} color={theme.colors.accent} /></View>
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong" numberOfLines={1}>{doc.title}</Text>
                  <Text variant="caption" color="textMuted">{doc.kind} • {fmtSize(Number(doc.size_bytes ?? 0))} • {new Date(doc.updated_at).toLocaleDateString()}</Text>
                </View>
                <Badge label={doc.kind} variant="neutral" size="small" />
              </TouchableOpacity>
            ))
          )}
        </GlassCard>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  card: { padding: 12, gap: 10 },
  createRow: { flexDirection: "row", gap: 8, flexWrap: "wrap", alignItems: "center" },
  search: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 },
  filters: { gap: 8, paddingVertical: 2 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  icon: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
});
