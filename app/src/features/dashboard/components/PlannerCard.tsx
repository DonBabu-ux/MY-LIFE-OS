import React from "react";
import { StyleSheet, View } from "react-native";
import { myos } from "@design";
import { ProgressRing } from "../../../components";
import type { DashboardData } from "../types";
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
    <PremiumCard onPress={onPress} style={styles.card}>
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
          <Illustration name="planner" size={76} />
        </View>

        <View style={styles.taskInfo}>
          <BodyText color={myos.textMuted}>Next Scheduled Task</BodyText>
          {data.nextTask ? (
            <View style={styles.taskBlock}>
              <BodyText strong numberOfLines={2}>
                {data.nextTask.title}
              </BodyText>
              <BodyText color={myos.textMuted} style={styles.taskTime}>
                {data.nextTask.time}
              </BodyText>
            </View>
          ) : (
            <BodyText color={myos.textSecondary} style={styles.allClear}>
              All clear for today ✨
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
  card: { marginBottom: 14 },
  contentRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  artColumn: { width: 72, alignItems: "flex-start" },
  taskInfo: { flex: 1 },
  taskBlock: { marginTop: 6, gap: 3 },
  taskTime: { marginTop: 1 },
  allClear: { marginTop: 6 },
  ringWrapper: { width: 62, alignItems: "flex-end" },
});
