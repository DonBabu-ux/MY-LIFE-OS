/**
 * Local-only contacts data access.
 *
 * Core fields come from contact_snapshots. Fields that have no column in that
 * table are kept in a namespaced settings JSON map, and duplicate candidates
 * are derived from the real loaded records instead of being fabricated.
 */

import { contactRepository } from "../../../db/repositories/contactRepository";
import { settingsRepository } from "../../../db/repositories/settingsRepository";
import type { ContactSnapshotRow } from "../../../db/types";
import {
  CONTACT_AVATAR_COLORS,
  type Contact,
  type ContactEmail,
  type ContactPhone,
  type DuplicatePair,
  type LinkedDiaryEntry,
  type LinkedNote,
} from "../mock";

const METADATA_KEY = "contacts.metadata";
const DISMISSED_DUPLICATES_KEY = "contacts.dismissedDuplicates";
const SEARCH_LIMIT = 1000;
const PHONE_LABELS = new Set(["mobile", "work", "home", "other"]);
const EMAIL_LABELS = new Set(["personal", "work", "other"]);

interface ContactMetadata {
  avatarColor?: string;
  organization?: string;
  jobTitle?: string;
  starred?: boolean;
  notes?: string;
  linkedNotes?: LinkedNote[];
  linkedDiaryEntries?: LinkedDiaryEntry[];
}

