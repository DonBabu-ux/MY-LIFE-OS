import React from "react";
import { StyleSheet, View } from "react-native";
import { myos } from "@design";
import { ProgressRing } from "../../../components";
import type { DashboardData } from "../types";
import { AmbientGlow } from "./AmbientGlow";
import { Illustration } from "./Illustration";
import { PremiumCard } from "./PremiumCard";
import { BodyText, CardFooter, Pill, SectionHeader } from "./SectionParts";

export type PlannerCardProps = {
  data: DashboardData["planner"];
  onPress: () => void;
};

export const PlannerCard: React.FC<PlannerCardProps> = ({ data, onPress }) => {
  const ratio = data.totalToday > 0 ? data.completedToday / data.totalToday : 0;

  return (
    <PremiumCard onPress={onPress}>
      <SectionHeader
        icon="calendar-outline"
        title="Planner"
        right={
          <Pill
            label={data.overdueCount > 0 ? `${data.overdueCount} Overdue` : "On Track"}
            tone={data.overdueCount > 0 ? "pink" : "green"}
          />
        }
      />

      <View style={styles.contentRow}>
        <View style={styles.artColumn}>
          <AmbientGlow
            id="plannerGlow"
            color={myos.purple}
            opacity={0.24}
            size={104}
            style={styles.glow}
          />
          <Illustration name="planner" size={76} style={styles.art} />
        </View>

        <View style={styles.taskInfo}>
          <BodyText color={myos.textMuted}>Next Scheduled Task</BodyText>
          {data.nextTask ? (
            <View style={styles.taskBlock}>
              <BodyText strong numberOfLines={2}>
                {data.nextTask.title}
              </BodyText>
              <BodyText color={myos.textSecondary} style={styles.taskTime}>
                {data.nextTask.time}
              </BodyText>
            </View>
          ) : (
            <BodyText color={myos.textSecondary} style={styles.allClear}>
              All clear for today
            </BodyText>
          )}
        </View>

        <View style={styles.ringWrapper}>
          <ProgressRing
            progress={ratio}
            size={62}
            strokeWidth={6}
            gradientColors={[myos.pink, myos.purple]}
            backgroundColor={myos.surfaceAlt}
            showPercentText
          />
        </View>
      </View>

      <CardFooter
        left={`${data.completedToday} of ${data.totalToday} tasks completed`}
        action="Open Agenda"
        onPress={onPress}
      />
    </PremiumCard>
  );
};

const styles = StyleSheet.create({
  contentRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  artColumn: {
    width: 78,
    height: 82,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  glow: {
    position: "absolute",
    alignSelf: "center",
    top: -10,
  },
  art: { zIndex: 1 },
  taskInfo: { flex: 1 },
  taskBlock: { marginTop: 6, gap: 3 },
  taskTime: { marginTop: 1 },
  allClear: { marginTop: 6 },
  ringWrapper: { width: 62, alignItems: "flex-end" },
});
