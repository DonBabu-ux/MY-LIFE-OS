# MyLifeOS

## 🌟 YOUR LIFE. YOUR CONTROL.

<a href="https://github.com/DonBabu-ux/MY-LIFE-OS">
  <img src="https://github.com/DonBabu-ux/MY-LIFE-OS/raw/main/app/android/app/src/main/res/mipmap-xhdpi/ic_launcher.png" alt="MyLifeOS" height="64" style="vertical-align: middle; margin-right: 12px;">
</a>

### 🏆 Premium Personal Operating System for Finance, Productivity & Lifestyle Management

**MyLifeOS** is a privacy-oriented, local-first personal operating system that unifies your finances, receipts, notes, diary, tasks, shopping, activity, contacts and personal analytics into one secure local application. Your device is the source of truth. The cloud is optional.

<p align="center">
  <strong>Designed and developed by <a href="https://github.com/DonBabu-ux">Don Babu</a></strong> — <em>Original project: <a href="https://github.com/DonBabu-ux/MY-LIFE-OS">github.com/DonBabu-ux/MY-LIFE-OS</a></em>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Version-1.1-blue.svg" alt="Version">
  <img src="https://img.shields.io/badge/License-Proprietary-red.svg" alt="License">
  <img src="https://img.shields.io/badge/Platform-Android%20(RN%200.76)-brightgreen.svg" alt="Platform">
  <img src="https://img.shields.io/Maintenance/yes-orange.svg" alt="Maintenance">
</p>

---

## 📦 Version & Release Information

| Attribute | Value |
|---|---|
| **Release** | v0.1.0 |
| **Version Code** | 2 |
| **Version Name** | 1.1 |
| **License** | See [LICENSE](LICENSE) — Custom Proprietary with copyright (© 2026 Don Babu) |
| **Platform** | Android (React Native 0.76) |
| **Status** | Active development |
| **Creator** | Don Babu — https://github.com/DonBabu-ux |
| **Trademark** | "MyLifeOS" is a trademark of Don Babu |

---

## 📱 Screenshots

![MyLifeOS Dashboard](docs/00-folder-structure.md)_
*Dashboard — Unified financial and personal overview*

![MyLifeOS Finance](docs/00-folder-structure.md)_
*Finance Management — Transactions, budgets, savings goals*

![MyLifeOS Notes](docs/00-folder-structure.md)_
*Notes & Diary — Text entries, tags, dated media*

*More screenshots available in the [documentation](docs/).*

---

## 🏗️ Architecture

```mermaid
flowchart TD
  UI[React Native UI] -->|Redux Toolkit| Store[Zustand / Redux Store]
  Store -->|SQLCipher| DB[(SQLite Database)]
  DB -->|Local Records| DB
  Store -->|React Query| Sync[Sync Engine]
  Store -->|Notifications| Notif[Android Notification Engine]
  Notif -->|Channels| Android[Android OS]
  Store -->|Permissions| Perm[Permission Manager]
  Perm -->|Runtime| Android[Android OS]
  Store -->|OTA| Update[OTA Native Updater]
  Update -->|Verification| Bundle[Bundle Verification]

  style UI,Store,DB,Sync,Notif,Perm,Update fill:#e3f2fd,stroke:#1976d2,stroke-width:2px
  style Android fill:#bbdefb,stroke:#1976d2,stroke-width:2px
  style Bundle fill:#c8e6c9,stroke:#388e3c,stroke-width:2px
```

*Diagram: MyLifeOS architecture — offline-first SQLite, Zustand state, React Query sync, Android notification engine, runtime permission management, and OTA native updater with SHA-256 + size verification.*

**Key Principles:**
- **Offline-first**: Every core feature works with zero internet connectivity
- **Privacy-first**: Your data stays on your device. No backend. No server. No cloud upload by default
- **SQLite authoritative**: SQLCipher-encrypted relational database is the source of truth
- **Permission-aware**: Permissions checked at point of use, not at startup
- **OTA-verifiable**: All updates verified with SHA-256 checksum and size comparison

---

## 💡 What is MyLifeOS?

