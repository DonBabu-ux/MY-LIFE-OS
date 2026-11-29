import React, { useEffect, useState } from "react";
import { Alert, Linking, ScrollView, Share, StyleSheet, TextInput, View } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useTheme } from "@design";
import { Badge, Button, GlassCard, Header, Text } from "../../../components";
import { Screen } from "../../../components/layout/Screen";
import { documentVersionRepository, officeDocumentRepository } from "../../../db/repositories/officeRepositories";
import { deleteOfficeDocument, duplicateOfficeDocument } from "../../../services/office";

export const OfficeDocumentScreen: React.FC = () => {
  const theme = useTheme();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const id = route.params?.id as string | undefined;
  const [doc, setDoc] = useState<Record<string, any> | null>(null);
  const [title, setTitle] = useState("");

  const load = () => {
    if (!id) return;
    try {
      const row = officeDocumentRepository.get(id);
      setDoc(row);
      setTitle(String(row?.title ?? ""));
    } catch {
      setDoc(null);
    }
  };

  useEffect(() => { load(); }, [id]);

  return (
    <Screen edges={["top"]} style={styles.screen}>
      <Header title={doc?.title ?? "Document"} subtitle={doc?.kind ?? "Office file"} showBack onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        <GlassCard intensity="regular" style={styles.card}>
          {doc ? (
            <View style={{ gap: 8 }}>
              <Badge label={String(doc.kind)} variant="accent" size="small" />
              <Text variant="caption" color="textMuted">Title</Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border, backgroundColor: theme.colors.surface }]}
              />
              <Text variant="caption" color="textMuted">Path: {doc.path}</Text>
              <Text variant="caption" color="textMuted">Size: {doc.size_bytes ?? 0} bytes • Updated: {new Date(doc.updated_at).toLocaleString()}</Text>
              <View style={styles.actions}>
                <Button label="Save" variant="secondary" onPress={() => { if (title.trim()) { officeDocumentRepository.rename(doc.id, title.trim()); load(); } }} />
                <Button label="Edit text" variant="secondary" onPress={() => navigation.navigate("OfficeEditor", { id: doc.id })} />
                <Button
                  label="Version history"
                  variant="secondary"
                  onPress={() => {
                    const versions = documentVersionRepository.list(doc.id);
                    Alert.alert(
                      "Version history",
                      versions.length
                        ? versions.map((version) => `v${version.version_number} · ${new Date(version.created_at).toLocaleString()}${version.change_note ? ` · ${version.change_note}` : ""}`).join("\n")
                        : "No saved versions for this file yet.",
                    );
                  }}
                />
                <Button label="Ask this document" variant="secondary" onPress={() => navigation.navigate("DocumentChat", { id: doc.id })} />
                <Button label="Open file" variant="secondary" onPress={async () => { try { await Linking.openURL(doc.path.startsWith("file://") ? doc.path : `file://${doc.path}`); } catch { Alert.alert("Cannot open", "No compatible viewer handled this file."); } }} />
                <Button label="Share" variant="secondary" onPress={() => Share.share({ message: `${doc.title}\n${doc.path}` })} />
                <Button label="Duplicate" variant="secondary" onPress={async () => { const nid = await duplicateOfficeDocument(doc.id); if (nid) { Alert.alert("Duplicated", "File duplicated in MyFiles."); navigation.goBack(); } }} />
                <Button label="Move to Trash" variant="secondary" onPress={() => { officeDocumentRepository.moveToTrash(doc.id); navigation.goBack(); }} />
                <Button label="Delete permanently" variant="secondary" onPress={() => Alert.alert("Delete permanently?", "This removes the file record and local file.", [{ text: "Cancel", style: "cancel" }, { text: "Delete", style: "destructive", onPress: async () => { await deleteOfficeDocument(doc.id); navigation.goBack(); } }])} />
              </View>
            </View>
          ) : (
            <Text variant="caption" color="textMuted">Document not found.</Text>
          )}
        </GlassCard>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },
  card: { padding: 16 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10 },
  actions: { gap: 8, marginTop: 8 },
});
