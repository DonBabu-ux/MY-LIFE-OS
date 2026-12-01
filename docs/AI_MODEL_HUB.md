# AI Model Hub & Hybrid Distribution

## Overview

MyLifeOS uses a three-tier AI architecture:

1. **Bundled engine** — `mylifeos-bundled-lite`, a deterministic on-device engine compiled into the app. No download, no network. Handles basic summarisation, rewriting/humanising, proofreading, outlining, explanation, study notes and keyword classification.
2. **Internally downloadable models** — verified model files downloaded into app-private storage through the Model Hub. Downloads resume with HTTP Range, are SHA-256 verified by the native downloader, and are only marked installed after verification and size checks pass.
3. **Online providers** — optional HTTPS backend-mediated providers. The app never stores provider API keys. Cloud processing requires provider configuration, user consent, and explicit per-request consent before private content is sent.

## Key modules

- `shared/src/entities/AiModel.ts` — shared contracts.
- `app/src/db/migrations/036_ai_model_hub.ts` — additive metadata tables.
- `app/src/services/ai/modelCatalog.ts` — trusted compiled catalogue.
- `app/src/services/ai/modelManifest.ts` — manifest/path/security validation.
- `app/src/services/ai/modelHubService.ts` — install/update/rollback/delete/benchmark.
- `app/src/services/ai/modelRouter.ts` — pure routing decision.
- `app/src/services/ai/resourceManager.ts` — RAM/storage/battery/thermal policy.
- `app/src/services/ai/bundledLiteEngine.ts` — offline fallback engine.
- `app/src/services/ai/cloudProviders.ts` — backend-mediated cloud provider config.
- `app/src/services/ai/aiTaskQueue.ts` — durable offline/retry queue.
- `app/src/services/ai/orchestrator.ts` — executes routed text tasks.
- `app/src/features/myai/screens/ModelHubScreen.tsx` — Model Hub UI.

## Runtime status

| Runtime | Status in this build | Notes |
|---|---|---|
| Bundled Lite | Available | Always present. |
| LiteRT-LM | Available when native module reports it | Used for Gemma `.litertlm` models. |
| whisper.cpp | Available when native module reports it | Used for Whisper GGML models. |
| ML Kit OCR/Scanner | Available when native module reports it | Document scan/OCR. |
| llama.cpp | Not compiled in this build | GGUF catalogue entries are visible but blocked until runtime is added. |
| ONNX Runtime | Not compiled in this build | ONNX catalogue entries are visible but blocked until runtime is added. |

## Security controls

- Trusted catalogue is compiled in; remote manifest digests must match compiled digests.
- Model IDs/versions/file names are validated before any file path is built.
- Native downloader verifies HTTPS source, size, and SHA-256.
- Partial/corrupted downloads are never marked installed.
- Cloud API keys are not embedded in the APK.
- Private content is never silently uploaded; per-request cloud consent is required.
- Existing SQLite migrations are additive only.

## Resource policy

- Advertised RAM is not treated as available RAM. `DeviceInfo.getTotalMemory()` and `getUsedMemory()` inform the app budget.
- Resource modes: Battery saver, Balanced (default), Performance.
- Heavy local inference is deferred on low battery, battery saver, high thermal state, or critically low storage.
- Idle loaded models are unloaded after a mode-specific timeout.

## Offline/data safety

- SQLite remains local source of truth.
- Original recordings/documents are preserved; AI outputs are stored separately.
- Failed/queued tasks keep original input and can be retried or switched to consented cloud.
- Queue is processed on startup/foreground; no background inference is started silently.

## Known limitations

- GGUF and ONNX catalogue entries require adding native runtimes before they can execute.
- `qwen2.5` / `smollm2` / `MiniLM` entries are therefore install-blocked by runtime availability in this build.
- Real device benchmarks are still required before recommending larger models.
- Cloud image generation and advanced provider routing require a configured secure backend.