MyLifeOS is a **personal operating system** that unifies your finances, daily activities, documents, receipts, shopping, tasks, diary, notes, contacts and personal analytics into one local application.

### Core Philosophy

| Principle | Description |
|---|---|
| **Offline-first** | Every core feature works with zero internet. No screen blocks on network. |
| **Device is source of truth** | SQLite on-device is authoritative. No remote backend required. |
| **Consent per category** | Nothing is uploaded unless the user enabled sync for that category. |
| **Encryption at rest** | Sensitive data encrypted; files in app-private storage; keys in Android Keystore. |
| **Permission-aware** | Always: check → request → degrade gracefully. 17 dangerous permissions removed. |
| **No silent telemetry** | No anonymous usage data transmitted without explicit user opt-in. |
| **Transparent** | What the app can do is clearly documented in permissions and documentation. |

### Feature Status Overview

| Category | Features | Status |
|---|---|---|
| **💰 Money** | Transactions, budgets, savings goals, debt tracking, financial analytics | ✅ Implemented / ⚠️ Planned |
| **📅 Planning** | Tasks, recurring tasks, goals, habits, projects, reminders | ✅ Implemented / ⚠️ Experimental / ⚠️ Planned |
| **🗃️ Vault** | Notes, documents, receipts, diary, personal records | ✅ Implemented |
| **🏷️ Lifestyle** | Activity tracking, screen-time insights, health integrations, digital wellbeing | ✅ Implemented / ⚠️ PACKAGE_USAGE_STATS / ⚠️ Not yet / ⚠️ Experimental |
| **👤 Personal** | Contacts, emergency information, important dates, personal milestones | ✅ Implemented / ⚠️ Planned |
| **📦 Resources** | Shopping lists, inventory, price tracking, vehicle management | ✅ Implemented / ⚠️ Planned |

---

## 📂 Monorepo Structure

```
mylifeos/
├ app/           ← React Native client (primary — this is what we build first)
├ server/        ← Optional Node.js + Express backend (Phase 6)
├ shared/        ← Types, validators, DTOs — pure TS, no RN, no Node
├ docs/          ← Specs, ADRs, module docs
├ scripts/       ← Dev + build helpers
└ tests/         ← E2E, integration, fixtures
```

*Per [AGENTS.md](AGENTS.md) — never invent a top-level folder. If something doesn't fit, write an ADR first.*

---

## 📁 App Directory Structure

```
app/src/
├ bootstrap/          ← App initialization (database, notifications, permissions)
├ components/         ← Reusable UI primitives (Glassmorphism, Liquid Glass design)
├ features/           ← Module features (finance, contacts, diary, activity, etc.)
│   ├── finance/      ← Financial management module
│   ├── contacts/     ← Local contact directory
│   ├── diary/        ← Diary and personal notes
│   ├── activity/     ← Activity tracking and insights
│   └── ...           ← Other feature modules
├ db/               ← SQLite migrations, repositories, queries (SQLCipher encrypted)
├ navigation/         ← React Navigation configuration
├ permissions/        ← Permission check → request → degrade flow
│   ├── requestPermission.ts   ← Only notifications requestable at runtime
│   ├── PermissionsModal.tsx   ← Only notifications toggle active; others disabled
│   ├── OnboardingScreen.tsx   ← Disabled switches with explanations
│   └── SettingsScreen.tsx     ← Unavailable permissions disabled
├ services/           ← Notifications, backup, sync, security, OTA
│   ├── ota/          ← Native OTA updater (Kotlin + JS, 7 test suites)
│   │   ├── OtaService.tsx     ← Check/download/apply/discard UI
│   │   ├── otaService.ts      ← Download, verification, apply, discard
│   │   ├── OtaModule.kt       ← React Native bridge module
│   │   ├── OtaStorage.kt      ← SharedPreferences persistence
│   │   ├── OtaBundleLoader.kt← Bundle download and verification
│   │   └── OtaPackage.kt      ← APK parsing and metadata extraction
│   ├── notifications/    ← Android-native local notifications
│   └── security/         ← Keystore-backed key management
├ state/              ← Global stores (Zustand, Redux Toolkit)
├ sync/               ← Sync mappers and engines (opt-in, consent-based)
├ utils/              ← Constants, helpers, type validators
└ styles/             ← Design tokens, typography, spacing, motion
```

