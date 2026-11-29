import React from "react";
import { StyleSheet, View } from "react-native";
import { myos } from "@design";
import { ProgressRing } from "../../../components";
import type { DashboardData } from "../types";
import { Illustration } from "./Illustration";
import { PremiumCard } from "./PremiumCard";
import { BodyText, CardFooter, Pill, SectionHeader, Value } from "./SectionParts";

export type ActivityCardProps = {
  data: DashboardData["activity"];
  onPress: () => void;
};

export const ActivityCard: React.FC<ActivityCardProps> = ({ data, onPress }) => {
  const ratio = data.stepsTarget > 0 ? Math.min(1, data.steps / data.stepsTarget) : 0;

  return (
    <PremiumCard onPress={onPress}>
      <SectionHeader
        icon="fitness-outline"
        title="Activity"
        right={<Pill label={`Target: ${data.stepsTarget.toLocaleString()} steps`} tone="neutral" />}
      />

      <View style={styles.contentRow}>
        <View style={styles.artColumn}>
          <Illustration name="shoe" size={104} style={styles.art} />
        </View>

        <View style={styles.metrics}>
          <BodyText color={myos.textMuted}>Steps today</BodyText>
          <Value size={myos.font.cardValue + 4}>{data.steps.toLocaleString()}</Value>
          <View style={styles.subStats}>
            <View>
              <BodyText color={myos.textMuted}>Distance</BodyText>
              <BodyText strong>{`${data.distanceKm} km`}</BodyText>
            </View>
            <View>
              <BodyText color={myos.textMuted}>Active Time</BodyText>
              <BodyText strong>{`${data.activeMinutes} min`}</BodyText>
            </View>
          </View>
        </View>

        <ProgressRing
          progress={ratio}
          size={58}
          strokeWidth={6}
          gradientColors={[myos.accent, myos.accentSecondary]}
          backgroundColor={myos.surfaceAlt}
          showPercentText
          style={styles.ring}
        />
      </View>

      <CardFooter
        left={`${Math.max(0, data.stepsTarget - data.steps).toLocaleString()} steps remaining`}
        action="View History"
        onPress={onPress}
      />
    </PremiumCard>
  );
};

const styles = StyleSheet.create({
  contentRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  artColumn: {
    width: 104,
    height: 104,
    alignItems: "flex-start",
    justifyContent: "center",
  },
  metrics: { flex: 1, gap: 2 },
  subStats: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
  },
  ring: { alignSelf: "center" },
  art: { zIndex: 1 },
});
