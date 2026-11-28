# Build, signing and release

## Android identity

- Application ID: `com.mylifeos`
- Release tag: `v0.1.0-release`
- Release APK asset: `MyLifeOS-release.apk`
- Signing identity: the existing project key in `app/android/app/debug.keystore`
- Current version: `versionCode 4`, `versionName 1.3`, native runtime `android-native-4`

### Why the established signing identity is retained

The APK already distributed from `v0.1.0-release` has certificate SHA-256:

```text
e4d011008b370b610c3783220a73da25109dd474bd0c653f6c3c067dd37a9aca
```

That matches `app/android/app/debug.keystore`. Android upgrades are only accepted
when the new APK uses the same signing identity. Generating or switching to a new
release key would produce `INSTALL_FAILED_UPDATE_INCOMPATIBLE` until the user
uninstalls the existing app and risks losing local data. This project therefore
keeps the established identity for compatibility.

Security caveat: the committed debug key is public and is not suitable for long-term
private distribution. Migrating to a private key must be planned as a deliberate,
one-time reinstall with a user-visible data backup/restore step. It must not be done
silently as part of a compatibility fix.

## Local release build

```bash
cd app/android
./gradlew assembleRelease -PnewArchEnabled=false --no-daemon
```

On an ARM64 development host (including this phone-hosted environment), React Native
0.76 only ships an x86-64 Linux `hermesc` binary. Add `-PhermesEnabled=false` for local
verification there. CI runs on x86-64 and keeps Hermes enabled.

Verify the result with Android SDK build tools:

```bash
apksigner verify --print-certs app/android/app/build/outputs/apk/release/app-release.apk
aapt dump badging app/android/app/build/outputs/apk/release/app-release.apk
```

Expected certificate fingerprint: `e4d0...7a9aca`. Expected package: `com.mylifeos`.

## Permission policy

The installed APK previously declared many high-risk permissions for features that are
not implemented in this native build. The following were removed from the merged
manifest because no corresponding native integration exists:

- `READ_SMS`, `RECEIVE_SMS`
- `READ_CONTACTS`
- `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`
- `CAMERA`, `RECORD_AUDIO`
- `ACTIVITY_RECOGNITION`
- `PACKAGE_USAGE_STATS`
- `WRITE_EXTERNAL_STORAGE`, `READ_EXTERNAL_STORAGE` from `react-native-fs`

Retained: `INTERNET` for opt-in OTA checks, `POST_NOTIFICATIONS`,
`SCHEDULE_EXACT_ALARM`, `RECEIVE_BOOT_COMPLETED`, `WAKE_LOCK`, `VIBRATE`, and
`USE_BIOMETRIC`/`USE_FINGERPRINT` for Keystore-backed biometric unlocking.

The boot receiver is now protected with `android:permission="android.permission.RECEIVE_BOOT_COMPLETED"`.

## OTA update model

The repository keeps the original OTA Kit publish step, token fallbacks and release tag.
React Native does not have an OTA Kit runtime client, so the Android app also uses a
verified release-bundle updater alongside that pipeline:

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

`runtimeVersion` is `android-native-4`, matching native `versionCode 4`. JavaScript OTA
cannot change native code, native dependencies, Android permissions, or the notification
engine. Those changes require a new APK with the same signing identity.

## Device upgrade verification

Run these on the phone before reporting success:

```bash
adb devices
adb shell dumpsys package com.mylifeos | grep -E 'versionName|versionCode|signatures|Signer'
adb install -r MyLifeOS-release.apk
adb logcat -d | grep -iE 'PackageManager|PackageInstaller|Play Protect|INSTALL_FAILED'
```

Install must complete without `INSTALL_FAILED_UPDATE_INCOMPATIBLE` and the app must
launch with existing local records intact.
