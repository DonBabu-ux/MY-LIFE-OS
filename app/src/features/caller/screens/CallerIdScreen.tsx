import React from "react";
import { ScrollView, StyleSheet, Switch, TouchableOpacity, View } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { myos } from "@design";
import { Screen, Header, Icon, Text } from "../../../components";
import { Routes } from "../../../navigation/routes";
import { requestAppPermission } from "../../../permissions";
import { useSettingsStore } from "../../../state/settingsStore";
import { callerBridge } from "../services/callerBridge";

export const CallerIdScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const callerIdEnabled = useSettingsStore((s) => s.callerIdEnabled);
  const identityVisible = useSettingsStore((s) => s.callerIdentityVisible);
  const permissions = useSettingsStore((s) => s.permissions);
  const blockedNumbers = useSettingsStore((s) => s.blockedNumbers);
  const spamReports = useSettingsStore((s) => s.spamReports);
  const setCallerIdEnabled = useSettingsStore((s) => s.setCallerIdEnabled);
  const setCallerIdentityVisible = useSettingsStore((s) => s.setCallerIdentityVisible);
  const [nativeSupported, setNativeSupported] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [roleHeld, setRoleHeld] = React.useState(false);

  const silencedNumbers = React.useMemo(() => {
    const counts = new Map<string, number>();
    spamReports.forEach((report) => counts.set(report.number, (counts.get(report.number) ?? 0) + 1));
    return Array.from(counts.entries())
      .filter(([, count]) => count >= 3)
      .map(([number]) => number);
  }, [spamReports]);

  useFocusEffect(
    React.useCallback(() => {
      let active = true;
      void callerBridge.isScreeningRoleHeld().then((held) => {
        if (active) setRoleHeld(held);
      });
      return () => {
        active = false;
      };
    }, []),
  );

  React.useEffect(() => {
    if (!nativeSupported) return;
    void callerBridge.setScreeningRules(callerIdEnabled, blockedNumbers, silencedNumbers);
  }, [callerIdEnabled, blockedNumbers, silencedNumbers, nativeSupported]);

  React.useEffect(() => {
    let active = true;
    void (async () => {
      const supported = callerBridge.supported();
      const callLog = await callerBridge.hasCallLogPermission();
      const contacts = await callerBridge.hasContactsPermission();
      if (!active) return;
      setNativeSupported(supported);
      if (callLog !== permissions.callLog) useSettingsStore.getState().setPermission("callLog", callLog);
      if (contacts !== permissions.contacts) useSettingsStore.getState().setPermission("contacts", contacts);
    })();
    return () => {
      active = false;
    };
  }, [permissions.callLog, permissions.contacts]);

  const enable = async () => {
    setBusy(true);
    const callLog = await requestAppPermission("callLog");
    const contacts = await requestAppPermission("contacts");
    setCallerIdEnabled(callLog || contacts);
    setBusy(false);
  };

  return (
    <Screen style={[styles.screen, { backgroundColor: myos.bg }]} edges={["top", "bottom"]}>
      <Header title="M.Y.O.S. Caller ID" subtitle="On-device call intelligence" />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={[styles.card, { borderColor: myos.accentBorder }]}>
          <View style={styles.cardHead}>
            <View style={styles.iconBox}>
              <Icon name="phone-outline" size={22} color={myos.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="title" style={{ color: myos.text }}>
                Caller identification
              </Text>
              <Text variant="caption" color="textMuted">
                {nativeSupported ? "Android call-log bridge available" : "Native bridge unavailable on this build"}
              </Text>
            </View>
            <Switch
              value={callerIdEnabled}
              disabled={busy || !nativeSupported}
              onValueChange={(value) => (value ? void enable() : setCallerIdEnabled(false))}
              trackColor={{ false: myos.surfaceAlt, true: myos.accent }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={styles.statusRow}>
            <StatusDot ok={permissions.callLog} />
            <Text variant="caption" color="textMuted">
              Call history: {permissions.callLog ? "permission granted" : "permission not granted"}
            </Text>
          </View>
          <View style={styles.statusRow}>
            <StatusDot ok={permissions.contacts} />
            <Text variant="caption" color="textMuted">
              Contact names: {permissions.contacts ? "permission granted" : "permission not granted"}
            </Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text variant="bodyStrong" style={styles.sectionTitle}>
            Android call screening
          </Text>
          <View style={styles.statusRow}>
            <StatusDot ok={roleHeld} />
            <Text variant="caption" color="textMuted">
              {roleHeld ? "M.Y.O.S. is the active call-screening app" : "Call-screening role not granted"}
            </Text>
          </View>
          <Text variant="caption" color="textMuted" style={styles.note}>
            Blocks only numbers you explicitly blocked. Silences numbers with at least three local
            reports. A single report never blocks or silences a caller.
          </Text>
          {!roleHeld ? (
            <TouchableOpacity
              style={styles.roleButton}
              onPress={() =>
                void callerBridge.openScreeningRoleSettings().then(() =>
                  callerBridge.isScreeningRoleHeld().then(setRoleHeld),
                )
              }
            >
              <Text variant="bodyStrong" style={styles.roleButtonText}>
                Set as caller ID app
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={styles.card}>
          <Text variant="bodyStrong" style={styles.sectionTitle}>
            Open
          </Text>
          <TouchableOpacity style={styles.row} onPress={() => navigation.navigate(Routes.RecentCalls)}>
            <Icon name="today" size={19} color={myos.accent} />
            <Text variant="body" style={styles.rowText}>
              Recent calls
            </Text>
            <Icon name="chevron-forward" size={16} color={myos.textMuted} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.row} onPress={() => navigation.navigate(Routes.SpamReports)}>
            <Icon name="alert-circle-outline" size={19} color={myos.danger} />
            <Text variant="body" style={styles.rowText}>
              Spam reports & blocked numbers
            </Text>
            <Icon name="chevron-forward" size={16} color={myos.textMuted} />
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text variant="bodyStrong" style={styles.sectionTitle}>
            Privacy
          </Text>
          <View style={styles.privacyRow}>
            <View style={{ flex: 1 }}>
              <Text variant="body">Show my profile information to matched callers</Text>
              <Text variant="caption" color="textMuted">
                Off by default. No account directory is bundled in this offline build.
              </Text>
            </View>
            <Switch
              value={identityVisible}
              onValueChange={setCallerIdentityVisible}
              trackColor={{ false: myos.surfaceAlt, true: myos.accent }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        <View style={styles.card}>
          <Text variant="bodyStrong" style={styles.sectionTitle}>
            What this can and cannot do
          </Text>
          <Text variant="caption" color="textMuted" style={styles.note}>
            Identifies numbers already saved in your device contacts. It does not use Truecaller's
            private database and never invents a name for an unknown caller.
          </Text>
          <Text variant="caption" color="textMuted" style={styles.note}>
            No M.Y.O.S. user directory is available in this build, so registered-user identity and
            verification badges are not claimed. Call screening cannot display a caller name on the
            system dialer.
          </Text>
        </View>
      </ScrollView>
    </Screen>
  );
};

const StatusDot: React.FC<{ ok: boolean }> = ({ ok }) => (
  <View style={[styles.dot, { backgroundColor: ok ? myos.success : myos.danger }]} />
);

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: myos.border,
    backgroundColor: myos.surface,
    padding: 16,
    gap: 12,
  },
  cardHead: { flexDirection: "row", alignItems: "center", gap: 12 },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: myos.accentWash,
    alignItems: "center",
    justifyContent: "center",
  },
  statusRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  sectionTitle: { color: myos.text },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  rowText: { flex: 1, color: myos.text },
  privacyRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  roleButton: {
    alignItems: "center",
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: myos.accent,
  },
  roleButtonText: { color: "#FFFFFF" },
  note: { lineHeight: 18 },
});
