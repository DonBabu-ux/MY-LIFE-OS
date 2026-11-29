# MyLifeOS model licences and compatibility record

Reviewed 2026-11-29. Model weights are never bundled silently. Every large model is independently downloadable, checksum-verified and removable from the Model Manager.

## Models currently in the MyAI catalogue

| Model | Runtime | Size / checksum status | Licence status | Compatibility status |
| --- | --- | --- | --- | --- |
| Gemma 4 E2B Instruction Tuned | LiteRT-LM 0.19.1 | Exact SHA-256 recorded in `modelManager.ts`; ~2.59 GB | Google Gemma terms apply; review attribution/use restrictions before release | 0.20.0 was rejected because its Java 25 bytecode failed AGP R8; on-device speed/RAM still requires physical-device benchmark |
| Gemma 4 E4B (CPU) | LiteRT-LM | Exact SHA-256 recorded; ~3.66 GB | Google Gemma terms apply | Optional only after E2B benchmark; not a default download |
| Whisper Base multilingual | whisper.cpp maintained AAR | Exact SHA-256 recorded; ~148 MB | Model/code notices must be verified from the selected AAR before release; OpenAI Whisper lineage is MIT-style but AAR redistribution needs its own notice | Free build supports file transcription on arm64-v8a, API 24+; no streaming/VAD/diarization |
| Whisper Tiny / Small | whisper.cpp maintained AAR | Exact SHA-256 recorded | Same AAR/weight notice review required | Optional user downloads; English/Swahili accuracy must be benchmarked before claims |

## Office expansion model candidates

| Candidate | Purpose | Licence | Size / feasibility | Decision |
| --- | --- | --- | --- | --- |
| ML Kit Translation models | On-device translation | Google proprietary ML Kit terms; attribution required | ~30 MB per language through Google Play services | Evaluated and rejected for this build. Translation uses the already installed local Gemma model through an explicit prompt, with no extra model or attribution requirement. No certified language coverage is claimed. |
| NLLB-200 distilled 600M | Offline translation option | CC-BY-NC-4.0; research-only | ~2.46 GB; no official TFLite/LiteRT Android artefact; custom encoder-decoder and SentencePiece work | Do not ship by default. Only investigate after commercial licence and device benchmark. Never claim all 200 languages work. |
| MediaPipe Selfie Segmenter | Person/portrait background removal | Apache-2.0 code and LiteRT-community model cards | Small; device benchmark still required | Evaluated only, not implemented in this release. MyImage ships deterministic native bitmap edits and gates all AI image models behind an explicit decision. |
| BRIA RMBG-2.0 | General background removal | CC BY-NC 4.0; commercial agreement required | 234–885 MB depending quantisation; 1024×1024 input | Rejected for this closed/commercial app. |
| Real-ESRGAN | Image upscaling/restoration | Code BSD-3-Clause; pretrained weight licence unresolved | Community ncnn Android ports exist; high RAM/GPU; tiling needed | Deferred pending specific weight licence review and benchmarks. |
| MuPDF / iText | PDF engine (not a model) | AGPL or commercial | N/A | Rejected unless commercial licence purchased; pdfbox-android selected. |

## Rules

1. No model is downloaded unless the user explicitly requests it.
2. No large model is bundled in the base APK.
3. Wi-Fi is the default download network; mobile data requires explicit consent.
4. Model status shows version, size, checksum verification, runtime compatibility, memory requirement, last used and delete action.
5. Translation and image model limitations must be visible in the UI.
6. Visual signatures are annotations only; they are never presented as cryptographically verified digital certificates.
7. Document-chat answers must cite document name and page/chunk only when a retrieved passage actually exists. No fabricated citations.

## Sources

- Gemma: https://ai.google.dev/gemma/terms
- LiteRT-LM Android: https://ai.google.dev/edge/litert/android
- ML Kit Translation terms and languages: https://developers.google.com/ml-kit/language/translation/translation-terms.md.txt , https://developers.google.com/ml-kit/language/translation/translation-language-support.md.txt
- NLLB-200 distilled 600M: https://huggingface.co/facebook/nllb-200-distilled-600M/raw/main/README.md
- MediaPipe Image Segmenter: https://developers.google.com/edge/mediapipe/solutions/vision/image_segmenter
- BRIA RMBG-2.0: https://huggingface.co/briaai/RMBG-2.0/blob/main/README.md
- Real-ESRGAN: https://github.com/xinntao/Real-ESRGAN , https://github.com/xinntao/Real-ESRGAN/issues/677
