import React from "react";
import { ScrollView, StyleSheet, TextInput, TouchableOpacity, View } from "react-native";
import { myos } from "@design";
import { Screen, Header, Icon, Text } from "../components";
import { userRepository } from "../db/repositories/userRepository";
import { settingsRepository } from "../db/repositories/settingsRepository";
import { useSettingsStore } from "../state/settingsStore";

export const ProfileScreen: React.FC = () => {
  const { displayName, callerVisibility } = userRepository.getProfile();
  const [name, setName] = React.useState(displayName);
  const [identityVisible, setIdentityVisible] = React.useState(callerVisibility === 1);
  const [saved, setSaved] = React.useState(false);

  const save = () => {
    userRepository.upsert({ displayName: name.trim() || "M.Y.O.S. User", callerVisibility: identityVisible });
    settingsRepository.set("preferredName", name.trim() || "there");
    setSaved(true);
  };

  return (
    <Screen style={[styles.screen, { backgroundColor: myos.bg }]} edges={["top", "bottom"]}>
      <Header title="Profile" subtitle="Local display preferences" />

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{(name || "M").slice(0, 1).toUpperCase()}</Text>
          </View>
          <Text variant="title" style={styles.name}>
            {name || "there"}
          </Text>
          <Text variant="caption" color="textMuted">
            Stored only in this device's encrypted settings.
          </Text>
        </View>

        <View style={styles.card}>
          <Text variant="bodyStrong" style={styles.sectionTitle}>
            Display name
          </Text>
          <Text variant="caption" color="textMuted">
            Used in your greeting.
          </Text>
          <Text style={styles.inputLabel}>Preferred name</Text>
          <TextInput
            value={name}
            onChangeText={(value) => {
              setName(value);
              setSaved(false);
            }}
            placeholder="Your name"
            placeholderTextColor={myos.textMuted}
            style={styles.input}
          />
          <TouchableOpacity style={styles.saveButton} onPress={save}>
            <Text variant="bodyStrong" style={styles.saveText}>
              {saved ? "Saved" : "Save profile"}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text variant="bodyStrong" style={styles.sectionTitle}>
            Caller identity visibility
          </Text>
          <Text variant="caption" color="textMuted">
            {identityVisible
              ? "Your display name may be shown to locally matched callers."
              : "Hidden. No caller profile information is shared."}
          </Text>
          <TouchableOpacity style={styles.toggleRow} onPress={() => setIdentityVisible(!identityVisible)}>
            <Icon name="shield-checkmark-outline" size={18} color={myos.accent} />
            <Text variant="body" style={styles.toggleText}>
              {identityVisible ? "Hide my information" : "Show my information"}
            </Text>
            <Icon name="chevron-forward" size={16} color={myos.textMuted} />
          </TouchableOpacity>
        </View>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  hero: {
    alignItems: "center",
    gap: 5,
    padding: 22,
    borderRadius: 22,
    backgroundColor: myos.surface,
    borderWidth: 1,
    borderColor: myos.border,
  },
  avatar: {
    width: 62,
    height: 62,
    borderRadius: 31,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: myos.accentWash,
    borderWidth: 1,
    borderColor: myos.accentBorder,
  },
  avatarText: { color: myos.accent, fontSize: 24, fontWeight: "700" },
  name: { color: myos.text },
  card: {
    padding: 16,
    borderRadius: 20,
    gap: 10,
    backgroundColor: myos.surface,
    borderWidth: 1,
    borderColor: myos.border,
  },
  sectionTitle: { color: myos.text },
  inputLabel: { color: myos.textMuted, fontSize: 12, marginTop: 6 },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: myos.border,
    backgroundColor: myos.surfaceAlt,
    color: myos.text,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  saveButton: {
    alignItems: "center",
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: myos.accent,
  },
  saveText: { color: "#FFFFFF" },
  toggleRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingTop: 6 },
  toggleText: { flex: 1, color: myos.text },
});