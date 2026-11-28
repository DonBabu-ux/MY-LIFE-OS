# MyAI Studio implementation report

This report covers the in-place MyLifeOS intelligence upgrade committed as
`29f7609` ("feat: add offline-first MyAI Studio intelligence layer"). It is a
status record, not a claim of physical-device acceptance. Items that require a
phone are explicitly marked **PENDING USER CONFIRMATION**.

## 1. Scope and preservation

The upgrade was applied to the existing Android/React Native project. It did
not create a new app, database or signing identity.

| Item | Preserved value |
|---|---|
| Package/application ID | `com.mylifeos` |
| Signing identity | existing `app/android/app/debug.keystore`, SHA-256 `e4d011008b370b610c3783220a73da25109dd474bd0c653f6c3c067dd37a9aca` |
| Database | existing on-device SQLite; migration `011_ai.ts` is additive |
| Encryption/key storage | existing Keystore-backed scheme unchanged |
| OTA | existing GitHub-release bundle pipeline; runtime boundary bumped |
| Native version | `versionCode 4`, `versionName "1.3"`, `runtimeVersion android-native-4` |
| Release tag/asset | `v0.1.0-release` / `MyLifeOS-release.apk` |

Native code changed, so an APK install is required; a JavaScript-only OTA is
not sufficient for existing `android-native-3` builds.

## 2. Architecture delivered

### 2.1 TypeScript service layer

`app/src/services/ai/` contains the single orchestration boundary used by the UI:

- `types.ts` — provider interfaces, capabilities, device status and task types.
- `nativeBridge.ts` — adapters over `NativeModules.AiModule`, capability probing,
  event subscriptions and graceful unavailable fallbacks.
- `modelManager.ts` — catalogue, on-demand download, progress, cancellation,
  checksum gate, delete/update/default selection, LLM backend preference and
  `LOCAL`/`ONLINE`/`AUTOMATIC` mode.
- `orchestrator.ts` — chunking, text tasks, transcription, lecture pipeline,
  recording lifecycle/recovery, PDF operations and AI job persistence.
- `aiPerformance.ts` — storage, battery, thermal and foreground policy.

React screens do not perform inference or direct SQLite access. They call the
service layer, which persists metadata through `db/repositories/aiRepositories.ts`.

### 2.2 Native Android layer

`app/android/app/src/main/java/com/mylifeos/ai/`:

- `AiPackage.kt` / `AiModule.kt` — React Native package and bridge. Methods cover
  capabilities, storage/device status, download/delete/cancel, lazy LLM
  load/unload/stream/cancel, Whisper transcription, scanner, OCR, PDF generation,
  merge/split/compress and foreground recording control.
- `RecordingService.kt` — foreground service with 10-minute durable audio
  segments, `metadata.json`, markers, waveform levels, audio-focus handling,
  low-storage stop, `START_STICKY`, notification channel and boot recovery.
- `PdfEngine.kt` — ordinary PDF generation using Android `PdfDocument`, plus
  PDFBox-based merge, split and conservative re-save compression.

`MainApplication.kt` registers `AiPackage()`. `MainActivity.kt` forwards scanner
`onActivityResult`. The manifest declares microphone and foreground-service
permissions, the service and boot receiver.

### 2.3 Database

Migration `011_ai.ts` adds, without destructive statements:

`ai_models`, `ai_jobs`, `recordings`, `recording_segments`, `transcripts`,
`transcript_segments`, `documents`, `document_pages`, `generated_pdfs`,
`ai_summaries`, `study_materials`, `flashcards`, `model_preferences`.

Large binaries are never stored in SQLite. They live in app-private files under
`ai/models/`, `recordings/`, `scans/` and `pdf/` under `DocumentDirectoryPath` /
app files directory.

### 2.4 User interface

`app/src/features/myai/` implements six sections — Recorder, Scanner, AI
Assistant, PDF Studio, Study Centre and My Library — plus Model Manager. The UI
uses shared design-system primitives, progress/status components, a waveform,
editable text areas and native capability banners. Routes, deep links, bottom
tabs, `MoreHub` and feature exports are wired.

