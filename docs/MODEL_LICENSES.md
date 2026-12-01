# MyLifeOS AI Model Licences

This file records the licence and distribution basis for every AI model exposed by the Model Hub.

## Policy

- Only models with a verifiable checksum and a licence that permits on-device use are listed as installable.
- The compiled catalogue in `app/src/services/ai/modelCatalog.ts` is the trust anchor. Remote manifests may only announce digests for already-trusted catalogue entries.
- No model is marked installed until the native downloader verifies the published SHA-256 and file size.
- Models with unclear, non-commercial or unresolved redistribution terms are **not** distributed by default.

## Bundled / Built-in

| Model | Developer | Licence | Commercial use | Notes |
|---|---|---|---|---|
| MyLifeOS Lite Engine | MyLifeOS | MyLifeOS application licence | Yes | Deterministic extractive/rule-based engine compiled into the app. No third-party weights. |

## Downloadable (verified catalogue)

| Model ID | Developer | Format | Runtime | Licence | Commercial use | Source | SHA-256 |
|---|---|---|---:|---|---|---|---|
| `gemma-4-E2B-it-litertlm` | Google | LiteRT-LM | LiteRT-LM | Gemma Terms of Use | Yes, per Gemma terms | Hugging Face `litert-community/gemma-4-E2B-it-litert-lm` | `181938105e0eefd105961417e8da75903eacda102c4fce9ce90f50b97139a63c` |
| `gemma-4-E4B-it-litertlm` | Google | LiteRT-LM | LiteRT-LM | Gemma Terms of Use | Yes, per Gemma terms | Hugging Face `litert-community/gemma-4-E4B-it-litert-lm` | `0b2a8980ce155fd97673d8e820b4d29d9c7d99b8fa6806f425d969b145bd52e0` |
| `whisper-tiny` | OpenAI / whisper.cpp | GGML | whisper.cpp | MIT | Yes | Hugging Face `ggerganov/whisper.cpp` | `be07e048e1e599ad46341c8d2a135645097a538221678b7acdd1b1919c6e1b21` |
| `whisper-base` | OpenAI / whisper.cpp | GGML | whisper.cpp | MIT | Yes | Hugging Face `ggerganov/whisper.cpp` | `60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe` |
| `whisper-small` | OpenAI / whisper.cpp | GGML | whisper.cpp | MIT | Yes | Hugging Face `ggerganov/whisper.cpp` | `1be3a9b2063867b937e64e2ec7483364a79917e157fa98c5d94b5c1fffea987b` |
| `qwen2.5-0.5b-instruct-q4_k_m` | Alibaba Qwen | GGUF | llama.cpp (optional) | Apache-2.0 | Yes | Hugging Face `Qwen/Qwen2.5-0.5B-Instruct-GGUF` | `74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db` |
| `qwen2.5-1.5b-instruct-q4_k_m` | Alibaba Qwen | GGUF | llama.cpp (optional) | Apache-2.0 | Yes | Hugging Face `Qwen/Qwen2.5-1.5B-Instruct-GGUF` | `6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e` |
| `smollm2-360m-instruct-q8_0` | Hugging Face | GGUF | llama.cpp (optional) | Apache-2.0 | Yes | Hugging Face `HuggingFaceTB/SmolLM2-360M-Instruct-GGUF` | `48ab3034d0dd401fbc721eb1df3217902fee7dab9078992d66431f09b7750201` |
| `all-minilm-l6-v2-int8` | Microsoft / Xenova | ONNX | ONNX Runtime (optional) | Apache-2.0 | Yes | Hugging Face `Xenova/all-MiniLM-L6-v2` | `afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1` |

## Not distributed by default

| Model | Reason |
|---|---|
| BRIA RMBG-2.0 | CC BY-NC 4.0; non-commercial restriction is incompatible with default commercial distribution. |
| NLLB-200 distilled | CC BY-NC 4.0 in the distributed artefact; non-commercial/research restriction. |
| Real-ESRGAN weights | Upstream weights/licensing/redistribution need an explicit verified decision before shipping. |

These may only be added after a separate licence decision, verified source, checksum pinning, and device benchmark.
