import React, { useState } from "react";
import { Alert, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useTheme } from "@design";
import { Button, Chip, GlassCard, Header, Text } from "../../../components";
import { Screen } from "../../../components/layout/Screen";
import { Routes } from "../../../navigation/routes";
import { generateAiPdf } from "../../../services/ai/orchestrator";
import { createDocxDocument, createTextDocument } from "../../../services/office";

const TEMPLATES = ["blank", "report", "letter", "study notes"] as const;
type TemplateKey = (typeof TEMPLATES)[number];

const TEMPLATE_BODIES: Record<TemplateKey, string> = {
  blank: "",
  report: "# Executive summary\nSummarise the purpose and outcome.\n\n# Findings\nList supported findings only.\n\n# Recommendations\nList actions that follow from the findings.",
  letter: "Date\n\nRecipient\n\nSubject\n\nDear Recipient,\n\nWrite the body of the letter here.\n\nKind regards,\nYour name",
  "study notes": "# Key concepts\nDefine each concept from the source.\n\n# Examples\nRecord examples from the source.\n\n# Revision questions\nWrite questions you can answer from the material.",
};

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export const MyOfficeWriterScreen: React.FC = () => {
  const theme = useTheme();
  const navigation = useNavigation<any>();
  const [title, setTitle] = useState("New document");
  const [body, setBody] = useState("");
  const [template, setTemplate] = useState<TemplateKey>("blank");
  const [busy, setBusy] = useState(false);

  const applyTemplate = (value: TemplateKey) => {
    setTemplate(value);
    if (value === "blank" && !body.trim()) return;
    setBody(TEMPLATE_BODIES[value]);
  };

  const save = async (format: "docx" | "txt" | "md" | "html") => {
    if (!title.trim()) return Alert.alert("Title required", "Enter a document title.");
    setBusy(true);
    try {
      let id: string;
      if (format === "docx") {
        const sections = body.split(/\n\s*\n/).filter(Boolean).map((block) => {
          const lines = block.split("\n");
          const heading = lines[0].startsWith("#") ? lines[0].replace(/^#+\s*/, "") : undefined;
          return { heading, body: heading ? lines.slice(1).join("\n") : block };
        });
        id = await createDocxDocument({
          title: title.trim(),
          sections: sections.length ? sections : [{ body }],
          sourceKind: "writer_template",
          sourceId: template,
        });
      } else {
        const content = format === "html"
          ? `<html><body><h1>${escapeHtml(title.trim())}</h1><pre>${escapeHtml(body)}</pre></body></html>`
          : body;
        id = await createTextDocument({ title: title.trim(), content, extension: format, kind: "document", sourceKind: "writer_template", sourceId: template });
      }
      navigation.navigate(Routes.OfficeDocument, { id });
    } catch (error) {
      Alert.alert("Save failed", error instanceof Error ? error.message : String(error));
    } finally { setBusy(false); }
  };

  const exportPdf = async () => {
    if (!title.trim() || !body.trim()) return;
    setBusy(true);
    try {
      const blocks = body.split(/\n\s*\n/).filter(Boolean).map((block) => {
        const lines = block.split("\n");
        const heading = lines[0].startsWith("#");
        return { text: heading ? lines[0].replace(/^#+\s*/, "") : block, heading };
      });
      await generateAiPdf({ title: title.trim(), blocks, template: "standard", header: title.trim(), sourceKind: "writer_pdf" });
      Alert.alert("PDF exported", "A local PDF was added to MyFiles and MyPDF Studio.");
    } catch (error) {
      Alert.alert("PDF export failed", error instanceof Error ? error.message : String(error));
    } finally { setBusy(false); }
  };

  return (
    <Screen edges={["top"]} style={styles.screen}>
      <Header title="MyOffice Writer" subtitle="Templates and editable document creation" showBack onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        <GlassCard intensity="regular" style={styles.card}>
          <Text variant="caption" color="textMuted">Template</Text>
          <View style={styles.row}>
            {TEMPLATES.map((item) => <Chip key={item} label={item} selected={template === item} onPress={() => applyTemplate(item)} />)}
          </View>
          <Text variant="caption" color="textMuted">Title</Text>
          <TextInput value={title} onChangeText={setTitle} style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border }]} />
          <Text variant="caption" color="textMuted">Content</Text>
          <TextInput value={body} onChangeText={setBody} multiline style={[styles.input, styles.body, { color: theme.colors.text, borderColor: theme.colors.border }]} placeholder="Write here..." placeholderTextColor={theme.colors.textMuted} />
          <Text variant="caption" color="textMuted">Exports: DOCX (generated), TXT/MD/HTML and PDF via the native engine. Legacy DOC import/edit is limited; no false full fidelity claim.</Text>
          <View style={styles.row}>
            <Button label="Save DOCX" size="small" onPress={() => save("docx")} loading={busy} />
            <Button label="Save TXT" size="small" variant="secondary" onPress={() => save("txt")} disabled={busy} />
            <Button label="Save MD" size="small" variant="secondary" onPress={() => save("md")} disabled={busy} />
            <Button label="Save HTML" size="small" variant="secondary" onPress={() => save("html")} disabled={busy} />
            <Button label="Export PDF" size="small" variant="secondary" onPress={exportPdf} disabled={busy || !body.trim()} />
          </View>
        </GlassCard>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },
  card: { padding: 16, gap: 10 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10 },
  body: { minHeight: 220, textAlignVertical: "top" },
  row: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
});
