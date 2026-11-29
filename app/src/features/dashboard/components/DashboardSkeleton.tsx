import React from "react";
import { ActivityIndicator, StyleSheet, Text as RNText, View } from "react-native";
import { myos } from "@design";
import type { DatabaseStatus } from "../../../state/databaseState";
import { PremiumCard } from "./PremiumCard";

const STATUS_COPY: Partial<Record<DatabaseStatus, string>> = {
  INITIALIZING: "Loading local data…",
  MIGRATING: "Upgrading local data…",
  RECOVERING: "Recovering local data…",
  DEGRADED: "Some local records are unavailable.",
  FAILED: "Local records are unavailable. Your data has not been changed.",
};

export const DashboardSkeleton: React.FC<{ status: DatabaseStatus }> = ({
  status,
}) => {
  const busy =
    status === "INITIALIZING" ||
    status === "MIGRATING" ||
    status === "RECOVERING";

  return (
    <PremiumCard>
      <View style={styles.row}>
        {busy ? <ActivityIndicator size="small" color={myos.accent} /> : null}
        <RNText style={styles.message}>
          {STATUS_COPY[status] ?? "Waiting for local data…"}
        </RNText>
      </View>
      {[0, 1, 2].map((row) => (
        <View
          key={row}
          style={[styles.bar, { width: row === 2 ? "62%" : "100%" }]}
        />
      ))}
    </PremiumCard>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 },
  message: {
    color: myos.text,
    fontSize: myos.font.support,
    fontWeight: "600",
  },
  bar: {
    height: 12,
    borderRadius: 6,
    backgroundColor: myos.whiteWash,
    marginBottom: 8,
  },
});
