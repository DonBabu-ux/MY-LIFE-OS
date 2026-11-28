# MyAI Studio (`myai`)

MyAI Studio is the on-device intelligence layer of MyLifeOS. It adds lecture
recording, transcription, document scanning, AI writing, study material and PDF
generation without changing the existing package ID, SQLite database or signing
identity.

## Structure

- `app/src/features/myai/` — six sections: Recorder, Scanner, AI Assistant,
  PDF Studio, Study Centre and My Library, plus Model Manager.
- `app/src/services/ai/` — provider-independent orchestration, native bridge
  adapters, model manager and performance policy. React components call these
  services only; they never perform inference or touch SQLite directly.
- `app/src/db/migrations/011_ai.ts` — metadata tables for models, jobs,
  recordings, segments, transcripts, documents, PDFs, summaries, study
  materials, flashcards and preferences.
- `app/android/app/src/main/java/com/mylifeos/ai/` — native bridge, native PDF
  engine and durable foreground recording service.

## Initialization order

1. Web Crypto compatibility and the existing database bootstrap run first.
2. Migration 011 creates AI metadata tables without destructive statements.
3. `initAi` seeds the published model catalogue without downloading weights,
   then rebuilds recording state from durable metadata files.
4. Capabilities are read from the real native binary and cached. Missing native
   modules report unavailable features and never disable the rest of the app.

## Storage layout

All large binaries stay in Android app-private storage. SQLite stores metadata
and references only.

- `DocumentDirectoryPath/ai/models/<model-id>/` — downloaded model weights and
  `.part` resume files.
- `DocumentDirectoryPath/recordings/<recording-id>/` — audio segments and
  `metadata.json`.
- `DocumentDirectoryPath/scans/` — scanner page images and PDFs.
- `DocumentDirectoryPath/ai/pdfs/` — generated, merged, split and compressed
  PDFs.

## Privacy and hybrid modes

- Default mode is `LOCAL`. Cloud use requires an explicit per-request consent;
  automatic mode never falls back silently.
- No API secret is bundled in the APK.
- Private recordings, transcripts and documents are not uploaded.
- Transcription and language-model processing are separate operations.
- The original transcript is persisted before AI-generated notes and is never
  replaced by generated content.

## Performance policy

`aiPerformance.ts` reads battery level, charging state, power-save mode,
thermal status and free storage through `AiModule.getDeviceStatus`. Expensive
work is deferred when storage is insufficient, thermal status is severe, battery
saver is enabled, or the battery is low and unplugged. Heavy inference waits for
the app to return to the foreground; no large model runs continuously in the
background. Models are loaded lazily, cancellable and unloadable.

## Known boundaries

- sherpa-onnx live transcription is not installed until it is benchmarked
  against Whisper.
- E4B is catalogued as an optional upgrade; E2B is the default target.
- FTS5 activation remains impractical without changing the existing schema;
  the common search interface reports `fts5Available` and uses indexed `LIKE`
  fallback.
- Real RAM, thermal, token-speed, transcription-accuracy and two-hour recording
  results require physical-device verification.
