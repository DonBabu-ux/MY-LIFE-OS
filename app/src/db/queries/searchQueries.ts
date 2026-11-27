import { getDb } from "../client";

export type SearchScope =
  | "all"
  | "transactions"
  | "receipts"
  | "notes"
  | "diary"
  | "tasks"
  | "shopping"
  | "contacts";

export type SearchEntityKind = Exclude<SearchScope, "all">;

export type SearchHit = {
  id: string;
  kind: SearchEntityKind;
  title: string;
  subtitle: string;
  sortKey: string;
  parentId?: string;
  amountMinor?: number;
  currency?: string;
};

type Row = Record<string, any>;

const escapeLike = (input: string): string =>
  input.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");

const likePattern = (query: string): string => `%${escapeLike(query.toLowerCase())}%`;

const whereLike = (columns: string[]): string =>
  columns
    .map((column) => `LOWER(COALESCE(${column}, '')) LIKE ? ESCAPE '\\'`)
    .join(" OR ");

const readRows = (sql: string, params: Array<string | number>): Row[] => {
  const result = getDb().executeSync(sql, params);
  return (result.rows ?? []) as unknown as Row[];
};

const text = (value: unknown, fallback = ""): string => {
  if (typeof value === "string" && value.trim()) return value;
  if (typeof value === "number") return String(value);
  return fallback;
};

const short = (value: unknown, fallback = "", length = 120): string => {
  const cleaned = text(value, fallback).replace(/\s+/g, " ").trim();
  return cleaned.length > length ? `${cleaned.slice(0, length)}…` : cleaned;
};

const searchTransactions = (pattern: string, limit: number): SearchHit[] =>
  readRows(
    `SELECT id, COALESCE(merchant, description, reference, 'Transaction') AS title,
            COALESCE(description, reference, '') AS subtitle,
            occurred_at, amount_minor, currency
       FROM transactions
      WHERE deleted_at IS NULL AND (${whereLike(["merchant", "description", "reference", "category_id"])})
      ORDER BY occurred_at DESC LIMIT ?`,
    [pattern, pattern, pattern, pattern, limit],
  ).map((row) => ({
    id: row.id,
    kind: "transactions",
    title: text(row.title, "Transaction"),
    subtitle: short(row.subtitle, "Transaction record"),
    sortKey: text(row.occurred_at),
    amountMinor: Number(row.amount_minor ?? 0),
    currency: text(row.currency, "KES"),
  }));

const searchReceipts = (pattern: string, limit: number): SearchHit[] =>
  readRows(
    `SELECT id, COALESCE(merchant, 'Receipt') AS title,
            COALESCE(extracted_text, file_path, '') AS subtitle,
            COALESCE(occurred_at, created_at) AS occurred_at
       FROM receipts
      WHERE (${whereLike(["merchant", "extracted_text", "file_path"])})
      ORDER BY occurred_at DESC LIMIT ?`,
    [pattern, pattern, pattern, limit],
  ).map((row) => ({
    id: row.id,
    kind: "receipts",
    title: text(row.title, "Receipt"),
    subtitle: short(row.subtitle, "Stored receipt"),
    sortKey: text(row.occurred_at),
  }));

const searchNotes = (pattern: string, limit: number): SearchHit[] =>
  readRows(
    `SELECT id, COALESCE(title, 'Untitled note') AS title,
            COALESCE(body, '') AS body, updated_at
       FROM notes
      WHERE deleted_at IS NULL AND (${whereLike(["title", "body", "folder"])})
      ORDER BY updated_at DESC LIMIT ?`,
    [pattern, pattern, pattern, limit],
  ).map((row) => ({
    id: row.id,
    kind: "notes",
    title: text(row.title, "Untitled note"),
    subtitle: short(row.body, "Local note"),
    sortKey: text(row.updated_at),
  }));

const searchDiary = (pattern: string, limit: number): SearchHit[] =>
  readRows(
    `SELECT id, COALESCE(title, entry_date) AS title,
            COALESCE(text, '') AS body, entry_date
       FROM diary_entries
      WHERE (${whereLike(["title", "text", "entry_date"])})
      ORDER BY entry_date DESC LIMIT ?`,
    [pattern, pattern, pattern, limit],
  ).map((row) => ({
    id: row.id,
    kind: "diary",
    title: text(row.title, "Diary entry"),
    subtitle: short(row.body, "Private diary entry"),
    sortKey: text(row.entry_date),
  }));

const searchTasks = (pattern: string, limit: number): SearchHit[] =>
  readRows(
    `SELECT id, title, COALESCE(notes, '') AS notes,
            COALESCE(due_at, planned_start, created_at) AS sort_at
       FROM tasks
      WHERE (${whereLike(["title", "notes"])})
      ORDER BY sort_at DESC LIMIT ?`,
    [pattern, pattern, limit],
  ).map((row) => ({
    id: row.id,
    kind: "tasks",
    title: text(row.title, "Task"),
    subtitle: short(row.notes, "Planner task"),
    sortKey: text(row.sort_at),
  }));

const searchShopping = (pattern: string, limit: number): SearchHit[] =>
  readRows(
    `SELECT i.id, i.list_id AS parent_id, i.name AS title,
            COALESCE(l.name, 'Shopping list') AS list_name, i.updated_at
       FROM shopping_items i
       LEFT JOIN shopping_lists l ON l.id = i.list_id
      WHERE (${whereLike(["i.name", "l.name"])})
      ORDER BY i.updated_at DESC LIMIT ?`,
    [pattern, pattern, limit],
  ).map((row) => ({
    id: row.id,
    kind: "shopping",
    title: text(row.title, "Shopping item"),
    subtitle: `Shopping list · ${text(row.list_name, "Local list")}`,
    sortKey: text(row.updated_at),
    parentId: text(row.parent_id),
  }));

const searchContacts = (pattern: string, limit: number): SearchHit[] =>
  readRows(
    `SELECT id, display_name AS title,
            COALESCE(phones_json, '') AS phones_json,
            COALESCE(emails_json, '') AS emails_json,
            last_seen_at
       FROM contact_snapshots
      WHERE (${whereLike(["display_name", "phones_json", "emails_json"])})
      ORDER BY display_name ASC LIMIT ?`,
    [pattern, pattern, pattern, limit],
  ).map((row) => ({
    id: row.id,
    kind: "contacts",
    title: text(row.title, "Contact"),
    subtitle: short(text(row.emails_json) || text(row.phones_json), "Saved contact"),
    sortKey: text(row.last_seen_at),
  }));

const SEARCHERS: Record<SearchEntityKind, (pattern: string, limit: number) => SearchHit[]> = {
  transactions: searchTransactions,
  receipts: searchReceipts,
  notes: searchNotes,
  diary: searchDiary,
  tasks: searchTasks,
  shopping: searchShopping,
  contacts: searchContacts,
};

/** Searches local SQLite only. No network, no FTS maintenance required. */
export const globalSearch = (
  query: string,
  scope: SearchScope = "all",
  limit = 80,
): SearchHit[] => {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const pattern = likePattern(trimmed);
  const perSource = Math.min(Math.max(limit, 10), 100);
  const scopes: SearchEntityKind[] =
    scope === "all" ? (Object.keys(SEARCHERS) as SearchEntityKind[]) : [scope];

  const hits = scopes.flatMap((kind) => SEARCHERS[kind](pattern, perSource));
  return hits
    .sort((a, b) => b.sortKey.localeCompare(a.sortKey))
    .slice(0, limit);
};
