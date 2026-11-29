import React, { useEffect, useState } from "react";
import { Alert, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useTheme } from "@design";
import { Badge, Button, Chip, GlassCard, Header, Text } from "../../../components";
import { Screen } from "../../../components/layout/Screen";
import { officeDocumentRepository, presentationRepository } from "../../../db/repositories/officeRepositories";
import { Routes } from "../../../navigation/routes";
import {
  createPresentationDocument,
  updatePresentationDocument,
  type PresentationTheme,
} from "../../../services/office";

type EditableSlide = { title: string; bullets: string[]; notes: string };

const THEMES: PresentationTheme[] = ["default", "professional", "academic", "minimal"];

const blankSlide = (): EditableSlide => ({ title: "", bullets: [""], notes: "" });

export const SlidesEditorScreen: React.FC = () => {
  const theme = useTheme();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const existingId = route.params?.id as string | undefined;

  const [documentId, setDocumentId] = useState<string | null>(existingId ?? null);
  const [title, setTitle] = useState("New presentation");
  const [slides, setSlides] = useState<EditableSlide[]>([blankSlide()]);
  const [selectedTheme, setSelectedTheme] = useState<PresentationTheme>("default");
  const [activeIndex, setActiveIndex] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!existingId) return;
    const doc = officeDocumentRepository.get(existingId);
    if (doc) setTitle(String(doc.title));
    const rows = presentationRepository.slidesForDocument(existingId);
    if (rows.length === 0) return;
    setSlides(rows.map((row) => {
      let bullets: string[] = [];
      try { bullets = JSON.parse(String(row.content_path ?? "[]")); } catch { bullets = []; }
      return {
        title: String(row.title ?? ""),
        bullets: bullets.length ? bullets : [""],
        notes: String(row.notes ?? ""),
      };
    }));
    setActiveIndex(0);
  }, [existingId]);

  const active = slides[activeIndex] ?? slides[0];

  const patchSlide = (patch: Partial<EditableSlide>): void => {
    setSlides((current) => current.map((slide, index) => (index === activeIndex ? { ...slide, ...patch } : slide)));
  };

  const save = async (): Promise<string | null> => {
    if (!title.trim()) {
      Alert.alert("Title required", "Enter a presentation title.");
      return null;
    }
    setBusy(true);
    try {
      const cleanSlides = slides
        .map((slide) => ({
          title: slide.title.trim() || "Slide",
          bullets: slide.bullets.map((bullet) => bullet.trim()).filter(Boolean),
          notes: slide.notes.trim() || undefined,
        }));
      let id = documentId;
      if (id) {
        await updatePresentationDocument(id, { title: title.trim(), slides: cleanSlides, theme: selectedTheme });
      } else {
        id = await createPresentationDocument({
          title: title.trim(),
          slides: cleanSlides,
          theme: selectedTheme,
          sourceKind: "slides_editor",
        });
        setDocumentId(id);
      }
      officeDocumentRepository.update(id, { metadata: { engine: "pptxgenjs", theme: selectedTheme, editable: true } });
      Alert.alert("Saved", "PPTX regenerated with editable slide metadata.");
      return id;
    } catch (error) {
      Alert.alert("Save failed", error instanceof Error ? error.message : String(error));
      return null;
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen edges={["top"]} style={styles.screen}>
      <Header
        title="Slides editor"
        subtitle="Editable title, bullets, notes and theme"
        showBack
        onBack={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <GlassCard intensity="regular" style={styles.card}>
          <Text variant="caption" color="textMuted">Presentation title</Text>
          <TextInput value={title} onChangeText={setTitle} style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border }]} />
          <Text variant="caption" color="textMuted">Theme</Text>
          <View style={styles.row}>
            {THEMES.map((item) => (
              <Chip key={item} label={item} selected={selectedTheme === item} onPress={() => setSelectedTheme(item)} />
            ))}
          </View>
        </GlassCard>

        <GlassCard intensity="regular" style={styles.card}>
          <View style={styles.row}>
            <Text variant="bodyStrong">Slides</Text>
            <Badge label={String(slides.length)} variant="accent" size="small" />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.slideTabs}>
            {slides.map((slide, index) => (
              <Chip
                key={index}
                label={index === activeIndex ? `${index + 1}: ${slide.title || "Untitled"}` : String(index + 1)}
                selected={index === activeIndex}
                onPress={() => setActiveIndex(index)}
              />
            ))}
          </ScrollView>

          {active ? (
            <View style={styles.slideEditor}>
              <Text variant="caption" color="textMuted">Slide title</Text>
              <TextInput value={active.title} onChangeText={(value) => patchSlide({ title: value })} style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border }]} />
              <Text variant="caption" color="textMuted">Bullets</Text>
              {active.bullets.map((bullet, bulletIndex) => (
                <View key={bulletIndex} style={styles.bulletRow}>
                  <TextInput
                    value={bullet}
                    onChangeText={(value) => patchSlide({ bullets: active.bullets.map((item, i) => (i === bulletIndex ? value : item)) })}
                    placeholder={`Bullet ${bulletIndex + 1}`}
                    placeholderTextColor={theme.colors.textMuted}
                    style={[styles.input, styles.bulletInput, { color: theme.colors.text, borderColor: theme.colors.border }]}
                  />
                  <Button
                    label="−"
                    size="small"
                    variant="ghost"
                    onPress={() => patchSlide({ bullets: active.bullets.filter((_, i) => i !== bulletIndex) })}
                  />
                </View>
              ))}
              <Button label="Add bullet" size="small" variant="secondary" onPress={() => patchSlide({ bullets: [...active.bullets, ""] })} />
              <Text variant="caption" color="textMuted">Speaker notes</Text>
              <TextInput value={active.notes} onChangeText={(value) => patchSlide({ notes: value })} multiline style={[styles.input, styles.notes, { color: theme.colors.text, borderColor: theme.colors.border }]} />
            </View>
          ) : null}

          <View style={styles.row}>
            <Button label="Add slide" size="small" variant="secondary" onPress={() => { setSlides((current) => [...current, blankSlide()]); setActiveIndex(slides.length); }} />
            <Button
              label="Remove slide"
              size="small"
              variant="danger"
              disabled={slides.length <= 1}
              onPress={() => {
                const next = slides.filter((_, index) => index !== activeIndex);
                setSlides(next.length ? next : [blankSlide()]);
                setActiveIndex(Math.max(0, activeIndex - 1));
              }}
            />
            <Button
              label="Move left"
              size="small"
              variant="ghost"
              disabled={activeIndex === 0}
              onPress={() => {
                const next = [...slides];
                [next[activeIndex - 1], next[activeIndex]] = [next[activeIndex], next[activeIndex - 1]];
                setSlides(next);
                setActiveIndex(activeIndex - 1);
              }}
            />
            <Button
              label="Move right"
              size="small"
              variant="ghost"
              disabled={activeIndex >= slides.length - 1}
              onPress={() => {
                const next = [...slides];
                [next[activeIndex + 1], next[activeIndex]] = [next[activeIndex], next[activeIndex + 1]];
                setSlides(next);
                setActiveIndex(activeIndex + 1);
              }}
            />
          </View>
        </GlassCard>

        <View style={styles.row}>
          <Button label="Save PPTX" onPress={() => void save()} loading={busy} />
          <Button
            label="Present"
            variant="secondary"
            disabled={busy}
            onPress={async () => {
              const id = await save();
              if (id) navigation.navigate(Routes.SlidesPresenter, { id });
            }}
          />
        </View>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  card: { padding: 16, gap: 10 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10 },
  row: { flexDirection: "row", gap: 8, flexWrap: "wrap", alignItems: "center" },
  slideTabs: { maxHeight: 46 },
  slideEditor: { gap: 8, paddingVertical: 8 },
  bulletRow: { flexDirection: "row", gap: 6, alignItems: "center" },
  bulletInput: { flex: 1 },
  notes: { minHeight: 90, textAlignVertical: "top" },
});
