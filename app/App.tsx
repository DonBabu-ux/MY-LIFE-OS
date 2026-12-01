import "react-native-gesture-handler";
import React, { useEffect } from "react";
import { ActivityIndicator, Alert, StatusBar, TouchableOpacity, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import {
  NavigationContainer,
  createNavigationContainerRef,
} from "@react-navigation/native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { ThemeProvider, useTheme } from "@design";
import { ToastProvider } from "@components/feedback";
import { ErrorBoundary } from "./src/components/feedback/ErrorBoundary";
import { Text } from "@components/primitives";
import { RootNavigator } from "@navigation/RootNavigator";
import { Routes } from "./src/navigation/routes";
import { linking } from "@navigation/linking";
import { bootstrap, retryDatabase } from "./src/bootstrap/index";
import { useDatabaseState } from "./src/state/databaseState";
import { useSettingsStore } from "./src/state/settingsStore";
import { useAutoLock } from "./src/hooks/useAutoLock";

const navigationRef = createNavigationContainerRef<any>();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 0,
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});

const resetToHome = (): void => {
  if (navigationRef.isReady()) {
    navigationRef.resetRoot({
      index: 0,
      routes: [{ name: Routes.Main }],
    });
  }
};

const ThemedShell: React.FC = () => {
  const theme = useTheme();
  return (
    <>
      <StatusBar
        barStyle={theme.scheme === "dark" ? "light-content" : "dark-content"}
        backgroundColor={theme.colors.bg}
      />
      <NavigationContainer ref={navigationRef} linking={linking}>
        {/* A render error in one screen must never terminate the app. */}
        <ErrorBoundary scope="app" onGoHome={resetToHome}>
          <RootNavigator />
        </ErrorBoundary>
      </NavigationContainer>
    </>
  );
};

const STATUS_LABELS: Record<string, string> = {
  INITIALIZING: "Preparing local data",
  MIGRATING: "Upgrading local data",
  RECOVERING: "Recovering local data",
  DEGRADED: "Local data limited",
  FAILED: "Local data unavailable",
};

const DatabaseStatusBanner: React.FC = () => {
  const theme = useTheme();
  const status = useDatabaseState((s) => s.status);
  const detail = useDatabaseState((s) => s.detail);
  const diagnostics = useDatabaseState((s) => s.diagnostics);

  if (status === "CONNECTED") return null;

  const busy =
    status === "INITIALIZING" ||
    status === "MIGRATING" ||
    status === "RECOVERING";
  const actionable = status === "FAILED" || status === "DEGRADED";

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingHorizontal: 14,
        paddingVertical: 8,
        backgroundColor: theme.colors.surface,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
      }}
    >
      {busy ? <ActivityIndicator size="small" color={theme.colors.accent} /> : null}
      <View style={{ flex: 1, gap: 1 }}>
        <Text variant="captionStrong" color="text">
          {STATUS_LABELS[status] ?? status}
        </Text>
        <Text variant="caption" color="textMuted" numberOfLines={2}>
          {detail}
        </Text>
      </View>
      {actionable ? (
        <>
          <TouchableOpacity
            accessibilityLabel="Retry database connection"
            onPress={() => void retryDatabase()}
            style={{ paddingHorizontal: 8, paddingVertical: 4 }}
          >
            <Text variant="captionStrong" color="accent">
              Retry
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityLabel="View database diagnostics"
            onPress={() =>
              Alert.alert(
                "Local data diagnostics",
                `${diagnostics.length > 0 ? diagnostics.join("\n\n") : "No diagnostic detail is available."}\n\nRecovery: keep the app installed, free device storage if it is low, then tap Retry. Do not uninstall or clear app data — your local records are preserved.`,
              )
            }
            style={{ paddingHorizontal: 8, paddingVertical: 4 }}
          >
            <Text variant="captionStrong" color="accent">
              Details
            </Text>
          </TouchableOpacity>
        </>
      ) : null}
    </View>
  );
};

const App: React.FC = () => {
  const themeMode = useSettingsStore((s) => s.themeMode);
  const reducedMotion = useSettingsStore((s) => s.reducedMotion);

  useAutoLock(navigationRef);

  useEffect(() => {
    // Deliberately fire-and-forget: React renders before any service finishes.
    bootstrap();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider override={themeMode} reducedMotion={reducedMotion}>
            <ToastProvider>
              <View style={{ flex: 1 }}>
                <DatabaseStatusBanner />
                <View style={{ flex: 1 }}>
                  <ErrorBoundary scope="app shell">
                    <ThemedShell />
                  </ErrorBoundary>
                </View>
              </View>
            </ToastProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
};

export default App;
