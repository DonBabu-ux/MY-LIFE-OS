# MyAI Studio implementation report

This report covers the in-place MyLifeOS intelligence upgrade and the follow-up
MyOffice expansion. It is a status record, not a claim of physical-device
acceptance. Items that require a phone are explicitly marked **PENDING USER
CONFIRMATION**.

## 1. Scope and preservation

The work was applied to the existing Android/React Native project. It did not
create a new app, database or signing identity.

| Item | Preserved value |
|---|---|
| Package/application ID | `com.mylifeos` |
| Signing identity | existing `app/android/app/debug.keystore`, SHA-256 `e4d011008b370b610c3783220a73da25109dd474bd0c653f6c3c067dd37a9aca` |
| Database | existing on-device SQLite; migrations `011_ai.ts` and `012_office.ts` are additive |
| Encryption/key storage | existing Keystore-backed scheme unchanged |
| OTA | existing GitHub-release bundle pipeline; runtime boundary `android-native-4` |
| Native version | `versionCode 4`, `versionName "1.3"` |
| Published release tag | `v0.1.0-release` |

Native code changed, so an APK install is required; a JavaScript-only OTA is not
sufficient for existing `android-native-3` builds. The currently published
`v0.1.0-release` assets are the green AI-fix build `cdb9b69`, not the later
MyOffice expansion.

## 2. Architecture delivered

### 2.1 TypeScript service layer

`app/src/services/ai/` remains the single orchestration boundary used by the UI:

- `types.ts` — provider interfaces, capabilities, device status and task types.
- `nativeBridge.ts` — adapters over `NativeModules.AiModule`, capability probing,
  event subscriptions and graceful unavailable fallbacks. It also exposes the
  native PDF page operations, OCR and bitmap editing adapters used by MyOffice.
- `modelManager.ts` — catalogue, on-demand download, progress, cancellation,
  checksum gate, delete/update/default selection, LLM backend preference and
  `LOCAL`/`ONLINE`/`AUTOMATIC` mode.
- `orchestrator.ts` — chunking, text tasks, transcription, lecture pipeline,
  recording lifecycle/recovery, PDF operations and AI job persistence.
- `aiPerformance.ts` — storage, battery, thermal and foreground policy.

`app/src/services/office/` adds document, spreadsheet, presentation, PDF, image,
translation, formula, chart, document-chat, import and workflow services. React
screens do not perform inference or direct SQLite access; they call these
services, which persist metadata through `db/repositories/aiRepositories.ts` and
`db/repositories/officeRepositories.ts`.

### 2.2 Native Android layer

`app/android/app/src/main/java/com/mylifeos/ai/`:

- `AiPackage.kt` / `AiModule.kt` — React Native package and bridge. Methods cover
  capabilities, storage/device status, download/delete/cancel, lazy LLM
  load/unload/stream/cancel, Whisper transcription, scanner, OCR, PDF generation,
  merge/split/compress, download-network preference, PDF text extraction/stamping/
  page operations/searchable text, and deterministic bitmap editing.
- `RecordingService.kt` — foreground service with 10-minute durable audio
  segments, `metadata.json`, markers, waveform levels, audio-focus handling,
  low-storage stop, `START_STICKY`, notification channel and boot recovery.
- `PdfEngine.kt` — ordinary PDF generation using Android `PdfDocument`, plus
  PDFBox-based merge, split, conservative re-save compression, text extraction,
  stamps, page reorder/delete/rotate and a text-layer overlay path.
- `ImageEngine.kt` — Android `Bitmap`/`Canvas` crop, rotation, resize, brightness,
  contrast and colour effects. No model is downloaded or loaded by this engine.

`MainApplication.kt` registers `AiPackage()`. `MainActivity.kt` forwards scanner
`onActivityResult`. The manifest declares microphone and foreground-service
permissions, the service and boot receiver.

### 2.3 Database

Migration `011_ai.ts` adds, without destructive statements:

