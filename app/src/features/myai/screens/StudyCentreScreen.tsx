import React, { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useTheme } from "@design";
import { Badge, Button, Chip, Divider, GlassCard, Header, Icon, Text } from "../../../components";
import { Screen } from "../../../components/layout/Screen";
import type { AiRow } from "../../../db/repositories/aiRepositories";
import { listFlashcards, listStudyMaterials } from "../../../services/ai/orchestrator";
import { AiStatusBanner } from "../components/AiStatusBanner";
import { useAiCapabilities } from "../hooks/useAiCapabilities";

const FILTERS: Array<{ value: string | undefined; label: string }> = [
  { value: undefined, label: "All" },
  { value: "study_notes", label: "Notes" },
  { value: "questions", label: "Questions" },
  { value: "flashcards", label: "Flashcards" },
  { value: "practice_exam", label: "Exam" },
  { value: "concepts", label: "Concepts" },
  { value: "definitions", label: "Definitions" },
];

const titleFor = (kind: string): string =>
  kind.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

export const StudyCentreScreen: React.FC = () => {
  const theme = useTheme();
  const navigation = useNavigation<any>();
  const capabilities = useAiCapabilities();

  const [filter, setFilter] = useState<string | undefined>(undefined);
  const [materials, setMaterials] = useState<AiRow[]>([]);
  const [selected, setSelected] = useState<AiRow | null>(null);
  const [cards, setCards] = useState<AiRow[]>([]);
  const [flipped, setFlipped] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setMaterials(listStudyMaterials(filter, 60));
    setSelected(null);
    setCards([]);
  }, [filter]);

  const handleSelect = (material: AiRow) => {
    setSelected(material);
    setCards(listFlashcards(String(material.id)));
    setFlipped({});
  };

  return (
    <Screen scroll>
      <Header
        title="Study Centre"
        subtitle="Lecture notes, questions, flashcards and exams"
        onBack={() => navigation.goBack()}
        rightAction={{ icon: "Assistant", onPress: () => navigation.navigate("AiAssistant") }}
      />

      <AiStatusBanner title="Study generation" capability={capabilities.llm} />

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm, marginVertical: theme.spacing.lg }}>
        {FILTERS.map((item) => (
          <Chip key={item.label} label={item.label} selected={filter === item.value} onPress={() => setFilter(item.value)} />
        ))}
      </View>

      {selected ? (
        <GlassCard intensity="strong" style={{ marginBottom: theme.spacing.lg, gap: theme.spacing.md }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View>
              <Text variant="h3">{titleFor(String(selected.kind))}</Text>
              <Text variant="caption" color="textMuted">
                {String(selected.source_kind ?? "source")} · {String(selected.created_at ?? "")}
              </Text>
            </View>
            <Pressable onPress={() => setSelected(null)} hitSlop={8}>
              <Icon name="close-outline" size={20} color={theme.colors.textMuted} />
            </Pressable>
          </View>
          <Text variant="body">{String(selected.content ?? "")}</Text>
          {cards.length > 0 ? (
            <View>
              <Divider />
              <Text variant="bodyStrong">Flashcards</Text>
              {cards.map((card) => {
                const id = String(card.id);
                const isFlipped = flipped[id] === true;
                return (
                  <Pressable key={id} onPress={() => setFlipped((current) => ({ ...current, [id]: !current[id] }))}>
                    <GlassCard intensity="subtle" style={{ marginTop: theme.spacing.sm, gap: theme.spacing.xs }}>
                      <Text variant="captionStrong" color="accent">{isFlipped ? "Answer" : "Question"}</Text>
                      <Text variant="body">{isFlipped ? String(card.back ?? "") : String(card.front ?? "")}</Text>
                      <Text variant="caption" color="textMuted">Tap to flip</Text>
                    </GlassCard>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
          <Button
            label="Export as PDF"
            variant="secondary"
            size="sm"
            onPress={() => navigation.navigate("AiPdfStudio")}
          />
        </GlassCard>
      ) : null}

      {materials.length === 0 ? (
        <GlassCard intensity="subtle">
          <Text variant="bodyStrong">No study material yet.</Text>
          <Text variant="caption" color="textMuted">
            Record a lecture and create a full lecture pack, or generate notes in AI Assistant.
          </Text>
          <View style={{ flexDirection: "row", gap: theme.spacing.sm, marginTop: theme.spacing.md }}>
            <Button label="Recorder" size="sm" onPress={() => navigation.navigate("AiRecorder")} />
            <Button label="Assistant" size="sm" variant="secondary" onPress={() => navigation.navigate("AiAssistant")} />
          </View>
        </GlassCard>
      ) : (
        materials.map((material) => (
          <GlassCard
            key={String(material.id)}
            intensity={selected?.id === material.id ? "strong" : "regular"}
            style={{ marginBottom: theme.spacing.sm, gap: theme.spacing.sm }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: theme.spacing.sm }}>
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">{titleFor(String(material.kind))}</Text>
                <Text variant="caption" color="textMuted" numberOfLines={1}>
                  {String(material.content ?? "").slice(0, 140)}
                </Text>
              </View>
              <Badge label={String(material.source_kind ?? "source")} variant="neutral" size="small" />
            </View>
            <Button label="Open" size="sm" variant="secondary" onPress={() => handleSelect(material)} />
          </GlassCard>
        ))
      )}
    </Screen>
  );
};

export default StudyCentreScreen;
