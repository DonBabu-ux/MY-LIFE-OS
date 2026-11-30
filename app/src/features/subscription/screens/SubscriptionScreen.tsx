import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { myos } from "@design";
import { Screen, Header, Text } from "../../../components";
import { subscriptionService } from "../services/subscriptionService";
import { subscriptionRepository } from "../../../db/repositories/subscriptionRepository";

export const SubscriptionScreen: React.FC = () => {
  const subscription = subscriptionService.getCurrentSubscription();
  const packages = subscriptionService.listPackages();

  return (
    <Screen style={[styles.screen, { backgroundColor: myos.bg }]} edges={["top", "bottom"]}>
      <Header title="Subscription" subtitle="Membership and entitlements" />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <Text variant="bodyStrong" style={styles.title}>
            Current plan
          </Text>
          {subscription ? (
            <>
              <Text variant="body" style={styles.body}>
                {subscription.package_id} · {subscription.status}
              </Text>
              <Text variant="caption" color="textMuted">
                Expires: {subscription.expires_at}
              </Text>
            </>
          ) : (
            <Text variant="body" color="textMuted">
              No subscription. Free tier active.
            </Text>
          )}
        </View>

        <View style={styles.card}>
          <Text variant="bodyStrong" style={styles.title}>
            Available packages ({packages.length})
          </Text>
          {packages.length === 0 ? (
            <Text variant="body" color="textMuted">
              No packages available. Packages are managed locally or synced from the server.
            </Text>
          ) : (
            packages.map((pkg) => (
              <View key={pkg.id} style={styles.packageRow}>
                <Text variant="bodyStrong" style={styles.packageName}>
                  {pkg.name}
                </Text>
                <Text variant="caption" color="textMuted">
                  {pkg.tier} · {pkg.currency} {(pkg.price_minor / 100).toLocaleString()} / {pkg.billing_period}
                </Text>
              </View>
            ))
          )}
        </View>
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
    gap: 8,
    backgroundColor: myos.surface,
    borderWidth: 1,
    borderColor: myos.border,
  },
  title: { color: myos.text },
  body: { color: myos.text },
  packageRow: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: myos.divider },
  packageName: { color: myos.text },
});