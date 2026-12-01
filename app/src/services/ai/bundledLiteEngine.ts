/*
 * MyLifeOS — Bundled deterministic engine
 * Original Author: Don Babu
 * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
 * Copyright (c) 2026 Don Babu.
 *
 * DO NOT remove or modify this copyright notice.
 *
 * This engine is the "bundled model" tier: it adds no APK download and no
 * network call. It is extractive and rule-based on purpose. It never invents
 * facts, never paraphrases legal text and never claims to be a generative
 * model. When a downloaded model is available the router prefers it.
 */

import type { AiTaskKind } from "@shared/entities/AiIntelligence";

export const BUNDLED_ENGINE_ID = "mylifeos-bundled-lite";
export const BUNDLED_ENGINE_LABEL = "MyLifeOS Lite";

const SUPPORTED: ReadonlySet<AiTaskKind> = new Set<AiTaskKind>([
  "summarize",
  "humanize",
  "rewrite",
  "simplify",
  "proofread",
  "outline",
  "explain",
  "study_notes",
  "write",
]);

export const supportsBundledTask = (task: AiTaskKind): boolean => SUPPORTED.has(task);

const STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "but", "by", "for", "from", "has",
  "have", "he", "her", "his", "i", "in", "is", "it", "its", "of", "on", "or",
  "she", "that", "the", "their", "them", "there", "these", "they", "this", "to",
  "was", "were", "will", "with", "you", "your", "we", "our", "not", "can",
]);

const WORDS = /[A-Za-z0-9']+/g;

export const splitSentences = (text: string): string[] =>
  (text.replace(/\s+/g, " ").match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? [])
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0);

const words = (text: string): string[] =>
  (text.toLowerCase().match(WORDS) ?? []).filter((word) => word.length > 2 && !STOP_WORDS.has(word));

const frequencies = (text: string): Map<string, number> => {
  const counts = new Map<string, number>();
  for (const word of words(text)) {
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return counts;
};

/**
 * Extractive scoring: term frequency, first-sentence bonus and length penalty.
 * Deterministic for identical input.
 */
export const rankSentences = (text: string, limit?: number): string[] => {
  const sentences = splitSentences(text);
  if (sentences.length <= 1) return sentences;
  const counts = frequencies(text);
  const scored = sentences.map((sentence, index) => {
    const tokens = words(sentence);
    const score = tokens.reduce((total, token) => total + (counts.get(token) ?? 0), 0);
    const normalised = score / Math.sqrt(Math.max(4, tokens.length));
    const positionBonus = index === 0 ? 1.35 : index < 3 ? 1.1 : 1;
    return { sentence, index, score: normalised * positionBonus };
  });
  const target = limit ?? Math.min(8, Math.max(2, Math.ceil(sentences.length * 0.3)));
  return scored
    .slice()
    .sort((left, right) => right.score - left.score)
    .slice(0, target)
    .sort((left, right) => left.index - right.index)
    .map((item) => item.sentence);
};

const tidy = (text: string): string =>
  text
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/([,.;:!?])(?=[A-Za-z])/g, "$1 ")
    .replace(/\b(\w+)\s+\1\b/gi, "$1")
    .replace(/(^|[.!?]\s+)([a-z])/g, (_match, prefix: string, letter: string) => `${prefix}${letter.toUpperCase()}`)
    .replace(/\bi\b/g, "I")
    .trim();

const ensureSentenceEnd = (text: string): string =>
  /[.!?]$/.test(text) ? text : `${text}.`;

const bulletise = (sentences: string[]): string =>
  sentences.map((sentence) => `- ${ensureSentenceEnd(sentence)}`).join("\n");

const definitions = (text: string): string[] =>
  splitSentences(text).filter((sentence) => /\b(is|are|means|refers to|defined as)\b/i.test(sentence));

export const generateBundled = (
  task: AiTaskKind,
  input: string,
  options: { onProgress?: (value: number) => void } = {},
): string => {
  if (!input.trim()) throw new Error("There is no text to process");
  if (!supportsBundledTask(task)) {
    throw new Error("The bundled engine cannot perform this task");
  }
  options.onProgress?.(10);

  const cleaned = tidy(input);
  let output: string;

  switch (task) {
    case "summarize": {
      output = rankSentences(cleaned).join(" ");
      break;
    }
    case "outline": {
      output = bulletise(rankSentences(cleaned, Math.min(10, splitSentences(cleaned).length)));
      break;
    }
    case "study_notes": {
      const points = rankSentences(cleaned, Math.min(10, Math.max(3, Math.ceil(splitSentences(cleaned).length * 0.35))));
      const defs = definitions(cleaned).slice(0, 6);
      output = [
        "Key points",
        bulletise(points),
        ...(defs.length > 0 ? ["", "Definitions from the source", bulletise(defs)] : []),
        "",
        "Review question",
        `What are the main ideas in this material? Answer using the key points above.`,
      ].join("\n");
      break;
    }
    case "explain": {
      output = [
        "In plain terms",
        rankSentences(cleaned, Math.min(5, splitSentences(cleaned).length)).join(" "),
        "",
        "The text states the points above directly; no outside facts were added.",
      ].join("\n");
      break;
    }
    case "proofread": {
      // Only mechanical fixes. Meaning, wording and order are preserved.
      output = cleaned;
      break;
    }
    case "write": {
      const lines = cleaned.split(/\n+/).map((line) => line.trim()).filter(Boolean);
      output = lines.length > 1 ? lines.join("\n\n") : cleaned;
      break;
    }
    case "humanize":
    case "rewrite":
    case "simplify":
    default: {
      output = cleaned;
      break;
    }
  }

  options.onProgress?.(100);
  return tidy(output).replace(/\.\s*$/, ".").trim();
};

export type BundledClassification = {
  label: "finance" | "work" | "study" | "personal" | "health" | "shopping" | "travel" | "other";
  confidence: number;
  matched: string[];
};

const CLASSIFICATION_TERMS: Record<Exclude<BundledClassification["label"], "other">, string[]> = {
  finance: ["budget", "invoice", "payment", "bank", "salary", "expense", "tax", "loan", "mpesa", "receipt", "balance"],
  work: ["meeting", "project", "deadline", "client", "office", "report", "team", "manager", "shift"],
  study: ["lecture", "exam", "revision", "chapter", "notes", "assignment", "course", "study", "teacher"],
  personal: ["family", "birthday", "home", "friend", "holiday", "diary", "personal"],
  health: ["doctor", "medicine", "clinic", "hospital", "dose", "appointment", "symptom", "health"],
  shopping: ["buy", "price", "cart", "shop", "store", "discount", "order", "delivery"],
  travel: ["flight", "ticket", "hotel", "trip", "journey", "visa", "booking", "airport"],
};

/** On-device text classification used for auto-tagging. No model required. */
export const classifyText = (text: string): BundledClassification => {
  const tokens = new Set(words(text));
  let best: BundledClassification = { label: "other", confidence: 0.3, matched: [] };
  for (const [label, terms] of Object.entries(CLASSIFICATION_TERMS) as Array<
    [Exclude<BundledClassification["label"], "other">, string[]]
  >) {
    const matched = terms.filter((term) => tokens.has(term));
    const confidence = Math.min(0.95, 0.35 + matched.length * 0.15);
    if (matched.length > best.matched.length) {
      best = { label, confidence, matched };
    }
  }
  return best;
};

export const bundledEngine = {
  id: BUNDLED_ENGINE_ID,
  label: BUNDLED_ENGINE_LABEL,
  supports: supportsBundledTask,
  generate: generateBundled,
  classify: classifyText,
};
