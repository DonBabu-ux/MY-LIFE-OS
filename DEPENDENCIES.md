# MyLifeOS dependency decisions

Reviewed 2026-11-29 for the MyOffice expansion. This is an engineering compliance record, not legal advice. No dependency is added unless its Android distribution path and licence are understood.

## Currently shipped native dependencies

| Dependency | Version | Licence | Use | Status |
| --- | --- | --- | --- | --- |
| LiteRT-LM (`com.google.ai.edge.litertlm:litertlm-android`) | 0.19.1 | Google proprietary SDK terms; model terms apply separately | Local Gemma runtime | Shipped; 0.20.0 failed AGP R8 with Java 25 bytecode; downloads are user-controlled |
| whisper.cpp maintained (`dev.ffmpegkit-maintained:whisper-android`) | 1.0.0 | Verify AAR and upstream notices before release | Offline transcription | Shipped; free build supports file transcription on arm64-v8a API 24+ |
| ML Kit Document Scanner (`play-services-mlkit-document-scanner`) | 16.0.0 | Google ML Kit terms | Document scanning | Shipped; first-use model download disclosed |
| ML Kit Text Recognition v2 (`com.google.mlkit:text-recognition`) | 16.0.1 | Google ML Kit terms | OCR | Shipped; Latin script bundled where available |
| PdfBox-Android (`com.tom-roush:pdfbox-android`) | 2.0.27.0 | Apache-2.0 | PDF read/write, merge, split, text extraction, forms basis | Shipped; selected PDF foundation |
| Kotlin coroutines Android | 1.9.0 | Apache-2.0 | Native async work | Shipped |
| op-sqlite | 15.x | MIT | Encrypted SQLite source of truth | Shipped |

## Office expansion decisions

### Selected for implementation

| Dependency / engine | Licence | Why selected | Honest scope |
| --- | --- | --- | --- |
| `docx` (JS) | MIT | Generates structured, editable DOCX from app data without a server | Generation only; not a DOCX parser or Word-compatible editor |
| Mammoth (JS) | BSD-2-Clause-style | Converts simple DOCX into HTML for display/import | One-way, lossy for complex documents; sanitize HTML before rendering |
| SheetJS CE (`xlsx`) | Apache-2.0 | Best React Native Android fit for XLSX/XLS/CSV data IO | CE does not calculate formulas; advanced styles/charts are Pro |
| `formulajs` | MIT | Clearly scoped helper functions for a whitelisted formula subset | Not an Excel engine: no cell graph, `=A1+B2` parser or recalculation |
| PptxGenJS | MIT | Generates genuinely editable PPTX from structured slide data | Creation only; no arbitrary PPTX round-trip editing |
| Native Android `Bitmap`/`Canvas` editor | Android platform | Deterministic crop, rotate, resize, brightness, contrast and colour effects | No AI/background removal; no model download; no external dependency |
| Local LLM prompt translation | Existing Gemma/LiteRT-LM runtime | User-requested translation through the installed local model only | No certified translation quality or language-coverage claim; not benchmarked per language |

### Investigated and rejected for in-app embedding

| Engine | Licence / constraint | Reason not selected |
| --- | --- | --- |
| ONLYOFFICE Document Server Community | AGPL-3.0; mobile web editors only in Enterprise/Developer commercial builds | Requires server/commercial licence; not offline-first/RN embeddable |
| Collabora Online / Collabora Office Android | MPL-2.0 core plus other notices; full application, not an AAR/SDK | Can be used as an external app via Android intent for high-fidelity editing, but not embedded in MyLifeOS |
| Apache POI | Apache-2.0; POI 6 needs Java 17; `java.awt` and XML issues on Android | Heavy for phone/RN; formula support good on JVM but impractical here |
| docx4j | Apache-2.0; modern versions target Java 11+/Jakarta JAXB | Porting effort, no maintained RN bridge |
| html-docx-js | MIT | Uses `altChunk`, unsupported by LibreOffice/Google Docs; poor portability |
| MuPDF / AndroidPdfViewer | AGPL-3.0-or-later or commercial; viewer is unsupported | Licence incompatible with closed distribution unless purchased |
| iText 7 | AGPL-3.0-or-later or commercial with licence key | Stricter terms; no need given pdfbox-android baseline |
| HyperFormula | GPLv3 or commercial | Strong formulas, but copyleft/commercial cost; defer until licence decision |
| xlsx-populate | MIT | No official RN support; no formula calculation; XLSX only |
| Real-ESRGAN official / ncnn ports | Code BSD-3; weight licence unresolved; community Android ports | Defer until specific model rights and device benchmarks are verified |
| BRIA RMBG-2.0 | CC BY-NC 4.0 / commercial agreement required | Non-commercial and 234–885 MB; cannot ship in this app |
| NLLB-200 distilled 600M | CC-BY-NC-4.0; research-only | ~2.46 GB, no official LiteRT artifact, non-commercial |

## Rules for adding a dependency

1. Verify commercial-use and redistribution rights, including model weights.
2. Verify Android API level, ABI, memory and APK size impact.
3. Prefer Apache-2.0/MIT/BSD licences for closed-source distribution.
4. Record attribution in `THIRD_PARTY_NOTICES.md` before merging.
5. Never bundle large model weights in the base APK; use user-controlled downloads.
6. Do not claim parity with Microsoft Word/Excel/PowerPoint unless the selected engine actually provides it.

## Sources

- ONLYOFFICE licensing and mobile integration: https://onlyoffice.com/license-faq , https://api.onlyoffice.com/docs/docs-api/get-started/how-it-works/mobile-integration
- Collabora Android/build/licensing: https://collaboraonline.github.io/post/build-code-android/ , https://www.collaboraonline.com/collabora-office-android-ios-credits/
- Apache POI: https://poi.apache.org/components/document/index.html , https://poi.apache.org/components/spreadsheet/eval.html
- SheetJS CE: https://docs.sheetjs.com/docs/demos/mobile/reactnative , https://docs.sheetjs.com/docs/csf/features/formulae
- PptxGenJS: https://github.com/gitbrent/PptxGenJS
- pdfbox-android: https://github.com/TomRoush/PdfBox-Android
- MediaPipe Image Segmenter: https://developers.google.com/edge/mediapipe/solutions/vision/image_segmenter
- ML Kit Translation: https://developers.google.com/ml-kit/language/translation/android
