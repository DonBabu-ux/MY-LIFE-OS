import React, { useCallback, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useTheme } from "@design";
import { Badge, GlassCard, Header, Text } from "../../../components";
import { Screen } from "../../../components/layout/Screen";
import { Routes } from "../../../navigation/routes";
import { officeDocumentRepository } from "../../../db/repositories/officeRepositories";
import { OfficeQuickAction } from "../components/OfficeQuickAction";

type OfficeDoc = {
  id: string;
  title: string;
  kind: string;
  updated_at: string;
  path: string;
};

const kindLabel: Record<string, string> = {
  document: "Document",
  spreadsheet: "Sheet",
  presentation: "Slides",
  pdf: "PDF",
  image: "Image",
  audio: "Audio",
  transcript: "Transcript",
  scan: "Scan",
  ai_generated: "AI",
};

export const OfficeHomeScreen: React.FC = () => {
  const theme = useTheme();
  const navigation = useNavigation<any>();
  const [recent, setRecent] = useState<OfficeDoc[]>([]);

  useFocusEffect(
    useCallback(() => {
      try {
        setRecent(officeDocumentRepository.listRecent(8) as OfficeDoc[]);
      } catch {
        setRecent([]);
      }
    }, []),
  );

  return (
    <Screen edges={["top"]} style={styles.screen}>
      <Header
        title="MyOffice"
        subtitle="Documents, PDFs, sheets, slides and files"
        showBack
        onBack={() => navigation.goBack()}
        right={<Badge label="Offline-first" variant="accent" size="small" />}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <GlassCard intensity="strong" style={styles.hero}>
          <Text variant="bodyStrong" style={{ color: theme.colors.text }}>
            Professional workspace, on your device
          </Text>
          <Text variant="caption" color="textMuted">
            MyOffice keeps documents local by default. AI, imports and exports share one file library so you do not
            move files around manually.
          </Text>
        </GlassCard>

        <View style={styles.grid}>
          <OfficeQuickAction icon="document-text-outline" label="MyOffice" subtitle="Writer & templates" color="#3B82F6" onPress={() => navigation.navigate(Routes.MyOfficeWriter)} />
          <OfficeQuickAction icon="reader-outline" label="MyPDF" subtitle="Read, annotate, export" color="#EF4444" onPress={() => navigation.navigate(Routes.MyPdfStudio)} />
          <OfficeQuickAction icon="grid-outline" label="MySheets" subtitle="XLSX/CSV creator" color="#10B981" onPress={() => navigation.navigate(Routes.MySheets)} />
          <OfficeQuickAction icon="easel-outline" label="MySlides" subtitle="PPTX creator" color="#F59E0B" onPress={() => navigation.navigate(Routes.MySlides)} />
          <OfficeQuickAction icon="image-outline" label="MyImage" subtitle="Import & manage" color="#9A86E8" onPress={() => navigation.navigate(Routes.MyImage)} />
          <OfficeQuickAction icon="sparkles" label="MyAI Office" subtitle="Write, summarize, export" color={theme.colors.accent} onPress={() => navigation.navigate(Routes.MyAiOffice)} />
          <OfficeQuickAction icon="folder-open-outline" label="MyFiles" subtitle="All local files" color="#64748B" onPress={() => navigation.navigate(Routes.MyFiles)} />
          <OfficeQuickAction icon="scan-outline" label="Scanner" subtitle="Scan to PDF/OCR" color="#14B8A6" onPress={() => navigation.navigate(Routes.AiScanner)} />
        </View>

        <GlassCard intensity="regular" style={styles.section}>
          <View style={styles.sectionHead}>
            <Text variant="bodyStrong">Recent files</Text>
            <Text variant="caption" color="textMuted" onPress={() => navigation.navigate(Routes.MyFiles)}>
              Open MyFiles
            </Text>
          </View>
          {recent.length === 0 ? (
            <Text variant="caption" color="textMuted">
              No office files yet. Scans, PDFs and AI exports will appear here.
            </Text>
          ) : (
            recent.map((doc) => (
              <View key={doc.id} style={[styles.row, { borderColor: theme.colors.border }]}>
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong" numberOfLines={1}>{doc.title}</Text>
                  <Text variant="caption" color="textMuted">{kindLabel[doc.kind] ?? doc.kind} • {new Date(doc.updated_at).toLocaleString()}</Text>
                </View>
                <Badge label={kindLabel[doc.kind] ?? doc.kind} variant="neutral" size="small" />
              </View>
            ))
          )}
        </GlassCard>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  hero: { padding: 16, gap: 6 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  section: { padding: 14, gap: 10 },
  sectionHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  row: { paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, gap: 2 },
});