`ai_models`, `ai_jobs`, `recordings`, `recording_segments`, `transcripts`,
`transcript_segments`, `documents`, `document_pages`, `generated_pdfs`,
`ai_summaries`, `study_materials`, `flashcards`, `model_preferences`.

Migration `012_office.ts` adds office metadata tables and columns for documents,
versions, folders, favourites, trash, PDF annotations/signatures, spreadsheet and
presentation metadata, embeddings, AI document jobs and translation jobs. No
legacy table is dropped and no existing record is rewritten.

Large binaries are never stored in SQLite. They live in app-private files under
`ai/models/`, `recordings/`, `scans/`, `pdf/`, `office/` and `images/` under
`DocumentDirectoryPath` / app files directory.

### 2.4 User interface

`app/src/features/myai/` implements six sections — Recorder, Scanner, AI
Assistant, PDF Studio, Study Centre and My Library — plus Model Manager. The UI
uses shared design-system primitives, progress/status components, a waveform,
editable text areas and native capability banners. Routes, deep links, bottom
tabs, `MoreHub` and feature exports are wired.

`app/src/features/office/` adds MyAI Office, MyFiles, Writer, PDF Studio, Sheets,
Slides, Slides Editor, Slides Presenter, MyImage, document viewer and document
chat screens. Office home opens no LLM.

## 3. Initialization and privacy behaviour

1. Existing Web Crypto compatibility and database bootstrap run first.
2. Migrations 011 and 012 create AI/office metadata tables.
3. `initAi()` seeds the published model catalogue **without downloading weights**,
   then rebuilds recording state from durable native metadata.
4. Capabilities are read from the installed native binary and cached. Missing or
   unsupported native features report unavailable instead of disabling the app.

Default mode is `LOCAL`. `ONLINE` requires an explicitly configured provider;
`AUTOMATIC` does not upload private recordings/documents without per-request
`allowCloudFallback`. No API credential is bundled in the APK. Cloud failure
cannot disable offline recording, transcription, scanning, OCR, PDF tools or
office generation.

Model downloads use Wi-Fi/Ethernet by default. Mobile data requires the persisted
explicit opt-in exposed by `setAllowMobileDownloads` in Model Manager; the native
download path enforces the preference rather than relying only on the UI.

## 4. Model catalogue and compatibility

All downloads are user-initiated, app-private, resumable where the server allows
`Range`, verified against the published SHA-256, and never silently bundled.
Only one model download runs at a time.

| Model | ID | Size | SHA-256 | Runtime status |
|---|---|---:|---|---|
| Gemma 4 E2B IT (default LLM) | `gemma-4-E2B-it-litertlm` | 2,588,147,712 B | `181938105e0eefd105961417e8da75903eacda102c4fce9ce90f50b97139a63c` | LiteRT-LM 0.19.1; runtime load/speed **PENDING DEVICE TEST** |
| Gemma 4 E4B IT (optional) | `gemma-4-E4B-it-litertlm` | 3,659,530,240 B | `0b2a8980ce155fd97673d8e820b4d29d9c7d99b8fa6806f425d969b145bd52e0` | Catalogued only; do not enable until E2B is benchmarked |
| Whisper Base (default ASR) | `whisper-base` | 147,951,465 B | `60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe` | whisper.cpp; file transcription, timestamps, CPU; accuracy **PENDING DEVICE TEST** |
| Whisper Tiny (optional) | `whisper-tiny` | 77,691,713 B | `be07e048e1e599ad46341c8d2a135645097a538221678b7acdd1b1919c6e1b21` | Catalogued as smaller/faster alternative |
| Whisper Small (optional) | `whisper-small` | 487,601,967 B | `1be3a9b2063867b937e64e2ec7483364a79917e157fa98c5d94b5c1fffea987b` | Catalogued as higher-accuracy alternative |

### Static and build audit already performed

- LiteRT-LM was downgraded from `0.20.0` to `0.19.1` because `0.20.0` contained
  Java 25 bytecode (`Unsupported class file major version 69`) that AGP R8 could
  not process on JDK 17. The Kotlin API used by `AiModule.kt` is unchanged; CI
  signed release build `46233396419` for `cdb9b69` passed with `0.19.1`.
