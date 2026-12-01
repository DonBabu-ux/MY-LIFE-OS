/*
 * MyLifeOS — Verified model catalogue
 * Original Author: Don Babu
 * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
 * Copyright (c) 2026 Don Babu.
 *
 * DO NOT remove or modify this copyright notice.
 *
 * POLICY
 * - Every entry must point at a real, publicly reachable file whose SHA-256 is
 *   published by the host. Checksums below were read from the Hugging Face API
 *   (`lfs.oid`), not guessed.
 * - Every entry must have a licence that permits on-device use by end users.
 *   Models with non-commercial or unclear licences are intentionally absent.
 * - This catalogue ships inside the signed application bundle. Remote catalogue
 *   documents are never trusted on their own: see services/ai/modelManifest.ts.
 */

import type {
  AiModelDescriptor,
  AiModelKind,
  AiTaskId,
} from "@shared/entities/AiModel";

const MIT: AiModelDescriptor["license"] = {
  id: "MIT",
  name: "MIT License",
  url: "https://github.com/openai/whisper/blob/main/LICENSE",
  commercialUse: true,
  obligations: "Keep the copyright and permission notice with redistributed files.",
};

const APACHE_2: AiModelDescriptor["license"] = {
  id: "Apache-2.0",
  name: "Apache License 2.0",
  url: "https://www.apache.org/licenses/LICENSE-2.0",
  commercialUse: true,
  obligations: "Preserve notices and state any modified files.",
};

const GEMMA_TERMS: AiModelDescriptor["license"] = {
  id: "LicenseRef-Gemma-Terms",
  name: "Gemma Terms of Use",
  url: "https://ai.google.dev/gemma/terms",
  commercialUse: true,
  obligations:
    "Use and redistribution are subject to the Gemma Terms of Use and the Gemma Prohibited Use Policy.",
};

const MYLIFEOS_LICENSE: AiModelDescriptor["license"] = {
  id: "LicenseRef-MyLifeOS",
  name: "MyLifeOS Application Licence",
  url: "https://github.com/DonBabu-ux/MY-LIFE-OS",
  commercialUse: true,
  obligations: "Bundled with MyLifeOS. It contains no third-party model weights.",
};

const EMPTY_SHA256 =
  "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

const LLM_TASKS: AiTaskId[] = [
  "writer",
  "humanizer",
  "summarizer",
  "grammar",
  "translator",
  "document_summary",
  "pdf_assistant",
  "office_writer",
  "sheets_insights",
  "slides_builder",
  "study_assistant",
  "complex_reasoning",
];