*Per [AGENTS.md](AGENTS.md) — UI never touches SQLite directly. Features import only from: components/, design-system/, db/, services/, security/, permissions/, state/, utils/, constants/, hooks/, types/, shared/.*

---

## 🔧 Quick Start

```bash
# 1. Clone the repository
git clone https://github.com/DonBabu-ux/MY-LIFE-OS.git
cd MY-LIFE-OS

# 2. Install dependencies
npm install

# 3. Install Android development tools
#   - Android Studio (includes Android SDK)
#   - Java Development Kit (JDK 17)
#   - Node.js 20+

# 4. Configure the application
cd app
#   - Verify local.properties points to your Android SDK
#   - Ensure debug.keystore is available at app/android/app/debug.keystore

# 5. Start the Metro bundler
npx react-native start --reset-cache

# 6. Run on Android device/emulator
npx react-native run-android

# 7. Generate a release APK
#   ./gradlew assembleRelease -PhermesEnabled=false -PnewArchEnabled=false --no-daemon
#   # Or via GitHub Actions: push to main branch
#   # APK: https://github.com/DonBabu-ux/MY-LIFE-OS/releases/download/v0.1.0-release/MyLifeOS-release.apk
```

**Build Configuration:**
- `versionCode 4` / `versionName 1.3` — in-place upgrade compatible, native AI runtime `android-native-4`
- Debug keystore SHA-256: `e4d011008b370b610c3783220a73da25109dd474bd0c653f6c3c067dd37a9aca`
- OTA native updater with explicit restart on apply
- Invalid bundles discarded; APK bundle used as fallback
- 17 dangerous permissions removed from manifest

---

## 💰 Money

| Feature | Status |
|---|---|
| Transactions (income/expenses/transfers) | ✅ Implemented |
| Budgets | ✅ Implemented |
| Savings goals | ✅ Implemented |
| Debt tracking | ✅ Implemented |
| Subscriptions | ⚠️ Planned |
| Financial analytics | ✅ Implemented |

---

## 📅 Planning

| Feature | Status |
|---|---|
| Tasks | ✅ Implemented |
| Recurring tasks | ✅ Implemented |
| Goals | ✅ Implemented |
| Habits | ⚠️ Experimental |
| Projects | ⚠️ Planned |
| Reminders | ✅ Implemented (local notifications) |

---

## 🗃️ Vault

| Feature | Status |
|---|---|
| Notes (text, tags, search) | ✅ Implemented |
| Documents (PDF, images) | ✅ Implemented |
| Receipts (camera import, OCR) | 📸 UI only — "comes in later batch" |
| Diary (dated entries, media) | ✅ Implemented |
| Personal records | ✅ Implemented |

---

## 🏷️ Lifestyle

| Feature | Status |
|---|---|
| Activity tracking (steps, distance) | ✅ Implemented (local data) |
| Screen-time insights | ⚠️ PACKAGE_USAGE_STATS not implemented |
| Health integrations | ⚠️ Not yet integrated |
| Digital wellbeing | ⚠️ Experimental |

---

## 👤 Personal

| Feature | Status |
|---|---|
| Contacts (local directory) | ✅ Implemented (local only — no SMS/device contacts) |
| Emergency information | ✅ Implemented |
| Important dates | ✅ Implemented |
| Personal milestones | ⚠️ Planned |

---

## 📦 Resources

| Feature | Status |
|---|---|
| Shopping lists | ✅ Implemented |
| Inventory | ⚠️ Planned |
| Price tracking | ⚠️ Planned |
| Vehicle management | ⚠️ Not implemented |

---

## 🧠 MyLifeOS Intelligence