- whisper.cpp AAR `1.0.0` contains `jni/arm64-v8a/libwhisper.so` and
  `libc++_shared.so`. Free build supports file transcription on arm64-v8a,
  API 24+; it does not provide streaming, VAD or diarization. Model release is in
  `finally`.
- ML Kit Document Scanner `16.0.0`: full mode, gallery import, JPEG + PDF result
  formats. Scanner resources download on first use through Play services.
- ML Kit Text Recognition v2 `16.0.1`: Latin model is bundled/offline; OCR is
  separate from the LLM and Whisper.
- PDFBox Android `2.0.27.0`: used for merge/split/compression, text extraction,
  stamps, page operations and the searchable overlay path.
- Kotlin plugin is pinned to `2.4.21`, with Java/Kotlin JVM targets aligned to 17
  and `react.internal.disableJavaVersionAlignment=true`.

Translation uses the already-installed local Gemma model through an explicit
prompt. ML Kit Translation, BRIA RMBG-2.0 and NLLB-200 are not shipped defaults;
Real-ESRGAN weights remain unresolved. Non-commercial or unresolved models are
not defaults and are not bundled.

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
- The MyOffice lecture workflow saves the original transcript plus eight
  requested study outputs as separate documents and records an AI document job.
  It does not invent missing lecture content.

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
- Searchable PDF text is implemented through a PDFBox text-layer overlay driven
  by native OCR text, not by the older Android `PdfDocument` drawing path. The
  overlay uses a base-14 font and degrades non-Latin glyphs; accuracy and visual
  fidelity are **PENDING DEVICE TEST**.
- Editable DOCX generation is implemented with the `docx` JS package for app
  data and templates. It is generation only, not a full DOCX parser or
  Word-compatible round-trip editor. Import is limited to simple DOCX→HTML via
  Mammoth with sanitisation.
- Visual signatures in the PDF studio are annotations drawn onto pages. They are
  **not cryptographic signatures** and are labelled as such in the UI/docs.

## 7. Performance safeguards

`aiPerformance.ts` and `AiModule.getDeviceStatus()` implement:

- free-storage gates: LLM 3 GiB, ASR 256 MiB, PDF 32 MiB;
- thermal status deferral at Android thermal status `>= 3`;
- battery-saver deferral;
- low-battery deferral at `<= 12%` when unplugged;
- heavy inference waits for the app to return to the foreground, with a 30-minute
  wait timeout and cancellation support;
- lazy model loading, streaming, explicit unload and job/session cancellation;
- no continuous background inference;
- Wi-Fi/Ethernet default for downloads, persisted mobile-data opt-in and native
  enforcement;
- model manager readiness banner showing that device benchmarks are pending.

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
| Workspace typechecks (shared, server, app) | PASS |
| ESLint app | PASS — 0 errors, 43 pre-existing warnings |
| Jest app suite | PASS — 19 suites, 82 tests |
| Migration tests | PASS — 6/6 at schema version 12 |
| Server build | PASS |
| Vite web build | PASS — non-fatal `PermissionsAndroid` and large-chunk warnings |
| Metro Android bundle (default config, symlinked node_modules resolved) | PASS |
| GitHub Actions signed release build `46233396419` (`cdb9b69`) | PASS — LiteRT-LM 0.19.1 fixed R8 Java 25 bytecode failure |
| Published `v0.1.0-release` assets | `MyLifeOS-release.apk` 195,779,234 B; `MyLifeOS-ota.bundle` 2,377,576 B; SHA-256 `cd33290a77b11704aec71ed28400438fef86574cf268e54943fd0e9ea91de293`, runtime `android-native-4` |
| MyOffice native Kotlin source compile | PASS — K2 2.4.21, JVM target 17, all five AI/native Kotlin files compiled with warnings only; see `docs/14-myoffice-implementation-report.md` |
| Full local Android release build | Not completed here: arm64 `aapt2` resource merge passed, but an AAR resource transform timed out in this phone environment; CI remains authoritative |
| APK install/launch/logcat | **PENDING USER CONFIRMATION** |

