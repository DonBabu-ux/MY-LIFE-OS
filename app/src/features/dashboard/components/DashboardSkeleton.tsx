import React from "react";
import { ActivityIndicator, View } from "react-native";
import { useTheme } from "@design";
import { Card, Text } from "../../../components";
import type { DatabaseStatus } from "../../../state/databaseState";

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
  const theme = useTheme();
  const busy =
    status === "INITIALIZING" ||
    status === "MIGRATING" ||
    status === "RECOVERING";

  return (
    <Card padding="md" style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        {busy ? (
          <ActivityIndicator size="small" color={theme.colors.accent} />
        ) : null}
        <Text variant="bodyStrong" color="text">
          {STATUS_COPY[status] ?? "Waiting for local data…"}
        </Text>
      </View>
      {[0, 1, 2].map((row) => (
        <View
          key={row}
          style={{
            height: 12,
            borderRadius: 6,
            backgroundColor: `${theme.colors.textMuted}1A`,
            width: row === 2 ? "62%" : "100%",
          }}
        />
      ))}
    </Card>
  );
};