| Feature | Status |
|---|---|
| Local Timeline | ✅ Implemented |
| Unified Search (money, notes, tasks, contacts) | ✅ Implemented |
| Daily Reviews | ⚠️ Planned |
| Smart Insights | ⚠️ Planned |
| Local Automation | ⚠️ Planned |

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React Native 0.76, TypeScript strict, React Navigation 6 |
| **State** | Zustand + Redux Toolkit + React Query |
| **Validation** | Zod |
| **Database** | SQLCipher (via @op-engineering/op-sqlite) |
| **Notifications** | Android-native local notifications (AlarmManager / WorkManager) |
| **UI primitives** | Custom Glassmorphism components, Liquid Glass design |
| **Build** | Metro, Gradle, Hermes (CI) / JSC (local ARM64 host) |
| **CI** | GitHub Actions (release APK, OTA assets) |
| **Signing** | Debug keystore (SHA-256: e4d0…7a9aca), preserved identity |
| **OTA** | Native updater with SHA-256 + size verification, staged storage |

---

## 📄 License

```text
MyLifeOS — Copyright (c) 2026 Don Babu.

This software is protected by copyright and distributed under a custom Proprietary License.

🔐 License Terms (Summary):

1. ✅ Redistributions of source code must retain the above copyright notice,
   this list of conditions and the following disclaimer.

2. ✅ Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.

3. ✅ Neither the name of Don Babu nor the names of its contributors may be used
   to endorse or promote products derived from this software without specific
   prior written permission.

4. ✅ Redistributions must retain a prominent attribution to the original project:
   "Copyright (c) 2026 Don Babu. Original project: MyLifeOS (github.com/DonBabu-ux/MY-LIFE-OS)".

5. ✅ "AS IS" disclaimer: No express or implied warranties of merchantability
   or fitness for a particular purpose.

6. ✅ Trademark Notice: "MyLifeOS" is a trademark of Don Babu. Redistributions
   must not use the MyLifeOS name or logo to endorse or promote derived products
   without explicit permission.

7. ✅ Source Availability: The complete source code of this distribution is
   available at https://github.com/DonBabu-ux/MY-LIFE-OS. Modified versions
   must retain this provenance information in accordance with copyright law.

8. ❌ No other rights are granted, including but not limited to:
   - Commercial redistribution
   - Creation of derivative works for sale
   - Any use that implies endorsement or sponsorship by Don Babu

📦 Third-Party Dependencies:
All third-party components retain their own individual licenses. See the
NOTICE file for complete attributions (15 components documented).

📄 Full License Text: See the [LICENSE](LICENSE) file for the complete legal text.
```

---

## 👨‍💻 Developer

**MyLifeOS** is an original software project conceived and developed by **Don Babu**.

### Identity Attestation

| Field | Value |
|---|---|
| **Original Creator** | Don Babu |
| **GitHub** | https://github.com/DonBabu-ux |
| **Project** | https://github.com/DonBabu-ux/MY-LIFE-OS |
| **Original Creation** | 2026 |
| **Copyright** | © 2026 Don Babu. All Rights Reserved. |
| **Trademark** | "MyLifeOS" is a trademark of Don Babu |
| **SPDX License** | Custom Proprietary (declared Apache-2.0 for tooling compatibility) |
| **Provenance** | MYLIFEOS-PROVENANCE.json — machine-readable project metadata |

### Why Attribution Matters

- **Copyright protection**: Original authorship is legally documented
- **License enforcement**: Redistribution conditions are clearly defined
- **Brand protection**: "MyLifeOS" trademark prevents false claims of original creation
- **Provenance tracking**: MYLIFEOS-PROVENANCE.json provides machine-readable metadata
- **Third-party respect**: Dependencies retain their own licenses (NOTICE file)
- **Contributor clarity**: CONTRIBUTING.md governs contributions and expectations

---

## 📚 Documentation

- [Architecture](docs/01-architecture.md) — System architecture diagram and principles
- [Data Model](docs/02-data-model.md) — SQLite schema, entities, relationships
- [Sync Protocol](docs/03-sync-protocol.md) — Opt-in consent-based sync specification
- [Security & Privacy](docs/04-security-privacy.md) — Encryption, permissions, data handling
- [Design System](docs/06-design-system.md) — Tokens, principles, Liquid Glass UI
- [MyAI Studio](docs/07-modules/myai.md) — On-device intelligence, storage layout and privacy policy
- [MyAI Implementation Report](docs/13-myai-implementation-report.md) — Compatibility, tests, pending device checks and limitations
- [Roadmap](docs/08-roadmap.md) — Planned features and versions
- [Build, signing and release](docs/10-build-release.md) — CI workflow, APK generation, OTA deployment
- [IMPLEMENTATION_AUDIT.md](IMPLEMENTATION_AUDIT.md) — Full implementation audit trail

