import React, { useState } from "react";
import { Alert, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useTheme } from "@design";
import { Badge, Button, GlassCard, Header, Text } from "../../../components";
import { Screen } from "../../../components/layout/Screen";
import { officeDocumentRepository } from "../../../db/repositories/officeRepositories";
import { chatWithDocument, indexDocumentForChat, type DocumentSource } from "../../../services/office";

export const DocumentChatScreen: React.FC = () => {
  const theme = useTheme();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const initialId = route.params?.id as string | undefined;
  const documents = officeDocumentRepository.list(100);
  const [documentId, setDocumentId] = useState<string | null>(initialId ?? null);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [sources, setSources] = useState<DocumentSource[]>([]);
  const [busy, setBusy] = useState(false);

  const selected = documents.find((doc) => String(doc.id) === documentId);

  const indexDocument = async () => {
    if (!documentId) return;
    setBusy(true);
    try {
      const count = await indexDocumentForChat(documentId);
      Alert.alert("Indexed", `${count} local passage(s) indexed. No embedding model was loaded.`);
    } catch (e) { Alert.alert("Indexing failed", e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  };

  const ask = async () => {
    if (!documentId || !question.trim()) return;
    setBusy(true);
    setAnswer("");
    setSources([]);
    try {
      const result = await chatWithDocument(documentId, question.trim());
      setAnswer(result.answer);
      setSources(result.sources);
    } catch (e) { Alert.alert("Chat failed", e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  };

  return (
    <Screen edges={["top"]} style={styles.screen}>
      <Header title="Ask my document" subtitle="Local retrieval with real source references" showBack onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        <GlassCard intensity="regular" style={styles.card}>
          <Text variant="caption" color="textMuted">Document</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.docRow}>
            {documents.map((doc) => (
              <Badge
                key={String(doc.id)}
                label={String(doc.title)}
                variant={String(doc.id) === documentId ? "accent" : "neutral"}
                size="small"
              />
            ))}
          </ScrollView>
          <Text variant="caption" color="textMuted">Selected: {selected ? String(selected.title) : "None"}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {documents.slice(0, 20).map((doc) => (
              <Button
                key={String(doc.id)}
                label={String(doc.title).slice(0, 24)}
                size="small"
                variant={String(doc.id) === documentId ? "primary" : "secondary"}
                onPress={() => { setDocumentId(String(doc.id)); setAnswer(""); setSources([]); }}
              />
            ))}
          </ScrollView>
          <Button label="Index document" size="small" variant="secondary" onPress={indexDocument} disabled={!documentId || busy} />
          <TextInput value={question} onChangeText={setQuestion} placeholder="Ask a question about this document..." placeholderTextColor={theme.colors.textMuted} style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border }]} />
          <Button label="Ask" onPress={ask} loading={busy} disabled={!documentId || !question.trim()} />
          {answer ? (
            <View style={styles.answer}>
              <Text variant="bodyStrong">Answer</Text>
              <Text variant="body" color="textMuted">{answer}</Text>
            </View>
          ) : null}
          {sources.length > 0 ? (
            <View style={styles.answer}>
              <Text variant="bodyStrong">Sources used</Text>
              {sources.map((source, index) => (
                <Text key={`${source.chunkIndex}-${index}`} variant="caption" color="textMuted">
                  [{index + 1}] {source.documentTitle}
                  {source.pageNumber ? `, page ${source.pageNumber}` : ""} — {source.excerpt.slice(0, 100)}...
                </Text>
              ))}
            </View>
          ) : null}
        </GlassCard>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },
  card: { padding: 16, gap: 10 },
  docRow: { maxHeight: 36 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, minHeight: 90, textAlignVertical: "top" },
  answer: { gap: 6, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "#8884" },
});
