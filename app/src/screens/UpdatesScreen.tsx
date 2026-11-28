import React, { useCallback, useEffect, useState } from "react";
import {
  Linking,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import DeviceInfo from "react-native-device-info";
import { useTheme } from "@design";
import { Text, Card, Button, Badge, Divider, Icon, GlassCard } from "@components/primitives";
import { Header, Screen } from "@components/layout";
import {
  UNAVAILABLE_OTA_STATE,
  formatOtaSize,
  otaService,
  type OtaState,
} from "@services/ota";

const RELEASE_URL =
  "https://github.com/DonBabu-ux/MY-LIFE-OS/releases/tag/v0.1.0-release";

type BusyAction = "check" | "download" | "apply" | "discard" | null;

export const UpdatesScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const version = DeviceInfo.getVersion();
  const buildNumber = DeviceInfo.getBuildNumber();
  const [otaState, setOtaState] = useState<OtaState>(UNAVAILABLE_OTA_STATE);
  const [busy, setBusy] = useState<BusyAction>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void otaService.getState().then((state) => {
      if (active) setOtaState(state);
    });
    return () => {
      active = false;
    };
  }, []);

  const runAction = useCallback(
    async (
      action: Exclude<BusyAction, null>,
      operation: () => Promise<OtaState | void>,
      successMessage: string,
    ): Promise<void> => {
      setBusy(action);
      setError(null);
      setMessage(null);
      try {
        const result = await operation();
        if (result) setOtaState(result);
        setMessage(successMessage);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "The update request failed.");
      } finally {
        setBusy(null);
      }
    },
    [],
  );

  const openRelease = async (): Promise<void> => {
    try {
      await Linking.openURL(RELEASE_URL);
    } catch {
      // Browser/link handlers may be unavailable on a locked-down device.
    }
  };

  const checkForUpdate = (): Promise<void> =>
    runAction(
      "check",
      () => otaService.checkForUpdate(),
      "Update check finished. MyLifeOS keeps working offline.",
    );

  const downloadUpdate = (): Promise<void> =>
    runAction(
      "download",
      () => otaService.downloadUpdate(),
      "Update downloaded and verified. Apply it when you are ready.",
    );

  const applyUpdate = async (): Promise<void> => {
    setBusy("apply");
    setError(null);
    setMessage("Applying update and restarting MyLifeOS…");
    try {
      await otaService.applyUpdate();
      otaService.restart();
    } catch (caught) {
      setBusy(null);
      setError(caught instanceof Error ? caught.message : "The update could not be applied.");
      setMessage(null);
    }
  };

  const discardStaged = (): Promise<void> =>
    runAction(
      "discard",
      () => otaService.discardStagedUpdate(),
      "Staged update removed. Your installed build is unchanged.",
    );

  const statusLabel = !otaState.available
    ? "Unavailable"
    : otaState.stagedVersion
      ? "Update staged"
      : otaState.updateVersion
        ? "Update found"
        : "Up to date";

  const statusTone = !otaState.available
    ? "warning"
    : otaState.stagedVersion || otaState.updateVersion
      ? "accent"
      : "success";

  return (
    <Screen edges={["top", "bottom"]} style={styles.screen}>
      <Header
        title="App Updates"
        subtitle="Release information and verified OTA delivery"
        showBack
        onBack={() => navigation.goBack()}
        right={<Badge label="Offline-first" variant="neutral" size="small" />}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <GlassCard intensity="subtle" style={styles.hero}>
          <View
            style={[
              styles.iconWrap,
              { backgroundColor: `${theme.colors.accent}1F` },
            ]}
          >
            <Icon name="cloud-download-outline" size={26} color={theme.colors.accent} />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text variant="h3" color="text">
              Installed build
            </Text>
            <Text variant="caption" color="textMuted">
              Version {version} · Build {buildNumber}
            </Text>
          </View>
          <Badge label="Installed" variant="success" />
        </GlassCard>

        <Card style={styles.card}>
          <View style={styles.cardHeader}>
            <Text variant="bodyStrong" color="text" style={styles.cardTitle}>
              Over-the-air updates
            </Text>
            <Badge label={statusLabel} variant={statusTone} />
          </View>
          <Text variant="caption" color="textMuted" style={styles.paragraph}>
            Checks are manual. MyLifeOS downloads the JavaScript bundle only from the
            project GitHub release, verifies its SHA-256 checksum, and never uploads
            your local data.
          </Text>
          <Text variant="caption" color="textMuted" style={styles.paragraph}>
            Native changes — including the local notification engine and encryption key
            storage — still require installing a newer APK.
          </Text>

          <Divider style={styles.divider} />

          <View style={styles.infoRow}>
            <Text variant="body" color="textMuted">Runtime</Text>
            <Text variant="bodyStrong" color="text">
              {otaState.runtimeVersion ?? "Not available"}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text variant="body" color="textMuted">Applied OTA</Text>
            <Text variant="bodyStrong" color="text">
              {otaState.appliedVersion ? otaState.appliedVersion.slice(0, 12) : "APK bundle"}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text variant="body" color="textMuted">Staged OTA</Text>
            <Text variant="bodyStrong" color="text">
              {otaState.stagedVersion ? otaState.stagedVersion.slice(0, 12) : "None"}
            </Text>
          </View>
          {otaState.updateVersion ? (
            <View style={styles.infoRow}>
              <Text variant="body" color="textMuted">Available</Text>
              <Text variant="bodyStrong" color="accent">
                {otaState.updateVersion.slice(0, 12)} · {formatOtaSize(otaState.updateSize)}
              </Text>
            </View>
          ) : null}

          {message ? (
            <Text variant="caption" color="success" style={styles.feedback}>
              {message}
            </Text>
          ) : null}
          {error ? (
            <Text variant="caption" color="danger" style={styles.feedback}>
              {error}
            </Text>
          ) : null}

          <View style={styles.actions}>
            <Button
              title="Check for update"
              variant="primary"
              onPress={() => void checkForUpdate()}
              loading={busy === "check"}
              disabled={!otaState.available || busy !== null}
              style={styles.button}
            />
            {otaState.updateVersion && !otaState.stagedVersion ? (
              <Button
                title="Download update"
                variant="secondary"
                onPress={() => void downloadUpdate()}
                loading={busy === "download"}
                disabled={busy !== null}
                style={styles.button}
              />
            ) : null}
            {otaState.stagedVersion ? (
              <>
                <Button
                  title="Apply and restart"
                  variant="primary"
                  onPress={() => void applyUpdate()}
                  loading={busy === "apply"}
                  disabled={busy !== null}
                  style={styles.button}
                />
                <Button
                  title="Discard staged update"
                  variant="ghost"
                  onPress={() => void discardStaged()}
                  loading={busy === "discard"}
                  disabled={busy !== null}
                  style={styles.button}
                />
              </>
            ) : null}
          </View>
        </Card>

        <Card style={styles.card}>
          <Text variant="bodyStrong" color="text" style={styles.cardTitle}>
            Delivery details
          </Text>
          <Text variant="caption" color="textMuted" style={styles.paragraph}>
            GitHub Actions publishes a compatible bundle and checksum with each release.
            The app stages a verified download in private storage and only applies it
            after you confirm. If a bundle fails verification or startup, the APK bundle
            remains available.
          </Text>

          <Divider style={styles.divider} />

          <View style={styles.infoRow}>
            <Text variant="body" color="textMuted">Release tag</Text>
            <Text variant="bodyStrong" color="accent">v0.1.0-release</Text>
          </View>
          <View style={styles.infoRow}>
            <Text variant="body" color="textMuted">Package</Text>
            <Text variant="bodyStrong" color="text">com.mylifeos</Text>
          </View>
          <View style={styles.infoRow}>
            <Text variant="body" color="textMuted">Pipeline</Text>
            <Text variant="bodyStrong" color="success">GitHub Actions</Text>
          </View>
        </Card>

        <Card style={styles.card}>
          <Text variant="bodyStrong" color="text" style={styles.cardTitle}>
            Base APK
          </Text>
          <Text variant="caption" color="textMuted" style={styles.paragraph}>
            Download the APK from the GitHub release if you need to reinstall or
            move to a device that has never run MyLifeOS. This APK keeps the existing
            MyLifeOS signing identity so installed copies upgrade in place.
          </Text>
          <Button
            title="Open release page"
            variant="primary"
            onPress={openRelease}
            style={styles.button}
          />
        </Card>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  screen: { paddingHorizontal: 16 },
  content: { gap: 16, paddingBottom: 28 },
  hero: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  card: { padding: 16, gap: 4 },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  cardTitle: { marginBottom: 8 },
  paragraph: { lineHeight: 19, marginBottom: 8 },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 6,
  },
  divider: { marginVertical: 12 },
  feedback: { marginTop: 10, lineHeight: 18 },
  actions: { gap: 8, marginTop: 12 },
  button: { marginTop: 4 },
});

export default UpdatesScreen;
