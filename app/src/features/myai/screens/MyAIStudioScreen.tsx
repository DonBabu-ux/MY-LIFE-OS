import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useTheme } from "@design";
import { GlassCard, Header, Text } from "../../../components";
import { Screen } from "../../../components/layout/Screen";
import { Routes } from "../../../navigation/routes";
import { getAiMode, getStorage } from "../../../services/ai/modelManager";
import { MyAiTile } from "../components/MyAiTile";
import { useAiCapabilities } from "../hooks/useAiCapabilities";

const formatBytes = (bytes: number): string => {
  if (bytes <= 0) return "Unknown";
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(unit === 0 ? 0 : 1)} ${units[unit]}`;
};

export const MyAIStudioScreen: React.FC = () => {
  const theme = useTheme();
  const navigation = useNavigation<any>();
  const capabilities = useAiCapabilities();
  const [freeBytes, setFreeBytes] = useState(0);
  const [mode] = useState(getAiMode());

  useEffect(() => {
    let mounted = true;
    void getStorage().then((info) => {
      if (mounted) setFreeBytes(info.availableBytes);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const tiles = [
    {
      icon: "mic-outline",
      title: "Recorder",
      description: "Lecture recording, markers and transcripts.",
      route: Routes.AiRecorder,
      badge: capabilities.recorder.available ? "Native" : undefined,
    },
    {
      icon: "document-text-outline",
      title: "Scanner",
      description: "Scan pages, OCR and save searchable documents.",
      route: Routes.AiScanner,
      badge: capabilities.scanner.available ? "ML Kit" : undefined,
    },
    {
      icon: "sparkles",
      title: "AI Assistant",
      description: "Rewrite, summarize and export polished writing.",
      route: Routes.AiAssistant,
      badge: capabilities.llm.available ? "Local" : undefined,
    },
    {
      icon: "cube-outline",
      title: "PDF Studio",
      description: "Create, merge, split and compress PDFs.",
      route: Routes.AiPdfStudio,
      badge: capabilities.pdf.available ? "Native" : undefined,
    },
    {
      icon: "school",
      title: "Study Centre",
      description: "Notes, flashcards and practice exams.",
      route: Routes.AiStudyCentre,
      badge: undefined,
    },
    {
      icon: "library",
      title: "My Library",
      description: "Recordings, documents, transcripts and PDFs.",
      route: Routes.AiLibrary,
      badge: undefined,
    },
  ];

  return (
    <Screen scroll>
      <Header
        title="MyAI Studio"
        subtitle="Private intelligence that works offline"
        onBack={() => navigation.goBack()}
        rightAction={{
          icon: "Models",
          onPress: () => navigation.navigate(Routes.AiModelManager),
        }}
      />

      <GlassCard intensity="strong" style={{ marginBottom: theme.spacing.xl, gap: theme.spacing.sm }}>
        <Text variant="captionStrong" color="accent">
          ON-DEVICE INTELLIGENCE
        </Text>
        <Text variant="h2" color="text">
          Your lecture, documents and writing stay yours.
        </Text>
        <Text variant="caption" color="textMuted">
          Mode: {mode.toUpperCase()} · Free storage: {formatBytes(freeBytes)} · Bundled, downloaded and consented cloud AI.
        </Text>
      </GlassCard>

      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          gap: theme.spacing.md,
          marginBottom: theme.spacing.xl,
        }}
      >
        {tiles.map((tile) => (
          <View key={tile.route} style={{ width: "47%" }}>
            <MyAiTile {...tile} onPress={() => navigation.navigate(tile.route)} />
          </View>
        ))}
      </View>

      <GlassCard intensity="subtle" style={{ gap: theme.spacing.sm }}>
        <Text variant="bodyStrong" color="text">
          Models are downloaded only when you ask for them.
        </Text>
        <Text variant="caption" color="textMuted">
          No API keys are stored in the APK. Cloud processing is disabled unless you explicitly
          authorize a request.
        </Text>
      </GlassCard>
    </Screen>
  );
};

export default MyAIStudioScreen;
