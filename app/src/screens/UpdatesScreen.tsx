import React from "react";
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

const RELEASE_URL =
  "https://github.com/DonBabu-ux/MY-LIFE-OS/releases/tag/v0.1.0-release";

export const UpdatesScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const version = DeviceInfo.getVersion();
  const buildNumber = DeviceInfo.getBuildNumber();

  const openRelease = async (): Promise<void> => {
    try {
      await Linking.openURL(RELEASE_URL);
    } catch {
      // Browser/link handlers may be unavailable on a locked-down device.
    }
  };

  return (
    <Screen edges={["top", "bottom"]} style={styles.screen}>
      <Header
        title="App Updates"
        subtitle="Release information and OTA delivery"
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
          <Text variant="bodyStrong" color="text" style={styles.cardTitle}>
            How updates are delivered
          </Text>
          <Text variant="caption" color="textMuted" style={styles.paragraph}>
            GitHub Actions builds a signed APK and publishes a React Native
            bundle when changes land on the main branch. JavaScript-only changes
            can be delivered as an OTA update after the base APK is installed.
          </Text>
          <Text variant="caption" color="textMuted" style={styles.paragraph}>
            Native changes — including the local notification engine and
            encryption key storage — require installing a newer APK. This screen
            never downloads code in the background.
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
            move to a device that has never run MyLifeOS.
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
  cardTitle: { marginBottom: 8 },
  paragraph: { lineHeight: 19, marginBottom: 8 },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 6,
  },
  divider: { marginVertical: 12 },
  button: { marginTop: 12 },
});

export default UpdatesScreen;
