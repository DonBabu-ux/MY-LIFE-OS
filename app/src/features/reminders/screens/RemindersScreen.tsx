import React from "react";
import { ScrollView, StyleSheet, TextInput, TouchableOpacity, View } from "react-native";
import { myos } from "@design";
import { Screen, Header, Icon, Text } from "../../../components";
import { reminderRepository } from "../../../db/repositories/reminderRepository";
import { requestAppPermission } from "../../../permissions";
import { reminderService } from "../services/reminderService";

const REPEATS = ["none", "daily", "weekly", "monthly"] as const;

export const RemindersScreen: React.FC = () => {
  const [items, setItems] = React.useState(() => reminderRepository.all());
  const [title, setTitle] = React.useState("");
  const [note, setNote] = React.useState("");
  const [fireAt, setFireAt] = React.useState(`${new Date().toISOString().slice(0, 10)}T09:00`);
  const [repeatRule, setRepeatRule] = React.useState<(typeof REPEATS)[number]>("none");
  const [permissionGranted, setPermissionGranted] = React.useState(false);
  const [message, setMessage] = React.useState("");

  const refresh = React.useCallback(() => setItems(reminderRepository.all()), []);

  React.useEffect(() => {
    void requestAppPermission("notifications").then(setPermissionGranted);
  }, []);

  const add = async () => {
    try {
      const result = await reminderService.save({
        title,
        note: note || null,
        fireAt: new Date(fireAt).toISOString(),
        repeatRule,
      });
      setMessage(result.scheduled ? "Reminder saved and scheduled." : `Saved locally. ${result.reason ?? "System scheduling unavailable."}`);
      setTitle("");
      setNote("");
      refresh();
    } catch {
      setMessage("Enter a title and a valid date/time.");
    }
  };

  return (
    <Screen style={[styles.screen, { backgroundColor: myos.bg }]} edges={["top", "bottom"]}>
      <Header title="Reminders" subtitle="Time-based alerts" />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <Text variant="bodyStrong" style={styles.sectionTitle}>
            New reminder
          </Text>
          {!permissionGranted ? (
            <Text variant="caption" style={{ color: myos.warning }}>
              Notification permission is not granted. Reminders will be stored locally but may not alert you.
            </Text>
          ) : null}
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Reminder title"
            placeholderTextColor={myos.textMuted}
            style={styles.input}
          />
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Note (optional)"
            placeholderTextColor={myos.textMuted}
            style={styles.input}
          />
          <TextInput
            value={fireAt}
            onChangeText={setFireAt}
            placeholder="YYYY-MM-DDTHH:mm"
            placeholderTextColor={myos.textMuted}
            style={styles.input}
          />
          <View style={styles.chipRow}>
            {REPEATS.map((option) => (
              <TouchableOpacity
                key={option}
                style={[styles.chip, repeatRule === option && styles.chipActive]}
                onPress={() => setRepeatRule(option)}
              >
                <Text variant="caption" style={repeatRule === option ? styles.chipTextActive : styles.chipText}>
                  {option}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity style={styles.primaryButton} onPress={() => void add()}>
            <Text variant="bodyStrong" style={styles.buttonText}>
              Save reminder
            </Text>
          </TouchableOpacity>
          {message ? (
            <Text variant="caption" color="textMuted">
              {message}
            </Text>
          ) : null}
        </View>

        {items.length === 0 ? (
          <View style={styles.card}>
            <Text variant="body" color="textMuted">
              No reminders saved.
            </Text>
          </View>
        ) : null}

        {items.map((item) => (
          <View key={item.id} style={styles.card}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="bodyStrong" style={styles.name}>
                  {item.title}
                </Text>
                <Text variant="caption" color="textMuted">
                  {`${new Date(item.fire_at).toLocaleString()} · ${item.repeat_rule}`}
                </Text>
                {item.note ? (
                  <Text variant="caption" color="textMuted">
                    {item.note}
                  </Text>
                ) : null}
              </View>
              <TouchableOpacity
                onPress={() => {
                  reminderService.remove(item.id);
                  refresh();
                }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Icon name="trash-outline" size={17} color={myos.danger} />
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              style={styles.toggleButton}
              onPress={() => {
                reminderService.toggle(item.id, item.enabled !== 1);
                refresh();
              }}
            >
              <Text variant="caption" style={styles.toggleText}>
                {item.enabled === 1 ? "Disable" : "Enable"}
              </Text>
            </TouchableOpacity>
          </View>
        ))}
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  card: {
    padding: 16,
    borderRadius: 20,
    gap: 11,
    backgroundColor: myos.surface,
    borderWidth: 1,
    borderColor: myos.border,
  },
  sectionTitle: { color: myos.text },
  name: { color: myos.text },
  rowBetween: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: myos.surfaceAlt,
    borderWidth: 1,
    borderColor: myos.border,
  },
  chipActive: { backgroundColor: myos.accentWash, borderColor: myos.accentBorder },
  chipText: { color: myos.textMuted },
  chipTextActive: { color: myos.accent },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: myos.border,
    backgroundColor: myos.surfaceAlt,
    color: myos.text,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  primaryButton: {
    alignItems: "center",
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: myos.accent,
  },
  buttonText: { color: "#FFFFFF", fontWeight: "700" },
  toggleButton: {
    alignItems: "center",
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: myos.accentWash,
  },
  toggleText: { color: myos.accent },
});
