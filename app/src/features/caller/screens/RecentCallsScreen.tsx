import React from "react";
import {
  FlatList,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Linking } from "react-native";
import { myos } from "@design";
import { Screen, Header, Icon, Text } from "../../../components";
import { Routes } from "../../../navigation/routes";
import { requestAppPermission } from "../../../permissions";
import { useSettingsStore } from "../../../state/settingsStore";
import { callerBridge, type RecentCallRecord } from "../services/callerBridge";

export const RecentCallsScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const [calls, setCalls] = React.useState<RecentCallRecord[]>([]);
  const [query, setQuery] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [contactNames, setContactNames] = React.useState<Record<string, string>>({});
  const blockedNumbers = useSettingsStore((s) => s.blockedNumbers);
  const spamReports = useSettingsStore((s) => s.spamReports);
  const callerIdEnabled = useSettingsStore((s) => s.callerIdEnabled);

  const load = React.useCallback(async () => {
    setLoading(true);
    const hasPermission = await callerBridge.hasCallLogPermission();
    if (!hasPermission) {
      setCalls([]);
      setLoading(false);
      return;
    }
    const records = await callerBridge.getRecentCalls(100);
    setCalls(records);
    if (await callerBridge.hasContactsPermission()) {
      const names: Record<string, string> = {};
      for (const record of records.slice(0, 40)) {
        const match = await callerBridge.lookupContact(record.number);
        if (match?.name) names[record.number] = match.name;
      }
      setContactNames(names);
    }
    setLoading(false);
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const filtered = calls.filter((call) => {
    if (!query.trim()) return true;
    const term = query.toLowerCase();
    return (
      call.number.includes(term) ||
      (call.contactName ?? contactNames[call.number] ?? "").toLowerCase().includes(term)
    );
  });

  const directionColor = (direction: RecentCallRecord["direction"]) =>
    direction === "missed" ? myos.danger : direction === "outgoing" ? myos.accent : myos.success;

  return (
    <Screen style={[styles.screen, { backgroundColor: myos.bg }]} edges={["top", "bottom"]}>
      <Header title="Recent calls" subtitle="Local call history" />

      <View style={styles.searchWrap}>
        <Icon name="search" size={17} color={myos.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search number or saved name"
          placeholderTextColor={myos.textMuted}
          style={styles.search}
        />
      </View>

      {!callerIdEnabled ? (
        <View style={styles.notice}>
          <Text variant="caption" color="textMuted">
            Caller ID is disabled. Enable it to resolve saved contact names.
          </Text>
          <TouchableOpacity onPress={() => void requestAppPermission("callLog").then(load)}>
            <Text variant="caption" style={styles.link}>
              Grant call history access
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <FlatList
        data={filtered}
        keyExtractor={(item) => `${item.id}-${item.timestamp}`}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Icon name="phone-outline" size={26} color={myos.textMuted} />
            <Text variant="body" color="textMuted" style={styles.emptyText}>
              {loading ? "Reading local call history…" : "No call history is available with the granted permissions."}
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const name = item.contactName ?? contactNames[item.number];
          const reportCount = spamReports.filter((report) => report.number === item.number).length;
          const status = name ? "Saved contact" : reportCount > 0 ? "Community reports" : "Unknown number";

          return (
            <TouchableOpacity
              style={styles.row}
              onPress={() =>
                navigation.navigate(Routes.CallerProfile, {
                  number: item.number,
                  name,
                })
              }
            >
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{(name ?? item.number).slice(0, 2).toUpperCase()}</Text>
              </View>
              <View style={styles.copy}>
                <Text variant="bodyStrong" style={styles.name}>
                  {name ?? item.number}
                </Text>
                <Text variant="caption" color="textMuted">
                  {item.number} · {new Date(item.timestamp).toLocaleString()}
                </Text>
                <Text variant="caption" style={{ color: directionColor(item.direction) }}>
                  {item.direction} · {Math.round(item.durationSeconds)}s · {status}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => void Linking.openURL(`tel:${item.number}`)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Icon name="phone-outline" size={19} color={myos.accent} />
              </TouchableOpacity>
            </TouchableOpacity>
          );
        }}
      />

      {blockedNumbers.length > 0 ? (
        <Text variant="caption" color="textMuted" style={styles.blockedNote}>
          {blockedNumbers.length} number(s) blocked locally
        </Text>
      ) : null}
    </Screen>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 16,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: myos.border,
    backgroundColor: myos.surface,
  },
  search: { flex: 1, color: myos.text, paddingVertical: 11, fontSize: 14 },
  notice: {
    marginHorizontal: 16,
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: myos.surface,
    borderWidth: 1,
    borderColor: myos.border,
  },
  link: { color: myos.accent },
  list: { padding: 16, gap: 8 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 18,
    backgroundColor: myos.surface,
    borderWidth: 1,
    borderColor: myos.border,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: myos.accentWash,
    borderWidth: 1,
    borderColor: myos.accentBorder,
  },
  avatarText: { color: myos.accent, fontWeight: "700", fontSize: 13 },
  copy: { flex: 1, gap: 2 },
  name: { color: myos.text },
  empty: { alignItems: "center", gap: 10, paddingVertical: 60 },
  emptyText: { textAlign: "center" },
  blockedNote: { textAlign: "center", paddingBottom: 16 },
});
