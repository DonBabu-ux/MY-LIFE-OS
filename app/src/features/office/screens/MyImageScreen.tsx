import React, { useState } from "react";
import { Alert, Image, ScrollView, StyleSheet, Switch, TextInput, View } from "react-native";
import DocumentPicker from "react-native-document-picker";
import { useNavigation } from "@react-navigation/native";
import { useTheme } from "@design";
import { Badge, Button, Chip, GlassCard, Header, Text } from "../../../components";
import { Screen } from "../../../components/layout/Screen";
import { Routes } from "../../../navigation/routes";
import { getAiCapabilities } from "../../../services/ai/orchestrator";
import {
  DEFAULT_IMAGE_EDIT,
  editLocalImage,
  importExternalFile,
  type ImageEditOptions,
} from "../../../services/office";

const EFFECTS: ImageEditOptions["effect"][] = ["none", "grayscale", "sepia"];

export const MyImageScreen: React.FC = () => {
  const theme = useTheme();
  const navigation = useNavigation<any>();
  const [sourcePath, setSourcePath] = useState<string | null>(null);
  const [name, setName] = useState("image");
  const [editedPath, setEditedPath] = useState<string | null>(null);
  const [resultId, setResultId] = useState<string | null>(null);
  const [options, setOptions] = useState<ImageEditOptions>(DEFAULT_IMAGE_EDIT);
  const [busy, setBusy] = useState(false);
  const capabilities = getAiCapabilities();

  const pick = async () => {
    try {
      const result = await DocumentPicker.pickSingle({ type: [DocumentPicker.types.images], copyTo: "cachesDirectory" });
      setSourcePath(((result as any).fileCopyUri ?? result.uri) as string);
      setName(result.name ?? "image");
      setEditedPath(null);
      setResultId(null);
    } catch (error) {
      if (!DocumentPicker.isCancel(error)) Alert.alert("Pick failed", String(error));
    }
  };

  const applyEdits = async () => {
    if (!sourcePath) return;
    setBusy(true);
    try {
      const result = await editLocalImage({ sourcePath, title: name.replace(/\.[^.]+$/, ""), options });
      setEditedPath(result.path);
      setResultId(result.id);
      Alert.alert("Edited", "A new image was saved in MyFiles using the local bitmap editor.");
    } catch (error) {
      Alert.alert("Edit failed", error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    try {
      if (resultId) {
        navigation.navigate(Routes.OfficeDocument, { id: resultId });
        return;
      }
      if (!sourcePath) return;
      const id = await importExternalFile({ sourcePath, name });
      navigation.navigate(Routes.OfficeDocument, { id });
    } catch (error) {
      Alert.alert("Save failed", error instanceof Error ? error.message : String(error));
    }
  };

  const patchNumber = (key: "rotation" | "scale" | "brightness" | "contrast" | "quality", value: string) => {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) setOptions((current) => ({ ...current, [key]: parsed }));
  };

  const numberField = (key: "rotation" | "scale" | "brightness" | "contrast" | "quality", label: string) => (
    <View style={styles.field}>
      <Text variant="caption" color="textMuted">{label}</Text>
      <TextInput
        value={String(options[key])}
        onChangeText={(value) => patchNumber(key, value)}
        keyboardType="numeric"
        style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border }]}
      />
    </View>
  );

  return (
    <Screen edges={["top"]} style={styles.screen}>
      <Header
        title="MyImage"
        subtitle="Offline bitmap editing with explicit AI gates"
        showBack
        onBack={() => navigation.goBack()}
        right={<Badge label="On device" variant="accent" size="small" />}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <GlassCard intensity="regular" style={styles.card}>
          <Button label="Pick image" size="small" onPress={pick} />
          {sourcePath ? <Image source={{ uri: editedPath ?? sourcePath }} style={styles.preview} resizeMode="contain" /> : null}
          {sourcePath ? (
            <Text variant="caption" color="textMuted">{editedPath ? "Showing edited result" : "Showing original"}</Text>
          ) : null}
        </GlassCard>

        <GlassCard intensity="regular" style={styles.card}>
          <Text variant="bodyStrong">Basic edits</Text>
          <Text variant="caption" color="textMuted">
            Crop, rotate, resize, brightness, contrast and colour effects run locally through the native bitmap engine.
            No model download is required.
          </Text>
          <View style={styles.row}>
            {EFFECTS.map((effect) => (
              <Chip key={effect} label={effect} selected={options.effect === effect} onPress={() => setOptions((current) => ({ ...current, effect }))} />
            ))}
          </View>
          <View style={styles.row}>
            {numberField("rotation", "Rotation °")}
            {numberField("scale", "Scale")}
            {numberField("quality", "Quality")}
          </View>
          <View style={styles.row}>
            {numberField("brightness", "Brightness")}
            {numberField("contrast", "Contrast")}
          </View>
          <View style={styles.switchRow}>
            <Text variant="caption">Centre crop to square</Text>
            <Switch value={options.cropSquare} onValueChange={(value) => setOptions((current) => ({ ...current, cropSquare: value }))} />
          </View>
          <View style={styles.row}>
            <Button label="Apply local edits" size="small" onPress={applyEdits} loading={busy} disabled={!sourcePath} />
            <Button label="Save current image" size="small" variant="secondary" onPress={save} disabled={!sourcePath} />
          </View>
          {resultId ? <Button label="Open edited file" size="small" variant="ghost" onPress={save} /> : null}
        </GlassCard>

        <GlassCard intensity="regular" style={styles.card}>
          <Text variant="bodyStrong">AI image tools</Text>
          <Text variant="caption" color="textMuted">
            Background/object removal, enhancement, upscaling, restoration, blur reduction and cleanup are not enabled
            by default. They require an explicit model choice, a compatible verified model, a device benchmark and
            acceptance of the model licence before any download. No large model is fetched silently.
          </Text>
          <Text variant="caption" color={capabilities.llmAvailable ? "success" : "warning"}>
            Local LLM: {capabilities.llmAvailable ? "installed" : "not installed — task buttons will report an error"}
          </Text>
          <Text variant="caption" color="textMuted">
            Model licences are documented in MODEL_LICENSES.md. BRIA RMBG-2.0, NLLB-200 and unresolved
            Real-ESRGAN weights are not default downloads.
          </Text>
        </GlassCard>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  card: { padding: 16, gap: 10 },
  row: { flexDirection: "row", gap: 8, flexWrap: "wrap", alignItems: "center" },
  field: { gap: 4, width: 100 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  switchRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  preview: { width: "100%", height: 280, borderRadius: 12, backgroundColor: "#00000020" },
});