export const AI_MODEL_CATALOG: readonly AiModelDescriptor[] = [
  {
    id: "mylifeos-bundled-lite",
    displayName: "MyLifeOS Lite Engine",
    developer: "MyLifeOS",
    version: "1.0.0",
    description:
      "A deterministic, zero-download engine built into the app. Extractive summaries, careful rewrites, proofreading, outlines and keyword classification keep core writing tools useful before any model is installed.",
    format: "builtin",
    runtimeId: "bundled",
    kind: "llm",
    license: MYLIFEOS_LICENSE,
    sourceUrl: "app://bundled/lite-engine",
    fileName: "builtin",
    sizeBytes: 0,
    checksumSha256: EMPTY_SHA256,
    minRamMb: 128,
    recommendedRamMb: 256,
    acceleration: "cpu",
    languages: ["English"],
    tasks: ["summarizer", "humanizer", "writer", "grammar", "office_writer", "study_assistant"],
    offlineCapable: true,
    bundled: true,
    recommended: false,
    qualityTier: 2,
    speedTier: 5,
    categories: ["Built-in", "Offline", "Writing"],
  },
  {
    id: "gemma-4-E2B-it-litertlm",
    displayName: "Gemma 4 E2B IT",
    developer: "Google",
    version: "1",
    description:
      "Balanced instruction-tuned language model for on-device writing, summarising and document questions. Uses the LiteRT-LM runtime that ships with the app.",
    format: "litertlm",
    runtimeId: "litert-lm",
    kind: "llm",
    license: GEMMA_TERMS,
    sourceUrl:
      "https://huggingface.co/litert-community/gemma-4-E2B-it-litert-lm/resolve/main/gemma-4-E2B-it.litertlm",
    fileName: "gemma-4-E2B-it.litertlm",
    sizeBytes: 2_588_147_712,
    checksumSha256:
      "181938105e0eefd105961417e8da75903eacda102c4fce9ce90f50b97139a63c",
    minRamMb: 4096,
    recommendedRamMb: 8192,
    acceleration: "gpu-optional",
    languages: ["Multilingual"],
    tasks: LLM_TASKS,
    offlineCapable: true,
    bundled: false,
    recommended: true,
    qualityTier: 4,
    speedTier: 3,
    categories: ["Writing", "Reasoning", "Offline"],
  },
  {
    id: "gemma-4-E4B-it-litertlm",
    displayName: "Gemma 4 E4B IT",
    developer: "Google",
    version: "1",
    description:
      "Larger Gemma variant for better writing quality. Recommended only after benchmarking the E2B model on the device.",
    format: "litertlm",
    runtimeId: "litert-lm",
    kind: "llm",
    license: GEMMA_TERMS,
    sourceUrl:
      "https://huggingface.co/litert-community/gemma-4-E4B-it-litert-lm/resolve/main/gemma-4-E4B-it.litertlm",
    fileName: "gemma-4-E4B-it.litertlm",
    sizeBytes: 3_659_530_240,
    checksumSha256:
      "0b2a8980ce155fd97673d8e820b4d29d9c7d99b8fa6806f425d969b145bd52e0",
    minRamMb: 6144,
    recommendedRamMb: 12288,
    acceleration: "gpu-preferred",
    languages: ["Multilingual"],
    tasks: LLM_TASKS,
    offlineCapable: true,
    bundled: false,
    recommended: false,
    qualityTier: 5,
    speedTier: 2,
    categories: ["Writing", "Reasoning", "Offline"],
  },
  {
    id: "whisper-tiny",
    displayName: "Whisper Tiny",
    developer: "OpenAI · whisper.cpp",
    version: "1",
    description:
      "Smallest Whisper model. Fast rough transcription for short voice notes; accuracy is limited on noisy lecture audio.",
    format: "ggml",
    runtimeId: "whisper-cpp",
    kind: "asr",
    license: MIT,
    sourceUrl: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-tiny.bin",
    fileName: "ggml-tiny.bin",
    sizeBytes: 77_691_713,
    checksumSha256:
      "be07e048e1e599ad46341c8d2a135645097a538221678b7acdd1b1919c6e1b21",
    minRamMb: 512,
    recommendedRamMb: 1024,
    acceleration: "cpu",
    languages: ["Multilingual"],
    tasks: ["transcription", "voice_notes"],
    offlineCapable: true,
    bundled: false,
    recommended: false,
    qualityTier: 2,
    speedTier: 5,
    categories: ["Speech", "Offline"],
  },
  {
    id: "whisper-base",
    displayName: "Whisper Base",
    developer: "OpenAI · whisper.cpp",
    version: "1",
    description:
      "Recommended balance of speed and accuracy for lecture and voice-note transcription on a phone.",
    format: "ggml",
    runtimeId: "whisper-cpp",
    kind: "asr",
    license: MIT,
    sourceUrl: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.bin",
    fileName: "ggml-base.bin",
    sizeBytes: 147_951_465,
    checksumSha256:
      "60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe",
    minRamMb: 1024,
    recommendedRamMb: 2048,
    acceleration: "cpu",
    languages: ["Multilingual"],
    tasks: ["transcription", "voice_notes"],
    offlineCapable: true,
    bundled: false,
    recommended: true,
    qualityTier: 3,
    speedTier: 4,
    categories: ["Speech", "Offline"],
  },
  {
    id: "whisper-small",
    displayName: "Whisper Small",
    developer: "OpenAI · whisper.cpp",
    version: "1",
    description:
      "More accurate transcription for long recordings. Slower and needs a device with at least 2 GB free RAM.",
    format: "ggml",
    runtimeId: "whisper-cpp",
    kind: "asr",
    license: MIT,
    sourceUrl: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin",
    fileName: "ggml-small.bin",
    sizeBytes: 487_601_967,
    checksumSha256:
      "1be3a9b2063867b937e64e2ec7483364a79917e157fa98c5d94b5c1fffea987b",
    minRamMb: 2048,
    recommendedRamMb: 4096,
    acceleration: "cpu",
    languages: ["Multilingual"],
    tasks: ["transcription", "voice_notes"],
    offlineCapable: true,
    bundled: false,
    recommended: false,
    qualityTier: 4,
    speedTier: 2,
    categories: ["Speech", "Offline"],
  },
  {
    id: "qwen2.5-0.5b-instruct-q4_k_m",
    displayName: "Qwen2.5 0.5B Instruct (Q4)",
    developer: "Alibaba Qwen",
    version: "2.5",
    description:
      "Very small GGUF assistant for fast drafts and short summaries on modest phones. Requires the optional llama.cpp runtime, which is not part of this build.",
    format: "gguf",
    runtimeId: "llama-cpp",
    kind: "llm",
    license: APACHE_2,
    sourceUrl:
      "https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/qwen2.5-0.5b-instruct-q4_k_m.gguf",
    fileName: "qwen2.5-0.5b-instruct-q4_k_m.gguf",
    sizeBytes: 491_400_032,
    checksumSha256:
      "74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db",
    minRamMb: 2048,
    recommendedRamMb: 3072,
    acceleration: "cpu",
    languages: ["Multilingual"],
    tasks: LLM_TASKS,
    offlineCapable: true,
    bundled: false,
    recommended: false,
    qualityTier: 3,
    speedTier: 5,
    categories: ["Writing", "Offline"],
  },
  {
    id: "qwen2.5-1.5b-instruct-q4_k_m",
    displayName: "Qwen2.5 1.5B Instruct (Q4)",
    developer: "Alibaba Qwen",
    version: "2.5",
    description:
      "Mid-size GGUF assistant with better reasoning than the 0.5B model. Requires the optional llama.cpp runtime, which is not part of this build.",
    format: "gguf",
    runtimeId: "llama-cpp",
    kind: "llm",
    license: APACHE_2,
    sourceUrl:
      "https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf",
    fileName: "qwen2.5-1.5b-instruct-q4_k_m.gguf",
    sizeBytes: 1_117_320_736,
    checksumSha256:
      "6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e",
    minRamMb: 3072,
    recommendedRamMb: 4096,
    acceleration: "cpu",
    languages: ["Multilingual"],
    tasks: LLM_TASKS,
    offlineCapable: true,
    bundled: false,
    recommended: false,
    qualityTier: 4,
    speedTier: 3,
    categories: ["Writing", "Reasoning", "Offline"],
  },
  {
    id: "smollm2-360m-instruct-q8_0",
    displayName: "SmolLM2 360M Instruct (Q8)",
    developer: "Hugging Face",
    version: "2",
    description:
      "Compact GGUF model for quick classifications and short rewrites. Requires the optional llama.cpp runtime, which is not part of this build.",
    format: "gguf",
    runtimeId: "llama-cpp",
    kind: "llm",
    license: APACHE_2,
    sourceUrl:
      "https://huggingface.co/HuggingFaceTB/SmolLM2-360M-Instruct-GGUF/resolve/main/smollm2-360m-instruct-q8_0.gguf",
    fileName: "smollm2-360m-instruct-q8_0.gguf",
    sizeBytes: 386_404_992,
    checksumSha256:
      "48ab3034d0dd401fbc721eb1df3217902fee7dab9078992d66431f09b7750201",
    minRamMb: 1536,
    recommendedRamMb: 2048,
    acceleration: "cpu",
    languages: ["English"],
    tasks: LLM_TASKS,
    offlineCapable: true,
    bundled: false,
    recommended: false,
    qualityTier: 2,
    speedTier: 5,
    categories: ["Writing", "Offline"],
  },
  {
    id: "all-minilm-l6-v2-int8",
    displayName: "MiniLM L6 v2 (INT8)",
    developer: "Microsoft · Xenova",
    version: "1",
    description:
      "Small sentence-embedding model for local document search and retrieval. Requires the optional ONNX Runtime, which is not part of this build.",
    format: "onnx",
    runtimeId: "onnx",
    kind: "embedding",
    license: APACHE_2,
    sourceUrl:
      "https://huggingface.co/Xenova/all-MiniLM-L6-v2/resolve/main/onnx/model_quantized.onnx",
    fileName: "model_quantized.onnx",
    sizeBytes: 22_972_370,
    checksumSha256:
      "afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1",
    minRamMb: 512,
    recommendedRamMb: 1024,
    acceleration: "cpu",
    languages: ["English"],
    tasks: ["document_summary", "pdf_assistant"],
    offlineCapable: true,
    bundled: false,
    recommended: false,
    qualityTier: 3,
    speedTier: 4,
    categories: ["Embeddings", "Offline"],
  },
];

