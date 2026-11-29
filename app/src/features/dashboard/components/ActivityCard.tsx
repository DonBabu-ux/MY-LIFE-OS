import React from "react";
import { StyleSheet, View } from "react-native";
import { myos } from "@design";
import { ProgressRing } from "../../../components";
import type { DashboardData } from "../types";
import { AmbientGlow } from "./AmbientGlow";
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
        <View style={styles.metrics}>
          <BodyText color={myos.textMuted}>Steps today</BodyText>
          <Value>{data.steps.toLocaleString()}</Value>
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
          size={62}
          strokeWidth={6}
          gradientColors={[myos.pink, myos.purple]}
          backgroundColor={myos.surfaceAlt}
          showPercentText
          style={styles.ring}
        />
      </View>

      <View style={styles.artRow}>
        <AmbientGlow
          id="shoeGlow"
          color={myos.pinkLight}
          opacity={0.16}
          size={172}
          style={styles.glow}
        />
        <Illustration name="shoe" size={112} style={styles.art} />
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
    justifyContent: "space-between",
    gap: 12,
  },
  metrics: { flex: 1, gap: 2 },
  subStats: {
    flexDirection: "row",
    gap: 24,
    marginTop: 8,
  },
  ring: { alignSelf: "center" },
  artRow: {
    position: "relative",
    height: 100,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  glow: { position: "absolute", alignSelf: "center" },
  art: { zIndex: 1 },
});
