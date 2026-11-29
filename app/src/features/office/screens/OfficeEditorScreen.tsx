import React, { useEffect, useState } from "react";
import { Alert, ScrollView, StyleSheet, TextInput } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useTheme } from "@design";
import { Button, GlassCard, Header, Text } from "../../../components";
import { Screen } from "../../../components/layout/Screen";
import { officeDocumentRepository, documentVersionRepository } from "../../../db/repositories/officeRepositories";
import { readTextFile, writeTextFile } from "../../../services/office";

export const OfficeEditorScreen: React.FC = () => {
  const theme = useTheme();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const id = route.params?.id as string;
  const [doc, setDoc] = useState<any>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const row = officeDocumentRepository.get(id);
      setDoc(row);
      if (!row) return;
      const ext = String(row.extension || "").toLowerCase();
      if (["txt", "md", "html", "csv"].includes(ext)) {
        try { setText(await readTextFile(String(row.path))); } catch { setText(""); }
      } else {
        setText("This format is not fully editable in the lightweight in-app editor. You can export/regenerate or open externally.");
      }
    })();
  }, [id]);

  const save = async () => {
    if (!doc) return;
    const ext = String(doc.extension || "txt").toLowerCase();
    if (!["txt", "md", "html", "csv"].includes(ext)) return Alert.alert("Limited editor", "This file type requires a dedicated editor/import pipeline. Use export or open externally.");
    setBusy(true);
    try {
      const file = await writeTextFile("documents", `${doc.title}.${ext}`, text, "utf8");
      officeDocumentRepository.update(doc.id, { path: file.path, size_bytes: file.size, source_kind: "office_edit" });
      const versions = documentVersionRepository.list(doc.id);
      documentVersionRepository.create(doc.id, (versions[0]?.version_number ?? 0) + 1, file.path, file.size, "Edited in MyOffice");
      Alert.alert("Saved", "Document saved locally.");
      navigation.goBack();
    } catch (e) { Alert.alert("Save failed", e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  };

  return (
    <Screen edges={["top"]} style={styles.screen}>
      <Header title="Edit document" subtitle={doc?.title ?? ""} showBack onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        <GlassCard intensity="regular" style={styles.card}>
          <Text variant="caption" color="textMuted">Text editor (TXT/MD/HTML/CSV). DOCX/PDF rich editing is limited and handled honestly.</Text>
          <TextInput value={text} onChangeText={setText} multiline style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border }]} />
          <Button label="Save" onPress={save} loading={busy} />
        </GlassCard>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },
  card: { padding: 16, gap: 10 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, minHeight: 320, textAlignVertical: "top" },
});