## 3. Initialization and privacy behaviour

1. Existing Web Crypto compatibility and database bootstrap run first.
2. Migration 011 creates AI metadata tables.
3. `initAi()` seeds the published model catalogue **without downloading weights**,
   then rebuilds recording state from durable native metadata.
4. Capabilities are read from the installed native binary and cached. Missing or
   unsupported native features report unavailable instead of disabling the app.

Default mode is `LOCAL`. `ONLINE` requires an explicitly configured provider;
`AUTOMATIC` does not upload private recordings/documents without per-request
consent. No API credential is bundled in the APK. Cloud failure cannot disable
offline recording, transcription, scanning, OCR or PDF tools.

## 4. Model catalogue and compatibility

All downloads are user-initiated, app-private, resumable where the server allows
`Range`, verified against the published SHA-256, and never silently bundled.

| Model | ID | Size | SHA-256 | Runtime status |
|---|---|---:|---|---|
| Gemma 4 E2B IT (default LLM) | `gemma-4-E2B-it-litertlm` | 2,588,147,712 B | `181938105e0eefd105961417e8da75903eacda102c4fce9ce90f50b97139a63c` | LiteRT-LM 0.20.0; CPU config with GPU preference and CPU fallback; runtime load/speed **PENDING DEVICE TEST** |
| Gemma 4 E4B IT (optional) | `gemma-4-E4B-it-litertlm` | 3,659,530,240 B | `0b2a8980ce155fd97673d8e820b4d29d9c7d99b8fa6806f425d969b145bd52e0` | Catalogued only; do not enable until E2B is benchmarked |
| Whisper Base (default ASR) | `whisper-base` | 147,951,465 B | `60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe` | whisper.cpp; file transcription, timestamps, CPU; accuracy **PENDING DEVICE TEST** |
| Whisper Tiny (optional) | `whisper-tiny` | 77,691,713 B | `be07e048e1e599ad46341c8d2a135645097a538221678b7acdd1b1919c6e1b21` | Catalogued as smaller/faster alternative |
| Whisper Small (optional) | `whisper-small` | 487,601,967 B | `1be3a9b2063867b937e64e2ec7483364a79917e157fa98c5d94b5c1fffea987b` | Catalogued as higher-accuracy alternative |

### Static API/ABI audit already performed

- LiteRT-LM `0.20.0`: public 9-argument `EngineConfig` with generated 7-argument
  convenience overload; the Kotlin call is valid. Text is taken from
  `message.contents.contents.filterIsInstance<Content.Text>()`. Cancellation uses
  `Conversation.cancelProcess()` plus latch countdown. AAR contains `arm64-v8a`
  and `x86_64`.
- whisper.cpp AAR `1.0.0`: contains only `jni/arm64-v8a/libwhisper.so` and
  `libc++_shared.so`. `Whisper.loadModel(Context, String)` and `Whisper.transcribe(...)`
  are suspend functions. Free build supports file transcription on arm64-v8a,
  API 24+; it does not provide streaming, VAD or diarization. Model release is in
  `finally`.
- ML Kit Document Scanner `16.0.0`: corrected package
  `com.google.mlkit.vision.documentscanner.*`; full mode, gallery import,
  JPEG + PDF result formats. Scanner resources download on first use through
  Play services.
- ML Kit Text Recognition v2 `16.0.1`: Latin model is bundled/offline; OCR is
  separate from the LLM and Whisper.
- PDFBox Android `2.0.27.0`: used for merge/split/compression; `importPage` is
  used during merge to avoid dangling resource references.
- Kotlin plugin was raised from `1.9.24` to `2.4.21` for LiteRT Kotlin metadata
  compatibility.

## 5. Recording and lecture processing

- Native foreground service writes AAC/M4A in 10-minute segments. A failed
  segment does not discard earlier segments.
- `metadata.json` records id, title, subject, quality, status, start/end,
  duration, segments and markers. On restart/recovery, SQLite is rebuilt from
  that durable file.
- Audio focus loss pauses recording; transient loss can resume. Low storage
  stops with `storage_limited` rather than corrupting data.
