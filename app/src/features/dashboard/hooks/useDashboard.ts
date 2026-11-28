import { useCallback, useEffect, useState } from "react";
import { useDatabaseState } from "../../../state/databaseState";
import { loadDashboard } from "../services/dashboardService";
import type { DashboardData } from "../types";

export const useDashboard = () => {
  const status = useDatabaseState((s) => s.status);
  const attempt = useDatabaseState((s) => s.attempt);
  const [data, setData] = useState<DashboardData | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (status !== "CONNECTED") {
      setData(null);
      return;
    }
    try {
      setData(loadDashboard());
    } catch {
      setData(null);
    }
  }, [status, attempt]);

  const refresh = useCallback(() => {
    if (status !== "CONNECTED") return;
    setRefreshing(true);
    try {
      setData(loadDashboard());
    } finally {
      setRefreshing(false);
    }
  }, [status]);

  return { data, refreshing, refresh };
};
