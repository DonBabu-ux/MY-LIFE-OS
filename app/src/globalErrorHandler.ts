/**
 * MyLifeOS global error containment.
 *
 * React Native forwards uncaught JavaScript exceptions through ErrorUtils. In
 * release builds the default handler treats an uncaught exception as fatal and
 * terminates the app, which is exactly the "touch a screen and the app closes"
 * behaviour reported by users.
 *
 * We install a MyLifeOS handler that logs a redacted label and keeps the app
 * alive; per-screen recovery is layered on top through the ErrorBoundary, and
 * service-level failures are already surfaced through the database status UI.
 */

const REDACTED_LABEL = (error: unknown): string => {
  if (error instanceof Error) return error.name;
  if (typeof error === "string") return "Error";
  return "Error";
};

export const installGlobalErrorHandler = (): void => {
  const errorUtils: {
    setGlobalHandler: (callback: (error: unknown, isFatal?: boolean) => void) => void;
  } | undefined = (global as { ErrorUtils?: unknown }).ErrorUtils as
    | { setGlobalHandler: (callback: (error: unknown, isFatal?: boolean) => void) => void }
    | undefined;

  if (!errorUtils?.setGlobalHandler) {
    // Dev/test environments may not register the RN error utils yet.
    return;
  }

  errorUtils.setGlobalHandler((error: unknown, isFatal?: boolean) => {
    // Golden rule 7: never log the error message, it may embed file paths or
    // record content. The name and a fatal flag are safe.
    // eslint-disable-next-line no-console
    console.warn(
      `[MyLifeOS] unhandled JS error (${isFatal ? "fatal" : "reporter"})`,
      REDACTED_LABEL(error),
    );
    // Intentionally do not rethrow. The app keeps running; the failing surface
    // is expected to recover through its own error boundary or data states.
  });
};

installGlobalErrorHandler();
