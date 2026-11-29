import React from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { myos } from "@design";
import { Icon } from "../../../components";
import type { DashboardData } from "../types";
import { PremiumCard } from "./PremiumCard";
import { BodyText } from "./SectionParts";

export type DailyOverviewProps = {
  data: DashboardData;
  onTasks: () => void;
  onSchedule: () => void;
  onUsage: () => void;
  onActivity: () => void;
};

type TileProps = {
  icon: string;
  label: string;
  value: string;
  detail: string;
  onPress: () => void;
};

const Tile: React.FC<TileProps> = ({ icon, label, value, detail, onPress }) => (
  <TouchableOpacity activeOpacity={0.8} onPress={onPress} style={styles.tile}>
    <View style={styles.iconBox}>
      <Icon name={icon} size={17} color={myos.accent} />
    </View>
    <View style={styles.tileCopy}>
      <BodyText color={myos.textMuted}>{label}</BodyText>
      <BodyText strong numberOfLines={1} style={styles.tileValue}>
        {value}
      </BodyText>
      <BodyText color={myos.textMuted} numberOfLines={1} style={styles.tileDetail}>
        {detail}
      </BodyText>
    </View>
    <Icon name="chevron-forward" size={14} color={myos.textMuted} />
  </TouchableOpacity>
);

export const DailyOverview: React.FC<DailyOverviewProps> = ({
  data,
  onTasks,
  onSchedule,
  onUsage,
  onActivity,
}) => (
  <PremiumCard>
    <BodyText strong style={styles.heading}>
      Daily overview
    </BodyText>

    <Tile
      icon="checkbox-outline"
      label="Upcoming tasks"
      value={data.planner.nextTask?.title ?? "No tasks scheduled"}
      detail={`${data.planner.completedToday} of ${data.planner.totalToday} done today`}
      onPress={onTasks}
    />
    <Tile
      icon="calendar-outline"
      label="Today's schedule"
      value={data.planner.nextTask ? `Next · ${data.planner.nextTask.time}` : "Schedule clear"}
      detail={data.planner.overdueCount > 0 ? `${data.planner.overdueCount} overdue` : "Nothing overdue"}
      onPress={onSchedule}
    />
    <Tile
      icon="hourglass-outline"
      label="Phone usage"
      value={`${Math.floor(data.phoneUsage.screenTimeMinutes / 60)}h ${data.phoneUsage.screenTimeMinutes % 60}m`}
      detail={
        data.phoneUsage.source === "unavailable"
          ? "Usage access unavailable"
          : data.phoneUsage.topApp
            ? `Most used: ${data.phoneUsage.topApp.name}`
            : "No app usage recorded"
      }
      onPress={onUsage}
    />
    <Tile
      icon="fitness-outline"
      label="Activity"
      value={`${data.activity.steps.toLocaleString()} steps`}
      detail={
        data.activity.source === "unavailable"
          ? "Activity data unavailable"
          : `${data.activity.distanceKm} km · ${data.activity.activeMinutes} min active`
      }
      onPress={onActivity}
    />
  </PremiumCard>
);

const styles = StyleSheet.create({
  heading: { fontSize: 16, marginBottom: 6 },
  tile: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 11,
    borderTopWidth: 1,
    borderTopColor: myos.divider,
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: myos.accentWash,
  },
  tileCopy: { flex: 1, gap: 1 },
  tileValue: { fontSize: 14 },
  tileDetail: { fontSize: 11 },
});
