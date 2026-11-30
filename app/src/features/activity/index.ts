export { ActivityDashboardScreen } from "./screens/ActivityDashboardScreen";
export type { ActivitySummary, ActivityToday, ActivityDay, WorkoutItem } from "./services/activityService";
export { hydrateActivityData, applyStepsTargetToDays, persistStepsTarget, persistLocationEnabled, persistWorkouts } from "./services/activityService";
export { activityCollector } from "./services/activityCollector";