import { useCallback, useState } from 'react';
import { loadDashboard } from '../services/dashboardService';
import type { DashboardData } from '../types';

export const useDashboard = () => {
  const [data, setData] = useState<DashboardData>(() => loadDashboard());
  const [refreshing, setRefreshing] = useState(false);

  const refresh = useCallback(() => {
    setRefreshing(true);
    try {
      setData(loadDashboard());
    } finally {
      setRefreshing(false);
    }
  }, []);

  return { data, refreshing, refresh };
};
