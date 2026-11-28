# ADR-0006 — React Native OTA delivery and private release signing

## Status

Accepted — 2026-11-28.

## Context

The repository's existing workflow publishes React Native bundles through the OTA Kit CLI.
OTA Kit's maintained runtime is a Capacitor/WebView plugin; React Native Android apps do
not execute those bundles through a WebView. Consequently, CI could publish an OTA bundle
that no installed MyLifeOS app could fetch or apply.

The release APK was also signed with the committed Android debug keystore. That provided
a stable upgrade identity but is unsafe for private distribution.

## Decision

1. Preserve the existing OTA Kit workflow, token fallbacks, release tag, package ID and
   bundle path.
2. Add an Android-native, opt-in updater that fetches a versioned manifest and JS bundle
   from the existing GitHub release, validates a native compatibility version, verifies
   SHA-256 and size, stages in app-private storage, applies only on explicit confirmation,
   and falls back to the APK bundle on failure.
3. Replace release signing with a private keystore injected through GitHub Actions secrets.
   Debug builds keep the template debug keystore.

## Consequences

- JS-only changes can ship without a new APK; native changes still require one.
- Existing OTA Kit publishing remains available but is not the React Native delivery path.
- The signature change requires a one-time uninstall/reinstall for debug-signed installs.
- Missing signing secrets fail the release build instead of silently publishing an
  unsafe APK.