export const CATALOG_BY_ID: ReadonlyMap<string, AiModelDescriptor> = new Map(
  AI_MODEL_CATALOG.map((entry) => [entry.id, entry]),
);

export const getCatalogEntry = (modelId: string): AiModelDescriptor | null =>
  CATALOG_BY_ID.get(modelId) ?? null;

/** Runtime that must be compiled into the APK before a model can execute. */
export const RUNTIME_LABELS: Record<string, string> = {
  bundled: "Built-in engine",
  "litert-lm": "LiteRT-LM",
  "llama-cpp": "llama.cpp (optional)",
  "whisper-cpp": "whisper.cpp",
  onnx: "ONNX Runtime (optional)",
  mlkit: "ML Kit",
};

export const TASK_CAPABILITY: Record<AiTaskId, AiModelKind> = {
  writer: "llm",
  humanizer: "llm",
  summarizer: "llm",
  grammar: "llm",
  translator: "llm",
  transcription: "asr",
  voice_notes: "asr",
  document_scan: "ocr",
  document_summary: "llm",
  pdf_assistant: "llm",
  office_writer: "llm",
  sheets_insights: "llm",
  slides_builder: "llm",
  image_generation: "llm",
  study_assistant: "llm",
  complex_reasoning: "llm",
};

export const TASK_LABELS: Record<AiTaskId, string> = {
  writer: "AI Writer",
  humanizer: "Text Humanizer",
  summarizer: "Summariser",
  grammar: "Grammar Assistant",
  translator: "Translation",
  transcription: "Lecture Transcription",
  voice_notes: "Voice Notes",
  document_scan: "Document Scanner",
  document_summary: "Document Summary",
  pdf_assistant: "PDF Assistant",
  office_writer: "MyOffice Writer",
  sheets_insights: "MySheets Insights",
  slides_builder: "MySlides Builder",
  image_generation: "Image Processing",
  study_assistant: "Study Assistant",
  complex_reasoning: "Complex Reasoning",
};

export const CATEGORY_ORDER = [
  "All",
  "Built-in",
  "Writing",
  "Reasoning",
  "Speech",
  "Embeddings",
  "Offline",
];