## 10. Build/release status

The native build history is:

| Run | Commit | Result |
|---|---|---|
| `46181142917` | `29f7609` | Failed: KGP 1.9 compiler against Kotlin 2.4 metadata |
| `46190434265` | `304c00a` | Failed: Java target 1.8 vs Kotlin JVM target 17 |
| `46190979790` | `d140492` | Superseded after JVM targets were aligned |
| `46233396419` | `cdb9b69` | **Success** after LiteRT-LM downgrade to 0.19.1 |

The published APK/OTA corresponds to `cdb9b69`. The later MyOffice expansion is
uncommitted on branch `myoffice-continuation`; no new signed APK, OTA asset or
release claim exists for it yet. CI must be green on that branch before
publishing new assets.

## 11. Physical-device acceptance matrix — PENDING USER CONFIRMATION

The agent has no `adb` or physical Android device access. None of the following
has been confirmed on hardware:

| Area | Required user verification |
|---|---|
| Install/upgrade | Install `versionCode 4` APK over existing app without uninstall, keeping data, keys and database |
| Launch | Open app, complete setup, navigate all MyAI and MyOffice sections |
| Permissions | Grant microphone; confirm graceful denial path |
| Recorder | Record 2+ hours, pause/resume, markers, waveform, playback, backgrounding, call interruption, process kill/restart recovery, low storage stop |
| LLM | Download Gemma E2B with progress/checksum, load, stream, cancel, unload, CPU/GPU fallback, memory/thermal behaviour |
| Whisper | Download Base, transcribe known English and Swahili audio, verify timestamps and exports, cancellation, Tiny/Small comparison if used |
| Scanner | First-use resource download, crop/multipage/gallery import, PDF output, OCR accuracy |
| PDF | Generate/merge/split/compress, headers/footers/page numbers/watermark/template, text extraction, stamp/searchable overlay, non-Latin glyphs |
| AI Writing | All listed tasks produce editable text and export |
| Office | DOCX/XLSX/PPTX generation opens in external apps; imports are lossy as documented; no full round-trip claim |
| Image | Crop/rotate/resize/colour edits output valid images; AI background removal/upscaling stay gated and unavailable |
| Modes | LOCAL works offline; ONLINE/AUTOMATIC never upload without explicit consent; cloud failure does not disable offline tools |
| Downloads | Wi-Fi default, mobile-data opt-in, checksum mismatch rejection, resume, delete, one-at-a-time enforcement |
| OTA | Check-for-update respects `android-native-4`; incompatible OTA rejected; valid bundle applies and restarts |
| Storage/ABI | Device is arm64-v8a with sufficient RAM/storage; APK size, model storage, thermal/RAM behaviour acceptable |

## 12. Remaining limitations

1. No physical-device install, launch, logcat, benchmark or acceptance result is
   available from this environment.
2. The currently published APK is the green AI-fix build; the MyOffice expansion
   has not been released.
3. Searchable PDF text overlay uses a base-14 font and is unverified for
   non-Latin scripts.
4. DOCX/XLSX/PPTX support is generation plus limited import, not full Microsoft
   Office parity or arbitrary round-trip editing.
5. PDF→Office conversion is not claimed as reliably available offline.
6. Whisper auto language selection currently reports `"auto"`; on-device language
   detection is not implemented. Explicit language selection is supported.
7. sherpa-onnx live ASR is deliberately not installed until benchmarked against
   Whisper.
8. E4B remains optional until E2B is benchmarked on target hardware.
9. FTS5 is unavailable in the current SQLite build; indexed `LIKE` fallback is
   active.
10. Scanner first-use download, real thermal/memory behaviour, model download
    resumability against Hugging Face, APK size and two-hour recording stability
    require device/network verification.
11. AI background removal, object removal, upscaling and restoration remain
    gated behind explicit model/licence/benchmark decisions.

No transaction, note, financial record, AI output, transcript or balance was
invented during implementation or testing.
