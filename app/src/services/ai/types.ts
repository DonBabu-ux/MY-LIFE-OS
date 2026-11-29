/*
 * MyLifeOS — Provider-independent AI interfaces
 * Original Author: Don Babu
 * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
 * Copyright (c) 2026 Don Babu.
 *
 * DO NOT remove or modify this copyright notice.
 */

import type {
  AiMode,
  AiTaskKind,
  PdfBlockInput,
  TranscriptionSegmentInput,
} from "@shared/entities/AiIntelligence";

export type { AiMode, AiTaskKind, PdfBlockInput, TranscriptionSegmentInput };

export interface AiAvailability {
  available: boolean;
  reason?: string;
  runtimeVersion?: string;
}

export interface AiCapabilities {
  llm: AiAvailability;
  asr: AiAvailability;
  recorder: AiAvailability;
  liveAsr: AiAvailability;
  ocr: AiAvailability;
  scanner: AiAvailability;
  pdf: AiAvailability;
  cloud: AiAvailability;
}

export interface StorageInfo {
  availableBytes: number;
  totalBytes: number;
}

export interface AiDeviceStatus {
  availableBytes: number | null;
  totalBytes: number | null;
  batteryLevel: number | null;
  isCharging: boolean | null;
  lowPowerMode: boolean | null;
  thermalStatus: number | null;
}

export interface GenerationOptions {
  jobId?: string;
  modelId?: string;
  maxTokens?: number;
  temperature?: number;
  signal?: { cancelled: boolean };
  onToken?: (token: string) => void;
}

export type TranscriptionSegment = TranscriptionSegmentInput;

export interface TranscriptionResult {
  text: string;
  segments: TranscriptionSegment[];
  language: string;
  engine: string;
}

export interface LanguageModelProvider {
  readonly id: string;
  readonly name: string;
  availability(): Promise<AiAvailability>;
  load(modelId: string, path: string, backend?: string): Promise<void>;
  stream(prompt: string, options: GenerationOptions): Promise<string>;
  cancel(jobId: string): Promise<void>;
  unload(): Promise<void>;
}

export interface SpeechRecognizerProvider {
  readonly id: string;
  readonly name: string;
  availability(): Promise<AiAvailability>;
  transcribe(
    filePath: string,
    options: {
      jobId?: string;
      modelPath?: string;
      language?: string;
      signal?: { cancelled: boolean };
      onProgress?: (value: number) => void;
    },
  ): Promise<TranscriptionResult>;
  cancel(jobId: string): Promise<void>;
}

export interface SpeechRecorderProvider {
  readonly id: string;
  availability(): Promise<AiAvailability>;
  start(recordingId: string, title: string, subject: string, quality: string): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  stop(): Promise<{ path: string; durationMs: number; sizeBytes: number }>;
  addMarker(label: string): Promise<void>;
}

export interface OcrProvider {
  readonly id: string;
  availability(): Promise<AiAvailability>;
  recognize(imagePath: string): Promise<string>;
}

export interface DocumentScannerProvider {
  readonly id: string;
  availability(): Promise<AiAvailability>;
  scan(options: { pageLimit?: number; galleryImport?: boolean }): Promise<{
    pages: Array<{ path: string }>;
    pdfPath?: string;
  }>;
}

export type PdfBlock = PdfBlockInput;

export interface PdfProvider {
  readonly id: string;
  availability(): Promise<AiAvailability>;
  generate(input: {
    title: string;
    blocks: PdfBlock[];
    template?: string;
    header?: string;
    footer?: string;
    watermark?: string;
  }): Promise<{ path: string; pageCount: number; sizeBytes: number }>;
  merge(paths: string[], outputPath: string): Promise<string>;
  split(path: string, ranges: Array<[number, number]>): Promise<string[]>;
  compress(path: string, outputPath: string): Promise<string>;
  extractText?(path: string): Promise<string[]>;
  stamp?(
    path: string,
    outputPath: string,
    stamps: Array<{ page: number; x: number; y: number; width: number; height: number; text: string; fontSize?: number }>,
  ): Promise<string>;
  pageCount?(path: string): Promise<number>;
  reorder?(path: string, outputPath: string, order: number[]): Promise<string>;
  deletePages?(path: string, outputPath: string, pages: number[]): Promise<string>;
  rotatePages?(path: string, outputPath: string, pages: number[], degrees: number): Promise<string>;
  makeSearchable?(path: string, outputPath: string, ocrPages: string[]): Promise<number>;
}

export interface CloudAiProvider {
  readonly id: string;
  availability(): Promise<AiAvailability>;
  generate(prompt: string, options: GenerationOptions): Promise<string>;
}

export class AiUnavailableError extends Error {
  readonly capability: keyof AiCapabilities | "model";

  constructor(capability: keyof AiCapabilities | "model", message: string) {
    super(message);
    this.name = "AiUnavailableError";
    this.capability = capability;
  }
}
