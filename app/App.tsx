import "react-native-gesture-handler";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, StatusBar, Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { NavigationContainer } from "@react-navigation/native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { ThemeProvider, useTheme } from "@design";
import { ToastProvider } from "@components/feedback";
import { RootNavigator } from "@navigation/RootNavigator";
import { linking } from "@navigation/linking";
import { bootstrap } from "./src/bootstrap/index";
import { useSettingsStore } from "./src/state/settingsStore";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 0,
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});

const ThemedShell: React.FC = () => {
  const theme = useTheme();
  return (
    <>
      <StatusBar
        barStyle={theme.scheme === "dark" ? "light-content" : "dark-content"}
        backgroundColor={theme.colors.bg}
      />
      <NavigationContainer linking={linking}>
        <RootNavigator />
      </NavigationContainer>
    </>
  );
};

const BootScreen: React.FC = () => {
  const theme = useTheme();
  return (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        gap: 14,
        backgroundColor: theme.colors.bg,
      }}
    >
      <ActivityIndicator size="large" color={theme.colors.accent} />
    </View>
  );
};

const BootstrapErrorScreen: React.FC<{
  failedSteps: string[];
  details: string[];
  onRetry: () => void;
}> = ({ failedSteps, details, onRetry }) => {
  const theme = useTheme();
  return (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        gap: 16,
        padding: 24,
        backgroundColor: theme.colors.bg,
      }}
    >
      <Text style={{ color: theme.colors.text, fontSize: 20, fontWeight: "700" }}>
        MyLifeOS could not start
      </Text>
      <Text
        style={{
          color: theme.colors.textMuted,
          fontSize: 14,
          textAlign: "center",
          lineHeight: 20,
        }}
      >
        Your local data has not been changed. Check that this build has Android
        storage and Keystore access, then try again.
      </Text>
      {failedSteps.length > 0 ? (
        <Text style={{ color: theme.colors.textSubtle, fontSize: 12 }}>
          Failed step: {failedSteps.join(", ")}
        </Text>
      ) : null}
      {details.length > 0 ? (
        <Text
          selectable
          style={{
            color: theme.colors.textSubtle,
            fontSize: 11,
            lineHeight: 16,
            textAlign: "center",
          }}
        >
          {details.join("\n")}
        </Text>
      ) : null}
      <View
        style={{
          marginTop: 8,
          paddingHorizontal: 20,
          paddingVertical: 12,
          borderRadius: theme.radii.md,
          backgroundColor: theme.colors.accent,
        }}
      >
        <Text
          onPress={onRetry}
          style={{ color: "#fff", fontSize: 15, fontWeight: "700" }}
        >
          Retry startup
        </Text>
      </View>
    </View>
  );
};

const StartupWarnings: React.FC<{ warnings: string[] }> = ({ warnings }) => {
  const theme = useTheme();
  if (warnings.length === 0) return null;
  return (
    <View
      style={{
        paddingHorizontal: 16,
        paddingVertical: 8,
        backgroundColor: theme.colors.surface,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
      }}
    >
      <Text style={{ color: theme.colors.textMuted, fontSize: 11 }}>
        Startup warning: {warnings[0]}
        {warnings.length > 1 ? ` (+${warnings.length - 1} more)` : ""}
      </Text>
    </View>
  );
};

const App: React.FC = () => {
  const [phase, setPhase] = useState<"booting" | "ready" | "error">("booting");
  const [failedSteps, setFailedSteps] = useState<string[]>([]);
  const [errorDetails, setErrorDetails] = useState<string[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [attempt, setAttempt] = useState(0);
  const themeMode = useSettingsStore((s) => s.themeMode);
  const reducedMotion = useSettingsStore((s) => s.reducedMotion);

  useEffect(() => {
    let mounted = true;
    void bootstrap().then((result) => {
      if (!mounted) return;
      setWarnings(result.warnings ?? []);
      if (result.ok) {
        setFailedSteps([]);
        setErrorDetails([]);
        setPhase("ready");
        return;
      }
      setFailedSteps(result.errors.map((error) => error.split(":")[0]));
      setErrorDetails(result.errors);
      setPhase("error");
    });
    return () => {
      mounted = false;
    };
  }, [attempt]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider override={themeMode} reducedMotion={reducedMotion}>
            <ToastProvider>
              {phase === "ready" ? (
                <View style={{ flex: 1 }}>
                  <StartupWarnings warnings={warnings} />
                  <ThemedShell />
                </View>
              ) : phase === "error" ? (
                <BootstrapErrorScreen
                  failedSteps={failedSteps}
                  details={errorDetails}
                  onRetry={() => {
                    setPhase("booting");
                    setAttempt((value) => value + 1);
                  }}
                />
              ) : (
                <BootScreen />
              )}
            </ToastProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
};

export default App;
