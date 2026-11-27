/**
 * Shared types and display options for the Diary feature.
 *
 * Seed entries were removed: diary entries are loaded from SQLite by
 * hydrateDiary(). Only the UI-facing shapes and mood palette live here.
 */

export type MoodLevel = 1 | 2 | 3 | 4 | 5;

export interface MoodOption {
  level: MoodLevel;
  label: string;
  emoji: string;
  color: string;
}

export interface DiaryMedia {
  id: string;
  type: "image" | "video" | "voice";
  uri: string;
  /** thumbnail placeholder color */
  thumbColor: string;
  durationSec?: number; // for video/voice
  caption?: string;
}

export interface DiaryEntry {
  id: string;
  date: string; // YYYY-MM-DD
  title?: string;
  body: string;
  mood: MoodLevel;
  media: DiaryMedia[];
  tags: string[];
  isPrivate: boolean;
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Mood palette
// ---------------------------------------------------------------------------
export const MOODS: MoodOption[] = [
  { level: 1, label: "Awful",    emoji: "😞", color: "#EF5350" },
  { level: 2, label: "Bad",      emoji: "😕", color: "#FF8A65" },
  { level: 3, label: "Okay",     emoji: "😐", color: "#FFA726" },
  { level: 4, label: "Good",     emoji: "😊", color: "#66BB6A" },
  { level: 5, label: "Amazing",  emoji: "😄", color: "#42A5F5" },
];
