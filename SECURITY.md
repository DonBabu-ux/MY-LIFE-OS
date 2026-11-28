# MyLifeOS — Security Policy

## Supported Versions

| Version | Supported |
|---------|-----------|
| v0.1.0 | :white_check_mark: |

## Reporting Security Vulnerabilities

**Do NOT report security vulnerabilities via GitHub Issues.**

Instead, please report them by emailing: **security@donbabu.com**

Alternatively, you can file a private security advisory through GitHub's private vulnerability reporting (if available).

What to include:

- Type of vulnerability (e.g., data leakage, injection, authentication bypass)
- Affected component(s) and approximate location in the codebase
- Steps to reproduce (if applicable)
- Potential impact on user data or device
- Your contact information (optional)

## Security Principles

MyLifeOS adheres to the following security principles:

- **Local-first**: All data remains on the device. No backend. No cloud. No remote server.
- **Offline-first**: Core functionality works without internet connectivity.
- **Encryption at rest**: SQLite database encrypted with SQLCipher; encryption keys stored in Android Keystore.
- **No silent telemetry**: No anonymous usage data is transmitted without explicit user opt-in.
- **Permission-aware**: Permissions are checked at the point of use, not at startup.
- **Transparent**: What the app can do is clearly documented in the permissions and documentation.

## Verifying a Secure Build

To verify that a release APK is properly signed and has not been tampered with:

```bash
apksigner verify --print-certs MyLifeOS-release.apk
```

Expected: Verification passes, certificate SHA-256 matches `e4d011008b370b610c3783220a73da25109dd474bd0c653f6c3c067dd37a9aca`.

## Secure Development Practices

- All native code (Kotlin) follows the project's coding standards.
- No hardcoded API credentials, secrets, or keys in source.
- Runtime permissions are checked and handled gracefully.
- SQLite data is encrypted using SQLCipher.
- Biometric authentication (where implemented) uses Android Keystore APIs.
- OTA bundle verification includes SHA-256 checksum and runtime version check.

## Dependencies

Third-party dependencies are kept up-to-date via `npm` and Gradle. Any known
vulnerabilities in dependencies are tracked and updated promptly. See
`package.json` and `app/android/app/build.gradle` for dependency versions.

---

## Security Issue Examples

The following types of issues should be reported:

- **Unauthorized data access**: Any code path that could read sensitive records without proper permission checks.
- **Insecure storage**: Any mechanism that stores data without encryption where encryption is expected.
- **Permission bypass**: Any way to grant or bypass runtime permissions without user consent.
- **OTA integrity failures**: Any way to bypass the SHA-256 checksum and size verification in the OTA update flow.
- **Debuggable releases**: Any release build configured with `debuggable true` or the debug keystore.

---

## Acknowledgments

Security researchers who identify and report vulnerabilities in accordance with this
policy will be acknowledged in the project's release notes (unless they request
anonymity).