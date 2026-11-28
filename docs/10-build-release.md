# Build, signing and release

## Android identity

- Application ID: `com.mylifeos`
- Release tag: `v0.1.0-release`
- Release APK asset: `MyLifeOS-release.apk`
- Release signing: private keystore supplied through GitHub Actions secrets

The committed `app/android/app/debug.keystore` is only used for debug builds. Release
builds intentionally fail when private signing environment variables are missing.

## Required GitHub Actions secrets

Configure these repository secrets before pushing a build:

| Secret | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | Base64-encoded JKS/PKCS12 keystore file |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore password |
| `ANDROID_KEY_ALIAS` | Release key alias |
| `ANDROID_KEY_PASSWORD` | Release key password |

Optional OTA Kit secrets remain unchanged: `OTA_TOKEN`, `OTAKIT_API_KEY`, `OTAKIT_API`.

The workflow validates the keystore with `keytool` before Gradle runs.

## Local release build

```bash
export MYLIFEOS_RELEASE_KEYSTORE_PATH=/absolute/path/to/release.jks
export MYLIFEOS_RELEASE_STORE_PASSWORD='...'
export MYLIFEOS_RELEASE_KEY_ALIAS='...'
export MYLIFEOS_RELEASE_KEY_PASSWORD='...'
cd app/android
./gradlew assembleRelease -PnewArchEnabled=false --no-daemon
```

On an ARM64 development host (including this phone-hosted environment), React Native
0.76 only ships an x86-64 Linux `hermesc` binary. Add `-PhermesEnabled=false` for local
verification there. CI runs on x86-64 and keeps Hermes enabled.

## OTA update model

The repository keeps the original OTA Kit publish step and release tag. React Native
does not have an OTA Kit runtime client, so the Android app uses a verified release-bundle
updater alongside that pipeline:

1. CI creates `MyLifeOS-ota.bundle`, computes its SHA-256 checksum, and writes
   `ota-manifest.json`.
2. Both assets are attached to the existing `v0.1.0-release` GitHub release.
3. The user opens **More → App Updates** and taps **Check for update**.
4. The native Android client fetches the manifest over HTTPS, rejects incompatible
   `runtimeVersion` values, downloads the bundle, verifies size and SHA-256, and stages it
   in app-private storage.
5. The user explicitly taps **Apply and restart**. The verified bundle replaces the
   embedded bundle for subsequent release launches; invalid bundles are discarded and
   the APK bundle is used instead.

No update is downloaded or applied automatically, no user data is uploaded, and core
functionality works with no internet connection.

### Compatibility boundary

`runtimeVersion` is `android-native-2`, matching native `versionCode 2`. JavaScript OTA
cannot change native code, native dependencies, Android permissions, or the notification
engine. Those changes require a new APK and a runtime-version bump.

### Signature transition

The previous release was signed with the public Android debug key. Switching to a private
release key changes the signing identity. Android will require a one-time uninstall and
reinstall when upgrading an existing debug-signed installation. Back up local data using
the app's backup/export flow before reinstalling if that data matters.