export interface ContactsHydratedData {
  contacts: Contact[];
  duplicatePairs: DuplicatePair[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const parseJsonArray = (raw: unknown): unknown[] => {
  if (typeof raw !== "string" || !raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const parsePhones = (raw: unknown): ContactPhone[] =>
  parseJsonArray(raw)
    .map((value): ContactPhone | null => {
      if (!isRecord(value)) return null;
      const number = typeof value.number === "string" ? value.number.trim() : "";
      if (!number) return null;
      const label =
        typeof value.label === "string" && PHONE_LABELS.has(value.label)
          ? (value.label as ContactPhone["label"])
          : "other";
      return { label, number };
    })
    .filter((phone): phone is ContactPhone => phone !== null);

const parseEmails = (raw: unknown): ContactEmail[] =>
  parseJsonArray(raw)
    .map((value): ContactEmail | null => {
      if (!isRecord(value)) return null;
      const address = typeof value.address === "string" ? value.address.trim() : "";
      if (!address) return null;
      const label =
        typeof value.label === "string" && EMAIL_LABELS.has(value.label)
          ? (value.label as ContactEmail["label"])
          : "other";
      return { label, address };
    })
    .filter((email): email is ContactEmail => email !== null);

const parseLabels = (raw: unknown): string[] =>
  parseJsonArray(raw)
    .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
    .map((value) => value.trim());

const parseLinkedNotes = (value: unknown): LinkedNote[] => {
  if (!Array.isArray(value)) return [];
  return value
    .map((item): LinkedNote | null => {
      if (!isRecord(item)) return null;
      const id = typeof item.id === "string" ? item.id : "";
      const title = typeof item.title === "string" ? item.title : "";
      const date = typeof item.date === "string" ? item.date : "";
      return id && title && date ? { id, title, date } : null;
    })
    .filter((note): note is LinkedNote => note !== null);
};

const parseLinkedDiaryEntries = (value: unknown): LinkedDiaryEntry[] => {
  if (!Array.isArray(value)) return [];
  return value
    .map((item): LinkedDiaryEntry | null => {
      if (!isRecord(item)) return null;
      const id = typeof item.id === "string" ? item.id : "";
      const title = typeof item.title === "string" ? item.title : "";
      const date = typeof item.date === "string" ? item.date : "";
      const mood = typeof item.mood === "string" ? item.mood : "";
      return id && title && date && mood ? { id, title, date, mood } : null;
    })
    .filter((entry): entry is LinkedDiaryEntry => entry !== null);
};

const parseMetadata = (value: unknown): ContactMetadata => {
  if (!isRecord(value)) return {};
  const metadata: ContactMetadata = {};
  if (typeof value.avatarColor === "string" && value.avatarColor) {
    metadata.avatarColor = value.avatarColor;
  }
  if (typeof value.organization === "string" && value.organization) {
    metadata.organization = value.organization;
  }
  if (typeof value.jobTitle === "string" && value.jobTitle) {
    metadata.jobTitle = value.jobTitle;
  }
  if (typeof value.notes === "string" && value.notes) {
    metadata.notes = value.notes;
  }
  metadata.starred = value.starred === true;
  metadata.linkedNotes = parseLinkedNotes(value.linkedNotes);
  metadata.linkedDiaryEntries = parseLinkedDiaryEntries(value.linkedDiaryEntries);
  return metadata;
};

const loadMetadataMap = (): Record<string, ContactMetadata> => {
  try {
    const raw = settingsRepository.getJson<unknown>(METADATA_KEY, {});
    if (!isRecord(raw)) return {};
    const map: Record<string, ContactMetadata> = {};
    for (const [id, value] of Object.entries(raw)) {
      if (id) map[id] = parseMetadata(value);
    }
    return map;
  } catch {
    return {};
  }
};

const persistMetadataMap = (map: Record<string, ContactMetadata>): void => {
  try {
    settingsRepository.setJson(METADATA_KEY, map);
  } catch {
    // Storage may not be open yet; keep the in-memory value as a fallback.
  }
};

const avatarColorForId = (id: string): string => {
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) {
    hash = (hash * 31 + id.charCodeAt(index)) | 0;
  }
  const paletteIndex = Math.abs(hash) % CONTACT_AVATAR_COLORS.length;
  return CONTACT_AVATAR_COLORS[paletteIndex] ?? CONTACT_AVATAR_COLORS[0];
};

const rowToContact = (
  row: ContactSnapshotRow,
  metadataMap: Record<string, ContactMetadata>,
): Contact | null => {
  const contactId =
    typeof row.contact_id === "string" && row.contact_id.trim()
      ? row.contact_id.trim()
      : typeof row.id === "string" && row.id
        ? row.id
        : "";
  const displayName = typeof row.display_name === "string" ? row.display_name.trim() : "";
  if (!contactId || !displayName) return null;

  const nameParts = displayName.split(/\s+/).filter(Boolean);
  const firstName = nameParts.shift() ?? "";
  const lastName = nameParts.join(" ");
  const metadata = metadataMap[contactId] ?? {};

  return {
    id: contactId,
    firstName,
    lastName,
    avatarColor: metadata.avatarColor ?? avatarColorForId(contactId),
    phones: parsePhones(row.phones_json),
    emails: parseEmails(row.emails_json),
    organization: metadata.organization,
    jobTitle: metadata.jobTitle,
    labels: parseLabels(row.labels_json),
    starred: metadata.starred === true,
    notes: metadata.notes,
    linkedNotes: metadata.linkedNotes ?? [],
    linkedDiaryEntries: metadata.linkedDiaryEntries ?? [],
  };
};

const toRowData = (
  contact: Contact,
  now: string,
): Partial<ContactSnapshotRow> => ({
  contact_id: contact.id,
  display_name: `${contact.firstName} ${contact.lastName}`.trim(),
  phones_json: JSON.stringify(contact.phones),
  emails_json: JSON.stringify(contact.emails),
  labels_json: JSON.stringify(contact.labels),
  last_seen_at: now,
});

const findContactRow = (contactId: string): ContactSnapshotRow | null => {
  try {
    const rows = contactRepository.search("", SEARCH_LIMIT);
    return rows.find((row) => row.contact_id === contactId || row.id === contactId) ?? null;
  } catch {
    return null;
  }
};

export const saveContact = (contact: Contact): void => {
  try {
    const rowData = toRowData(contact, new Date().toISOString());
    const existing = findContactRow(contact.id);
    if (existing) {
      contactRepository.update(existing.id, rowData);
    } else {
      contactRepository.create({ ...rowData, id: contact.id });
    }
  } catch {
    // Device data may be unavailable; keep the in-memory value as a fallback.
  }

  const metadataMap = loadMetadataMap();
  metadataMap[contact.id] = {
    avatarColor: contact.avatarColor,
    organization: contact.organization,
    jobTitle: contact.jobTitle,
    starred: contact.starred,
    notes: contact.notes,
    linkedNotes: contact.linkedNotes,
    linkedDiaryEntries: contact.linkedDiaryEntries,
  };
  persistMetadataMap(metadataMap);
};

export const deleteContactData = (contactId: string): void => {
  try {
    const row = findContactRow(contactId);
    if (row) contactRepository.hardDelete(row.id);
  } catch {
    // Device data may be unavailable; keep the in-memory value as a fallback.
  }

  const metadataMap = loadMetadataMap();
  delete metadataMap[contactId];
  persistMetadataMap(metadataMap);
};

const loadDismissedPairIds = (): string[] => {
  try {
    const raw = settingsRepository.getJson<unknown>(DISMISSED_DUPLICATES_KEY, []);
    if (!Array.isArray(raw)) return [];
    return raw.filter((value): value is string => typeof value === "string");
  } catch {
    return [];
  }
};

const persistDismissedPairIds = (ids: string[]): void => {
  try {
    settingsRepository.setJson(DISMISSED_DUPLICATES_KEY, ids);
  } catch {
    // Storage may not be open yet; keep the in-memory value as a fallback.
  }
};

export const dismissDuplicatePair = (pairId: string): void => {
  const ids = loadDismissedPairIds();
  if (!ids.includes(pairId)) ids.push(pairId);
  persistDismissedPairIds(ids);
};

const normalizePhone = (value: string): string => {
  const digits = value.replace(/\D/g, "");
  return digits.length >= 7 ? digits.slice(-9) : "";
};

const normalizeEmail = (value: string): string => value.trim().toLowerCase();

const normalizeName = (contact: Contact): string =>
  `${contact.firstName} ${contact.lastName}`.trim().replace(/\s+/g, " ").toLowerCase();

const buildDuplicatePairs = (
  contacts: Contact[],
  dismissedIds: string[],
): DuplicatePair[] => {
  const dismissed = new Set(dismissedIds);
  const pairs: DuplicatePair[] = [];

  for (let firstIndex = 0; firstIndex < contacts.length; firstIndex += 1) {
    for (let secondIndex = firstIndex + 1; secondIndex < contacts.length; secondIndex += 1) {
      const contactA = contacts[firstIndex];
      const contactB = contacts[secondIndex];
      if (!contactA || !contactB || contactA.id === contactB.id) continue;

      const reasons: string[] = [];
      let score = 0;

      const sharedPhone = contactA.phones
        .map((phone) => normalizePhone(phone.number))
        .find((number) => number && contactB.phones.some((phone) => normalizePhone(phone.number) === number));
      if (sharedPhone) {
        reasons.push("Matching phone number");
        score += 60;
      }

      const sharedEmail = contactA.emails
        .map((email) => normalizeEmail(email.address))
        .find((address) => address && contactB.emails.some((email) => normalizeEmail(email.address) === address));
      if (sharedEmail) {
        reasons.push("Matching email address");
        score += 50;
      }

      const nameA = normalizeName(contactA);
      if (nameA && nameA === normalizeName(contactB)) {
        reasons.push("Matching display name");
        score += 25;
      }

      if (score === 0) continue;

      const pairId = `dup_${[contactA.id, contactB.id].sort().join("__")}`;
      if (dismissed.has(pairId)) continue;

      pairs.push({
        id: pairId,
        contactA,
        contactB,
        matchReason: reasons.join(" and "),
        matchScore: Math.min(99, score),
      });
    }
  }

  return pairs.sort((a, b) => b.matchScore - a.matchScore);
};

export const detectDuplicatePairs = (contacts: Contact[]): DuplicatePair[] =>
  buildDuplicatePairs(contacts, loadDismissedPairIds());

export const hydrateContactsData = (): ContactsHydratedData => {
  let rows: ContactSnapshotRow[] = [];
  try {
    const result = contactRepository.search("", SEARCH_LIMIT);
    rows = Array.isArray(result) ? result : [];
  } catch {
    rows = [];
  }

  const metadataMap = loadMetadataMap();
  const contacts = rows
    .map((row) => rowToContact(row, metadataMap))
    .filter((contact): contact is Contact => contact !== null);

  return {
    contacts,
    duplicatePairs: buildDuplicatePairs(contacts, loadDismissedPairIds()),
  };
};
