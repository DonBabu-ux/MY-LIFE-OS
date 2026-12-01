import React from "react";
import { ScrollView, View } from "react-native";
import { useTheme } from "@design";
import { Button, Text } from "../primitives";

export type ErrorBoundaryProps = {
  children: React.ReactNode;
  /** Short, non-sensitive label for the area that failed (e.g. "dashboard"). */
  scope?: string;
  /** Called after the boundary resets, so callers can refetch. */
  onReset?: () => void;
  /** Optional escape hatch shown as "Go to home". */
  onGoHome?: () => void;
};

type ErrorBoundaryState = {
  hasError: boolean;
};

type FallbackProps = {
  scope?: string;
  onRetry: () => void;
  onGoHome?: () => void;
};

const Fallback: React.FC<FallbackProps> = ({ scope, onRetry, onGoHome }) => {
  const theme = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          gap: 12,
          paddingHorizontal: 24,
          paddingVertical: 32,
        }}
      >
        <Text variant="h2" color="text">
          This screen could not open
        </Text>
        <Text variant="body" color="textMuted">
          {scope
            ? `Something went wrong while loading the ${scope} screen.`
            : "Something went wrong while loading this screen."}{" "}
          Your local records are safe and nothing was deleted.
        </Text>
        <Text variant="caption" color="textMuted">
          You can try again, or go back to the home screen and open a different
          section.
        </Text>
        <View style={{ gap: 8, marginTop: 8 }}>
          <Button label="Try again" onPress={onRetry} fullWidth />
          {onGoHome ? (
            <Button
              label="Go to home"
              variant="secondary"
              onPress={onGoHome}
              fullWidth
            />
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
};

/**
 * Keeps a render error inside one screen instead of letting it terminate the
 * whole app process. Golden rule 7: only the error name is logged, never the
 * message, because messages can include file paths or record content.
 */
export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: unknown): void {
    const name = error instanceof Error ? error.name : "Error";
    console.warn(
      `[MyLifeOS] render error contained (${this.props.scope ?? "app"}): ${name}`,
    );
  }

  private handleRetry = (): void => {
    this.setState({ hasError: false });
    this.props.onReset?.();
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <Fallback
          scope={this.props.scope}
          onRetry={this.handleRetry}
          onGoHome={
            this.props.onGoHome
              ? () => {
                  this.setState({ hasError: false });
                  this.props.onGoHome?.();
                }
              : undefined
          }
        />
      );
    }
    return this.props.children;
  }
}
