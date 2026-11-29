import React, { useState } from "react";
import { Alert, ScrollView, StyleSheet, TextInput } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useTheme } from "@design";
import { Button, GlassCard, Header, Text } from "../../../components";
import { Screen } from "../../../components/layout/Screen";
import { createPresentationDocument } from "../../../services/office";
import { Routes } from "../../../navigation/routes";

export const MySlidesScreen: React.FC = () => {
  const theme = useTheme();
  const navigation = useNavigation<any>();
  const [title, setTitle] = useState("New presentation");
  const [outline, setOutline] = useState("Intro\n- What this is\n- Why it matters\n\nNext steps\n- Action 1\n- Action 2");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      const blocks = outline.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
      const slides = blocks.map((block) => {
        const lines = block.split(/\r?\n/).map((l) => l.replace(/^[-*]\s*/, "").trim()).filter(Boolean);
        return { title: lines[0] || "Slide", bullets: lines.slice(1) };
      });
      const id = await createPresentationDocument({ title: title.trim() || "Presentation", slides: slides.length ? slides : [{ title: title, bullets: [] }] });
      navigation.navigate(Routes.SlidesEditor, { id });
    } catch (e) { Alert.alert("Save failed", e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  };

  return (
    <Screen edges={["top"]} style={styles.screen}>
      <Header title="MySlides" subtitle="Create editable PPTX presentations" showBack onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        <GlassCard intensity="regular" style={styles.card}>
          <Text variant="caption" color="textMuted">Title</Text>
          <TextInput value={title} onChangeText={setTitle} style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border }]} />
          <Text variant="caption" color="textMuted">Outline (blank line separates slides, '-' bullets)</Text>
          <TextInput value={outline} onChangeText={setOutline} multiline style={[styles.input, styles.body, { color: theme.colors.text, borderColor: theme.colors.border }]} />
          <Text variant="caption" color="textMuted">Generates real PPTX files. Arbitrary PPTX round-trip editing is limited; generated slides are editable in supported viewers.</Text>
          <Button label="Create PPTX" size="small" onPress={save} loading={busy} />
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
  body: { minHeight: 180, textAlignVertical: "top" },
});