- `processLectureRecording()` first persists the original transcript and
  timestamped segments, then generates lecture notes, summary, concepts,
  definitions, examples, study notes, questions, flashcards, practice exam and
  document analysis from that source. Outputs are stored as AI-generated,
  source-bound records and exported into a PDF pack. No facts or speaker
  attribution are fabricated.
- Segmented recordings are transcribed with time offsets so timestamps remain
  aligned across segment boundaries.

Two-hour stability, call/mic interruption, process-kill recovery and battery
optimization behaviour are **PENDING DEVICE TEST**.

## 6. PDF, scanner and writing

- PDF Studio can create PDFs from text/transcripts/AI notes, merge, split,
  compress, apply page numbering, headers/footers, templates and a watermark
  option. PDF rendering is native, not AI-generated imagery.
- Scanner uses ML Kit full mode with manual cropping/perspective correction,
  multipage output and gallery import; page images and PDF are copied into app
  private storage. OCR uses ML Kit Text Recognition v2.
- AI Writing Studio tasks include summarize, humanize, rewrite, simplify,
  expand, proofread, explain, outlines, study notes, questions, flashcards and
  PDF export. Text is chunked with overlap; UI output is editable before export.

A searchable text layer in generated PDFs is **not verified**; the current
Android `PdfDocument` path draws text onto pages rather than embedding a PDFBox
text stream. DOCX export is **not implemented** because no maintained native
exporter was confirmed. Both remain explicit limitations.

## 7. Performance safeguards

`aiPerformance.ts` and `AiModule.getDeviceStatus()` implement:

- free-storage gates: LLM 3 GiB, ASR 256 MiB, PDF 32 MiB;
- thermal status deferral at Android thermal status `>= 3`;
- battery-saver deferral;
- low-battery deferral at `<= 12%` when unplugged;
- heavy inference waits for the app to return to the foreground, with a 30-minute
  wait timeout and cancellation support;
- lazy model loading, streaming, explicit unload and job/session cancellation;
- no continuous background inference.

Unknown device readings never disable offline features. Recording is the only
intentional long-running foreground operation.

## 8. Search

FTS5 is probed against the real SQLite binary. The current op-sqlite build does
not expose FTS5 (`no such module: fts5`), so the common `searchLocal` interface
reports `fts5Available: false`, `active: "like"` and `legacyFtsTable` status and
uses the tested indexed `LIKE` implementation. No legacy `notes_fts` table is
altered. No data is lost and no schema is wiped.

## 9. Verification performed

| Check | Result |
|---|---|
| `npm run typecheck --workspace=@mylifeos/app` | PASS |
| CI workspace typechecks (shared, server, app) | PASS (CI job step 6) |
| Jest `npm test --workspace=@mylifeos/app -- --runInBand` | PASS — 17 suites, 73 tests |
| ESLint `npm run lint --workspace=@mylifeos/app` | PASS — 0 errors, 43 pre-existing warnings |
| `npx vite build --config vite.config.ts` | PASS — non-fatal `PermissionsAndroid` web warnings and large-chunk warning |
| Kotlin/Gradle static API audit | PASS for known LiteRT/Whisper/scanner signatures |
| Local Gradle `:app:compileReleaseKotlin` | Did not reach Kotlin compilation; offline mode lacked cached `kotlin-build-tools-compat`/`kotlin-build-tools-impl` `2.4.21` |
| GitHub Actions signed release build, run `46181142917` (`29f7609`) | FAILED: KGP 1.9 compiler against Kotlin 2.4 metadata (`kotlin.Unit`) |
| GitHub Actions signed release build, run `46190434265` (`304c00a`) | FAILED: Java target 1.8 vs Kotlin JVM target 17 |
| GitHub Actions signed release build, run `46190979790` (`d140492`) | Rerun in progress after Java/Kotlin targets were aligned to 17 |
| APK install/launch/logcat | **PENDING USER CONFIRMATION** |

## 10. Build/release status

