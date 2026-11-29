/**
 * Contacts UI models and neutral defaults.
 *
 * Records are parsed from contact_snapshots; this file keeps only the shapes,
 * labels and UI colors used by the screens.
 */

export interface ContactPhone {
  label: "mobile" | "work" | "home" | "other";
  number: string;
}

export interface ContactEmail {
  label: "personal" | "work" | "other";
  address: string;
}

export interface LinkedNote {
  id: string;
  title: string;
  date: string;
}

export interface LinkedDiaryEntry {
  id: string;
  title: string;
  date: string;
  mood: string;
}

export interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  avatarColor: string;
  phones: ContactPhone[];
  emails: ContactEmail[];
  organization?: string;
  jobTitle?: string;
  labels: string[];
  starred: boolean;
  notes?: string;
  linkedNotes: LinkedNote[];
  linkedDiaryEntries: LinkedDiaryEntry[];
}

export interface DuplicatePair {
  id: string;
  contactA: Contact;
  contactB: Contact;
  matchReason: string;
  matchScore: number; // e.g. 92 for 92%
}

export const CONTACT_AVATAR_COLORS = [
  "#6366F1",
  "#4F46E5",
  "#10B981",
  "#9A86E8",
  "#F59E0B",
  "#8B5CF6",
  "#06B6D4",
  "#0284C7",
  "#14B8A6",
  "#F43F5E",
] as const;

export const mockContacts: Contact[] = [];

export const mockDuplicatePairs: DuplicatePair[] = [];

export const ALL_CONTACT_LABELS = ["All", "VIP", "Work", "Family", "Friend", "Client"];
