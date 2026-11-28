# ADR-0006 — React Native OTA delivery and signing-identity preservation

## Status

Accepted — 2026-11-28.

## Context

The repository's existing workflow publishes React Native bundles through the OTA Kit CLI.
OTA Kit's maintained runtime is a Capacitor/WebView plugin; React Native Android apps do
not execute those bundles through a WebView. CI could therefore publish an OTA bundle
that no installed MyLifeOS app could fetch or apply.

The release APK was signed with the committed Android debug keystore. That identity is
already installed on user devices. Replacing it with a newly generated private key would
break in-place upgrades and require an uninstall/reinstall with potential data loss.

## Decision

1. Preserve the existing OTA Kit workflow, token fallbacks, release tag, package ID and
   bundle path.
2. Add an Android-native, opt-in updater that fetches a versioned manifest and JS bundle
   from the existing GitHub release, validates a native compatibility version, verifies
   SHA-256 and size, stages in app-private storage, applies only on explicit confirmation,
   and falls back to the APK bundle on failure.
3. Keep the established signing identity (`e4d0...7a9aca`) for release builds. Increase
   `versionCode` from 1 to 2 for the native OTA client.
4. Remove dangerous manifest permissions that have no native implementation, reducing the
   risk signal shown by Google Play Protect for sideloaded APKs.
5. Defer private signing to a deliberate migration with backup/restore and a documented
   one-time reinstall. Do not mix that migration into this compatibility fix.

## Consequences

- JS-only changes can ship without a new APK; native changes still require one.
- Existing OTA Kit publishing remains available but is not the React Native delivery path.
- Existing installations can upgrade without uninstalling or losing data.
- Google Play Protect may still warn because the APK is sideloaded and the signing key is
  the public project key. Permission reduction lowers, but does not eliminate, that
  heuristic warning.
- Missing native implementations remain clearly marked as unavailable instead of
  requesting permissions they do not use.