CI run `46181142917` for commit `29f7609` passed checkout, JDK/Node setup,
dependency install and all workspace typechecks, then **failed** in the
**Build Android Release APK** step. Published diagnostics showed the app was
compiled with Kotlin 1.9 while LiteRT-LM/op-sqlite carried Kotlin 2.4 metadata.
The Kotlin Gradle plugin was pinned to `2.4.21`, but React Native 0.76's Gradle
plugin then hit a Kotlin 1.9-only DSL type. That hook was disabled with
`react.internal.disableJavaVersionAlignment=true`, which left Java targeting 1.8
while Kotlin 2.4 targeted 17. Run `46190434265` therefore failed with the JVM
target mismatch. Commit `d140492` explicitly aligned both Java and Kotlin to 17
and rerun `46190979790` is in progress.

Because the earlier Gradle steps failed, artifact upload, OTA bundle preparation
and release publication were skipped. No new APK or OTA asset from this build
has been published yet. The authoritative signed APK is published by
`.github/workflows/ota-update.yml` to the existing `v0.1.0-release` GitHub release
with assets:

- `MyLifeOS-release.apk`
- `ota-manifest.json` with `runtimeVersion: android-native-4`
- `MyLifeOS-ota.bundle`

The native build failure must be fixed and CI rerun successfully before claiming
release success or advising installation.

## 11. Physical-device acceptance matrix — PENDING USER CONFIRMATION

The agent has no `adb` or physical Android device access. None of the following
has been confirmed on hardware:

| Area | Required user verification |
|---|---|
| Install/upgrade | Install `versionCode 4` APK over existing app without uninstall, keeping data, keys and database |
| Launch | Open app, complete setup, navigate all six MyAI Studio sections |
| Permissions | Grant microphone; confirm graceful denial path |
| Recorder | Record 2+ hours, pause/resume, markers, waveform, playback, backgrounding, call interruption, process kill/restart recovery, low storage stop |
| LLM | Download Gemma E2B with progress/checksum, load, stream, cancel, unload, CPU/GPU fallback, memory/thermal behaviour |
| Whisper | Download Base, transcribe known English and Swahili audio, verify timestamps and exports, cancellation, Tiny/Small comparison if used |
| Scanner | First-use resource download, crop/multipage/gallery import, PDF output, OCR accuracy |
| PDF | Generate/merge/split/compress, headers/footers/page numbers/watermark/template, inspect searchability |
| AI Writing | All listed tasks produce editable text and export |
| Modes | LOCAL works offline; ONLINE/AUTOMATIC never upload without explicit consent; cloud failure does not disable offline tools |
| OTA | Check-for-update respects `android-native-4`; incompatible OTA rejected; valid bundle applies and restarts |
| Storage/ABI | Device is arm64-v8a with sufficient RAM/storage; APK size and model storage acceptable |

## 12. Remaining limitations

1. No physical-device install, launch, logcat, benchmark or acceptance result is
   available from this environment.
2. The first two CI release builds failed at the native Gradle step. The exact
   errors were Kotlin metadata incompatibility, then a Java/Kotlin JVM target
   mismatch; both were fixed in configuration. No new signed APK or OTA manifest
   from this AI build is live until run `46190979790` completes successfully.
3. Searchable PDF text layer is not verified/implemented in the current
   `PdfDocument` generation path.
4. DOCX export is not implemented; no maintained native exporter was confirmed.
5. Whisper auto language selection currently reports `"auto"`; on-device language
   detection is not implemented. Explicit language selection is supported.
6. sherpa-onnx live ASR is deliberately not installed until benchmarked against
   Whisper.
7. E4B remains optional until E2B is benchmarked on target hardware.
8. FTS5 is unavailable in the current SQLite build; indexed `LIKE` fallback is
   active.
9. Scanner first-use download, real thermal/memory behaviour, model download
   resumability against Hugging Face, APK size and two-hour recording stability
   require device/network verification.
10. The Kotlin plugin bump to `2.4.21` is validated only by the CI/local build
    result recorded in sections 9–10, not by a device run.

No transaction, note, financial record, AI output, transcript or balance was
invented during implementation or testing.
