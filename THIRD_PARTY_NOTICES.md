# Third-party notices

This file records attribution required by the licences of dependencies and models used or evaluated by MyLifeOS. It is not legal advice. Keep it updated before every release.

## Apache License 2.0 components

- **PdfBox-Android** — https://github.com/TomRoush/PdfBox-Android — Apache-2.0. Used for PDF creation, merging, splitting, text extraction and form groundwork.
- **SheetJS CE (`xlsx`)** — https://git.sheetjs.com/SheetJS/sheetjs — Apache-2.0. Used for XLSX/XLS/CSV data import and export. Formula calculation is not provided by CE.
- **Kotlin coroutines** — https://github.com/Kotlin/kotlinx.coroutines — Apache-2.0.
- **Apache POI** (investigated, not embedded) — https://poi.apache.org/ — Apache-2.0.
- **docx4j** (investigated, not embedded) — https://github.com/plutext/docx4j — Apache-2.0.

## MIT components

- **`docx`** — https://github.com/dolanmiu/docx — MIT. Used for structured DOCX generation.
- **PptxGenJS** — https://github.com/gitbrent/PptxGenJS — MIT. Used for PPTX generation.
- **formulajs** — https://formulajs.info/ — MIT. Used only for an explicit whitelist of spreadsheet-style functions; not an Excel calculation engine.
- **op-sqlite** — https://github.com/OP-Engineering/op-sqlite — MIT. Encrypted SQLite storage.

## BSD / similar components

- **Mammoth** — https://github.com/mwilliamson/mammoth.js — BSD 2-Clause-style. Used for lossy DOCX-to-HTML import. HTML is sanitized before display.
- **Real-ESRGAN code** (evaluated, not shipped) — https://github.com/xinntao/Real-ESRGAN — BSD-3-Clause. Pretrained weight licence is unresolved, so weights are not shipped.

## Google / proprietary SDK terms

- **LiteRT-LM** — https://ai.google.dev/edge/litert/android — Google SDK terms. Runtime for downloadable Gemma models.
- **ML Kit Document Scanner and Text Recognition v2** — https://developers.google.com/ml-kit/terms — Google ML Kit terms. Scanner resources download on first use; the Latin OCR model is bundled.
- **ML Kit Translation** (evaluated, not shipped) — https://developers.google.com/ml-kit/terms — Google ML Kit terms. Translation in this build uses the installed local LLM instead, so no translation model attribution is rendered.
- **Gemma models** — https://ai.google.dev/gemma/terms — Google Gemma terms. Downloaded only by explicit user action.
- **MediaPipe Tasks Vision / Selfie Segmentation** (evaluated, not shipped) — https://developers.google.com/edge/mediapipe/solutions/vision/image_segmenter — Apache-2.0 code with separate model terms.

## MPL / GPL / commercial engines evaluated but not embedded

- **Collabora Online / Collabora Office Android** — https://www.collaboraonline.com/ — MPL-2.0 and other notices. Not embedded; may be offered as an external Android app handoff for high-fidelity editing.
- **ONLYOFFICE Document Server** — https://onlyoffice.com/license-faq — AGPL-3.0 Community / commercial Enterprise. Not embedded.
- **MuPDF** — https://mupdf.com/ — AGPL-3.0-or-later or commercial. Not embedded.
- **iText 7** — https://itextpdf.com/ — AGPL-3.0-or-later or commercial. Not embedded.
- **HyperFormula** — https://handsontable.com/docs/hyperformula/guide/licensing — GPLv3 or commercial. Not embedded.

## Non-commercial models evaluated but not shipped

- **BRIA RMBG-2.0** — https://huggingface.co/briaai/RMBG-2.0 — CC BY-NC 4.0 / commercial agreement required. Not shipped.
- **NLLB-200 distilled 600M** — https://huggingface.co/facebook/nllb-200-distilled-600M — CC BY-NC 4.0, research-only. Not shipped.

## Existing application credits

MyLifeOS remains an original application by Don Babu. No WPS Office source code, branding, icons or interface artwork were copied. The office expansion uses original MyLifeOS UI and architecture.

## Release checklist

Before each release:

1. Confirm every shipped dependency version matches this notice.
2. Confirm every model URL, checksum and licence is recorded in `MODEL_LICENSES.md`.
3. Confirm no unshipped ML Kit Translation or MediaPipe attribution claim is made.
4. Confirm no AGPL/non-commercial asset entered the APK or OTA bundle.
