import React from "react";
import { ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { Linking } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { MoreStackParamList } from "../../../navigation/types";
import type { RouteProp } from "@react-navigation/native";
import { myos } from "@design";
import { Screen, Header, Icon, Text } from "../../../components";
import { Routes } from "../../../navigation/routes";
import { contactRepository } from "../../../db/repositories/contactRepository";
import { useSettingsStore } from "../../../state/settingsStore";

type ProfileRoute = RouteProp<MoreStackParamList, "CallerProfile">;

export const CallerProfileScreen: React.FC = () => {
  const route = useRoute<ProfileRoute>();
  const navigation = useNavigation<any>();
  const { number, name } = route.params;
  const blockedNumbers = useSettingsStore((s) => s.blockedNumbers);
  const toggleBlocked = useSettingsStore((s) => s.toggleBlockedNumber);
  const addSpamReport = useSettingsStore((s) => s.addSpamReport);
  const spamReports = useSettingsStore((s) => s.spamReports);

  const localProfile = React.useMemo(() => {
    try {
      const matches = contactRepository.search(number);
      return matches[0] ?? null;
    } catch {
      return null;
    }
  }, [number]);

  const displayName = name ?? localProfile?.display_name ?? null;
  const reportCount = spamReports.filter((report) => report.number === number).length;
  const blocked = blockedNumbers.includes(number);

  return (
    <Screen style={[styles.screen, { backgroundColor: myos.bg }]} edges={["top", "bottom"]}>
      <Header title="Caller profile" subtitle="Local identity preview" />

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{(displayName ?? number).slice(0, 2).toUpperCase()}</Text>
          </View>
          <Text variant="title" style={styles.name}>
            {displayName ?? "Unknown caller"}
          </Text>
          <Text variant="body" color="textMuted">
            {number}
          </Text>
          <View style={styles.statusRow}>
            <View style={[styles.dot, { backgroundColor: displayName ? myos.accent : myos.textMuted }]} />
            <Text variant="caption" color="textMuted">
              {displayName ? "Saved contact · not verified" : "Unknown · identity not available"}
            </Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text variant="bodyStrong" style={styles.sectionTitle}>
            Available information
          </Text>
          <InfoLine label="Display name" value={displayName ?? "Not available"} />
          <InfoLine label="M.Y.O.S. username" value="Not available in this build" />
          <InfoLine label="Verification" value="No verification service connected" />
          <InfoLine
            label="Community reports"
            value={reportCount > 0 ? `${reportCount} report(s) · unconfirmed` : "None"}
          />
          <InfoLine label="Local block" value={blocked ? "Blocked" : "Not blocked"} />
        </View>

        <View style={styles.card}>
          <Text variant="bodyStrong" style={styles.sectionTitle}>
            Actions
          </Text>
          <Action
            icon="phone-outline"
            label="Call back"
            onPress={() => void Linking.openURL(`tel:${number}`)}
          />
          <Action
            icon="person-outline"
            label="Open saved contact"
            onPress={() =>
              displayName ? navigation.navigate(Routes.ContactsList) : undefined
            }
          />
          <Action
            icon="alert-circle-outline"
            label="Report as spam"
            onPress={() => {
              addSpamReport(number, "suspicious");
              navigation.navigate(Routes.SpamReports);
            }}
          />
          <Action
            icon={blocked ? "lock-open-outline" : "lock-closed-outline"}
            label={blocked ? "Unblock number" : "Block number"}
            onPress={() => toggleBlocked(number)}
          />
        </View>

        <Text variant="caption" color="textMuted" style={styles.disclaimer}>
          Only information already stored on this device is shown. A phone number alone never
          produces a fabricated legal name or verified identity.
        </Text>
      </ScrollView>
    </Screen>
  );
};

const InfoLine: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <View style={styles.infoLine}>
    <Text variant="caption" color="textMuted">
      {label}
    </Text>
    <Text variant="caption" style={styles.infoValue}>
      {value}
    </Text>
  </View>
);

const Action: React.FC<{ icon: string; label: string; onPress: () => void }> = ({
  icon,
  label,
  onPress,
}) => (
  <TouchableOpacity style={styles.action} onPress={onPress}>
    <Icon name={icon} size={18} color={myos.accent} />
    <Text variant="body" style={styles.actionText}>
      {label}
    </Text>
    <Icon name="chevron-forward" size={15} color={myos.textMuted} />
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  hero: {
    alignItems: "center",
    gap: 6,
    padding: 22,
    borderRadius: 22,
    backgroundColor: myos.surface,
    borderWidth: 1,
    borderColor: myos.border,
  },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: myos.accentWash,
    borderWidth: 1,
    borderColor: myos.accentBorder,
    marginBottom: 6,
  },
  avatarText: { color: myos.accent, fontSize: 22, fontWeight: "700" },
  name: { color: myos.text },
  statusRow: { flexDirection: "row", alignItems: "center", gap: 7, marginTop: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  card: {
    padding: 16,
    borderRadius: 20,
    gap: 10,
    backgroundColor: myos.surface,
    borderWidth: 1,
    borderColor: myos.border,
  },
  sectionTitle: { color: myos.text, marginBottom: 4 },
  infoLine: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  infoValue: { color: myos.text, flexShrink: 1, textAlign: "right" },
  action: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  actionText: { flex: 1, color: myos.text },
  disclaimer: { lineHeight: 18, textAlign: "center" },
});