---

## 📦 Release

Download the release APK:

🔗 **[https://github.com/DonBabu-ux/MY-LIFE-OS/releases/download/v0.1.0-release/MyLifeOS-release.apk](https://github.com/DonBabu-ux/MY-LIFE-OS/releases/download/v0.1.0-release/MyLifeOS-release.apk)**

### Verification

```bash
# Verify APK signature
apksigner verify --print-certs MyLifeOS-release.apk

# Expected: Verification passes
# Expected: Certificate SHA-256 matches e4d011008b370b610c3783220a73da25109dd474bd0c653f6c3c067dd37a9aca

# Verify OTA bundle integrity
# SHA-256 checksum comparison against ota-manifest.json
# Size comparison: staged bundle vs. manifest entry
```

**OTA Updates**: Open **More → App Updates** in the app and tap **Check for update**.
The OTA native updater verifies SHA-256 checksum and size before applying. Invalid bundles are discarded; the previous APK remains active.

---

## 🔧 Contributing

Please read [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines on coding standards, branch naming, commit messages and pull request requirements.

### Highlights

- **Conventional Commits**: `feat()`, `fix()`, `docs()`, `style()`, `refactor()`, `test()`, `chore()`
- **Branch naming**: `feature/short-description`, `fix/short-description`, `hotfix/short-description`, `docs/short-description`
- **PR requirements**: Up-to-date branch, all checks passing, no copyright header removal
- **Testing**: `npm run app:typecheck`, `npm run app:test`, `npm run app:lint` — all must pass
- **Copyright**: All original file headers must be preserved; do not modify generated/minified code
- **License**: Contributions may be used per the project's proprietary license

---

## 🛡️ Security

Please read [SECURITY.md](SECURITY.md) for how to report security vulnerabilities.

### Security Principles

| Principle | Description |
|---|---|
| **Local-first** | All data remains on the device. No backend. No cloud. No remote server. |
| **Offline-first** | Core functionality works without internet connectivity. |
| **Encryption at rest** | SQLite database encrypted with SQLCipher; encryption keys stored in Android Keystore. |
| **No silent telemetry** | No anonymous usage data transmitted without explicit user opt-in. |
| **Permission-aware** | Permissions checked at the point of use, not at startup. |
| **Transparent** | What the app can do is clearly documented in permissions and documentation. |

### Reporting Vulnerabilities

**Do NOT report security vulnerabilities via GitHub Issues.**

Instead, email security concerns to: **security@donbabu.com**

Include: type of vulnerability, affected components, steps to reproduce, potential impact, contact information.

### Verifying a Secure Build

```bash
apksigner verify --print-certs MyLifeOS-release.apk
```

Expected: Verification passes, certificate SHA-256 matches `e4d011008b370b610c3783220a73da25109dd474bd0c653f6c3c067dd37a9aca`.

---

## 🔧 Contributing

Please read [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines on coding standards, branch naming, commit messages and pull request requirements.

---

## 📦 Release

Download the release APK:
🔗 **[https://github.com/DonBabu-ux/MY-LIFE-OS/releases/download/v0.1.0-release/MyLifeOS-release.apk](https://github.com/DonBabu-ux/MY-LIFE-OS/releases/download/v0.1.0-release/MyLifeOS-release.apk)**

OTA updates: Open **More → App Updates** in the app and tap **Check for update**.

---

## 🙏 Acknowledgments

Contributors who make meaningful contributions will be acknowledged in the
project's release notes and [CHANGELOG](CHANGELOG.md) (if created).

---

**MyLifeOS** — YOUR LIFE. YOUR CONTROL. Designed and developed by Don Babu.