import React, { useEffect, useState } from "react";
import { Alert, ScrollView, StyleSheet, View } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { Badge, Button, GlassCard, Header, Text } from "../../../components";
import { Screen } from "../../../components/layout/Screen";
import { officeDocumentRepository, presentationRepository } from "../../../db/repositories/officeRepositories";
import { generateAiPdf } from "../../../services/ai/orchestrator";

type Slide = { title: string; bullets: string[]; notes: string };

export const SlidesPresenterScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const id = route.params?.id as string;
  const [slides, setSlides] = useState<Slide[]>([]);
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const rows = presentationRepository.slidesForDocument(id);
    setSlides(rows.map((row) => {
      let bullets: string[] = [];
      try { bullets = JSON.parse(String(row.content_path ?? "[]")); } catch { bullets = []; }
      return { title: String(row.title ?? "Slide"), bullets, notes: String(row.notes ?? "") };
    }));
  }, [id]);

  const exportPdf = async () => {
    const doc = officeDocumentRepository.get(id);
    setBusy(true);
    try {
      const blocks = slides.flatMap((slide, position) => [
        { text: `${position + 1}. ${slide.title}`, heading: true, pageBreak: position > 0 },
        ...slide.bullets.map((bullet) => ({ text: `• ${bullet}`, heading: false, pageBreak: false })),
      ]);
      const pdf = await generateAiPdf({
        title: `${doc?.title ?? "Presentation"} — PDF`,
        blocks,
        sourceKind: "presentation",
        sourceId: id,
        template: "professional",
      });
      Alert.alert("PDF exported", `The presentation was exported to a local ${pdf.pageCount}-page PDF in MyFiles.`);
    } catch (e) { Alert.alert("Export failed", e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  };

  const slide = slides[index];
  return (
    <Screen edges={["top"]} style={styles.screen}>
      <Header title="Presentation mode" subtitle={`${index + 1} / ${slides.length || 0}`} showBack onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        <GlassCard intensity="strong" style={styles.slide}>
          {slide ? (
            <View style={{ gap: 12 }}>
              <Badge label={`Slide ${index + 1}`} variant="accent" size="small" />
              <Text variant="h2">{slide.title}</Text>
              {slide.bullets.map((bullet, bulletIndex) => (
                <Text key={bulletIndex} variant="body">• {bullet}</Text>
              ))}
            </View>
          ) : (
            <Text variant="caption" color="textMuted">No editable slide metadata found for this presentation.</Text>
          )}
        </GlassCard>
        {slide?.notes ? (
          <GlassCard intensity="regular" style={styles.notes}>
            <Text variant="captionStrong">Speaker notes</Text>
            <Text variant="caption" color="textMuted">{slide.notes}</Text>
          </GlassCard>
        ) : null}
        <View style={styles.row}>
          <Button label="Previous" size="small" variant="secondary" onPress={() => setIndex((v) => Math.max(0, v - 1))} />
          <Button label="Next" size="small" variant="secondary" onPress={() => setIndex((v) => Math.min(slides.length - 1, v + 1))} />
          <Button label="Export PDF" size="small" onPress={exportPdf} loading={busy} disabled={slides.length === 0} />
        </View>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  slide: { padding: 22, minHeight: 320, justifyContent: "center" },
  notes: { padding: 14, gap: 6 },
  row: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
});
