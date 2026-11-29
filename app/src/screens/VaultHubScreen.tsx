import React from "react";
import { ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { myos } from "@design";
import { Screen, Header, Icon, Text } from "../components";
import { Routes } from "../navigation/routes";

export const VaultHubScreen: React.FC = () => {
  const navigation = useNavigation<any>();

  const sections = [
    {
      title: "Private notes & diary",
      caption: "Encrypted local notes, tags and private journal entries",
      icon: "document-outline",
      onPress: () => navigation.navigate(Routes.NotesList),
    },
    {
      title: "Scanned receipts",
      caption: "Receipts imported from this device with local OCR metadata",
      icon: "receipt-outline",
      onPress: () => navigation.navigate(Routes.TabMoney, { screen: Routes.ReceiptsList }),
    },
    {
      title: "Documents & files",
      caption: "Office documents, PDFs and MyFiles stored app-private",
      icon: "folder-outline",
      onPress: () => navigation.navigate(Routes.TabMore, { screen: Routes.MyFiles }),
    },
    {
      title: "Document scanner",
      caption: "Scan paper records on-device; nothing leaves the phone",
      icon: "camera-outline",
      onPress: () => navigation.navigate(Routes.TabMore, { screen: Routes.AiScanner }),
    },
    {
      title: "Personal records",
      caption: "Tags and collections for organizing private information",
      icon: "key-outline",
      onPress: () => navigation.navigate(Routes.TagsManager),
    },
  ];

  return (
    <Screen style={[styles.screen, { backgroundColor: myos.bg }]} edges={["top", "bottom"]}>
      <Header title="Private Vault" subtitle="Local encrypted storage" />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.statusCard}>
          <View style={styles.statusIcon}>
            <Icon name="shield-checkmark" size={22} color={myos.success} />
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong" style={styles.statusTitle}>
              Device is the source of truth
            </Text>
            <Text variant="caption" color="textMuted">
              Vault contents stay in encrypted app-private storage and are never uploaded without explicit consent.
            </Text>
          </View>
        </View>

        <Text variant="captionStrong" color="textMuted" style={styles.sectionTitle}>
          VAULT CONTENTS
        </Text>

        <View style={styles.card}>
          {sections.map((section, index) => (
            <React.Fragment key={section.title}>
              {index > 0 ? <View style={styles.divider} /> : null}
              <TouchableOpacity style={styles.row} onPress={section.onPress} activeOpacity={0.75}>
                <View style={styles.iconBox}>
                  <Icon name={section.icon} size={19} color={myos.accent} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="bodyStrong" style={styles.rowTitle}>
                    {section.title}
                  </Text>
                  <Text variant="caption" color="textMuted">
                    {section.caption}
                  </Text>
                </View>
                <Icon name="chevron-forward" size={16} color={myos.textMuted} />
              </TouchableOpacity>
            </React.Fragment>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  statusCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderRadius: 20,
    backgroundColor: myos.surface,
    borderWidth: 1,
    borderColor: myos.border,
  },
  statusIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(53,201,145,0.12)",
  },
  statusTitle: { color: myos.text },
  sectionTitle: { fontSize: 11, letterSpacing: 0.8 },
  card: {
    padding: 4,
    borderRadius: 20,
    backgroundColor: myos.surface,
    borderWidth: 1,
    borderColor: myos.border,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: myos.accentWash,
  },
  rowTitle: { color: myos.text },
  divider: { height: 1, backgroundColor: myos.divider, marginHorizontal: 14 },
});
