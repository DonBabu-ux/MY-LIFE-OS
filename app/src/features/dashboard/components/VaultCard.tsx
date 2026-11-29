import React from "react";
import { StyleSheet, View } from "react-native";
import { myos } from "@design";
import type { DashboardData } from "../types";
import { Illustration } from "./Illustration";
import { PremiumCard } from "./PremiumCard";
import { BodyText, CardFooter, Pill, SectionHeader } from "./SectionParts";

export type VaultCardProps = {
  data: DashboardData["vault"];
  onPress: () => void;
};

export const VaultCard: React.FC<VaultCardProps> = ({ data, onPress }) => (
  <PremiumCard onPress={onPress}>
    <SectionHeader
      icon="lock-closed-outline"
      title="Private Vault"
      right={<Pill label="Encrypted" tone="green" />}
    />

    <View style={styles.contentRow}>
      <View style={styles.items}>
        <View style={styles.itemRow}>
          <View style={styles.itemIcon}>
            <BodyText color={myos.accentSecondary} strong>
              N
            </BodyText>
          </View>
          <View style={styles.itemText}>
            <BodyText strong numberOfLines={1}>
              {data.recentNote.title}
            </BodyText>
            <BodyText color={myos.textMuted}>
              {`Note · ${data.recentNote.updatedAt}`}
            </BodyText>
          </View>
        </View>

        <View style={styles.itemRow}>
          <View style={[styles.itemIcon, styles.receiptIcon]}>
            <BodyText color={myos.success} strong>
              R
            </BodyText>
          </View>
          <View style={styles.itemText}>
            <BodyText strong numberOfLines={1}>
              {`${data.recentReceipt.merchant} — KES ${(data.recentReceipt.amountMinor / 100).toLocaleString()}`}
            </BodyText>
            <BodyText color={myos.textMuted}>
              {`Scanned receipt · ${data.recentReceipt.date}`}
            </BodyText>
          </View>
        </View>
      </View>

      <View style={styles.artColumn}>
        <Illustration name="safe" size={104} style={styles.art} />
      </View>
    </View>

    <CardFooter
      left="Local vault · no cloud telemetry"
      leftIcon="shield-checkmark-outline"
      leftIconColor={myos.success}
      action="Open Vault"
      onPress={onPress}
    />
  </PremiumCard>
);

const styles = StyleSheet.create({
  contentRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  items: { flex: 1, gap: 14 },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  itemIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: myos.accentWash,
    borderWidth: 1,
    borderColor: myos.accentBorder,
  },
  receiptIcon: {
    backgroundColor: "rgba(0,217,154,0.10)",
    borderColor: "rgba(0,217,154,0.20)",
  },
  itemText: { flex: 1, gap: 2 },
  artColumn: {
    width: 104,
    height: 104,
    alignItems: "flex-end",
    justifyContent: "center",
  },
  art: { zIndex: 1 },
});
