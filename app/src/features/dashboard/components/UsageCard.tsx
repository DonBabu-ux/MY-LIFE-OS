import React from "react";
import { StyleSheet, View } from "react-native";
import { myos } from "@design";
import type { DashboardData } from "../types";
import { AmbientGlow } from "./AmbientGlow";
import { Illustration } from "./Illustration";
import { PremiumCard } from "./PremiumCard";
import { BodyText, CardFooter, Pill, SectionHeader, Value } from "./SectionParts";

export type UsageCardProps = {
  data: DashboardData["phoneUsage"];
  onPress: () => void;
};

export const UsageCard: React.FC<UsageCardProps> = ({ data, onPress }) => {
  const hours = Math.floor(data.screenTimeMinutes / 60);
  const mins = data.screenTimeMinutes % 60;
  const targetHours = Math.floor(data.screenTimeTargetMinutes / 60);

  return (
    <PremiumCard onPress={onPress}>
      <SectionHeader
        icon="phone-outline"
        title="Phone Usage"
        right={<Pill label={`Goal: ${targetHours}h limit`} tone="neutral" />}
      />

      <View style={styles.contentRow}>
        <View style={styles.info}>
          <BodyText color={myos.textMuted}>Screen time today</BodyText>
          <Value style={styles.timeValue}>{`${hours}h ${mins}m`}</Value>
          <BodyText color={myos.textSecondary} style={styles.status}>
            {data.source === "unavailable"
              ? "Usage access not enabled."
              : data.topApp
                ? `${data.topApp.name} · ${Math.floor(data.topApp.durationMinutes / 60)}h ${data.topApp.durationMinutes % 60}m`
                : "No app usage recorded."}
          </BodyText>
        </View>
        <View style={styles.artColumn}>
          <AmbientGlow
            id="phoneGlow"
            color={myos.pink}
            opacity={0.22}
            size={132}
            style={styles.glow}
          />
          <Illustration name="phone" size={104} style={styles.art} />
        </View>
      </View>

      <CardFooter
        left="Privacy: On-device tracking only"
        leftIcon="shield-checkmark-outline"
        leftIconColor={myos.success}
        action="Focus Rules"
        onPress={onPress}
      />
    </PremiumCard>
  );
};

const styles = StyleSheet.create({
  contentRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  info: { flex: 1 },
  timeValue: { marginTop: 6 },
  status: { marginTop: 8 },
  artColumn: {
    width: 108,
    height: 112,
    position: "relative",
    alignItems: "flex-end",
    justifyContent: "center",
  },
  glow: {
    position: "absolute",
    right: -12,
    alignSelf: "center",
  },
  art: { zIndex: 1 },
});
