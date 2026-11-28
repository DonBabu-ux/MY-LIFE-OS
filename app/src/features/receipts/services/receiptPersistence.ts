import { uuidv4 } from "@security/uuid";
import { getDb } from "@db/client";
import { categoryRepository } from "@db/repositories/categoryRepository";
import { receiptRepository } from "@db/repositories/receiptRepository";
import type { ReceiptItemRow, ReceiptRow } from "@db/types";
import type { Receipt, ReceiptItem } from "@shared/entities";
import { ReceiptSource } from "@shared/enums";

export const mapReceiptItemRow = (row: ReceiptItemRow): ReceiptItem => ({
  id: row.id,
  receipt_id: row.receipt_id,
  name: row.name,
  quantity: row.quantity == null ? null : Number(row.quantity),
  unit_price_minor:
    row.unit_price_minor == null ? null : Number(row.unit_price_minor),
});

export const mapReceiptRow = (row: ReceiptRow, items: ReceiptItem[] = []): Receipt => ({
  id: row.id,
  file_path: row.file_path ?? "",
  mime: row.mime ?? "application/octet-stream",
  source: row.source as ReceiptSource,
  merchant: row.merchant ?? null,
  amount_minor: row.amount_minor == null ? null : Number(row.amount_minor),
  currency: row.currency ?? null,
  occurred_at: row.occurred_at ?? null,
  extracted_text: row.extracted_text ?? null,
  category_id: row.category_id ?? null,
  dedup_hash: row.dedup_hash ?? null,
  items,
  sync_state: row.sync_state,
  version: Number(row.version ?? 1),
  created_at: row.created_at,
  updated_at: row.updated_at,
  deleted_at: row.deleted_at ?? null,
});

export const receiptRowPatch = (updates: Partial<Receipt>): Partial<ReceiptRow> => {
  const patch: Partial<ReceiptRow> = {};

  if (updates.file_path !== undefined) patch.file_path = updates.file_path;
  if (updates.mime !== undefined) patch.mime = updates.mime;
  if (updates.source !== undefined) patch.source = updates.source;
  if (updates.merchant !== undefined) patch.merchant = updates.merchant ?? null;
  if (updates.amount_minor !== undefined) patch.amount_minor = updates.amount_minor ?? null;
  if (updates.currency !== undefined) patch.currency = updates.currency ?? null;
  if (updates.occurred_at !== undefined) patch.occurred_at = updates.occurred_at ?? null;
  if (updates.extracted_text !== undefined) patch.extracted_text = updates.extracted_text ?? null;
  if (updates.category_id !== undefined) patch.category_id = updates.category_id ?? null;
  if (updates.dedup_hash !== undefined) patch.dedup_hash = updates.dedup_hash ?? null;
  if (updates.sync_state !== undefined) patch.sync_state = updates.sync_state;
  if (updates.version !== undefined) patch.version = updates.version;
  if (updates.created_at !== undefined) patch.created_at = updates.created_at;
  if (updates.updated_at !== undefined) patch.updated_at = updates.updated_at;
  if (updates.deleted_at !== undefined) patch.deleted_at = updates.deleted_at ?? null;

  return patch;
};

export const resolveCategoryId = (
  requested: string | null | undefined,
): string | null => {
  if (!requested) return null;
  return categoryRepository.all().some((row) => row.id === requested) ? requested : null;
};

export const receiptDedupHash = (
  id: string,
  merchant: string | null | undefined,
  amountMinor: number,
): string => {
  const normalizedMerchant = (merchant ?? "unknown")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return `hash_${normalizedMerchant}_${amountMinor}_${id}`;
};

const findAllRows = (): ReceiptRow[] => {
  const result = getDb().executeSync(
    `SELECT * FROM receipts ORDER BY COALESCE(occurred_at, created_at) DESC`,
  );
  return (result.rows ?? []) as unknown as ReceiptRow[];
};

const findItemRowsByReceiptIds = (receiptIds: string[]): ReceiptItemRow[] => {
  if (receiptIds.length === 0) return [];
  const rows: ReceiptItemRow[] = [];
  const chunkSize = 400;

  for (let index = 0; index < receiptIds.length; index += chunkSize) {
    const chunk = receiptIds.slice(index, index + chunkSize);
    const placeholders = chunk.map(() => "?").join(", ");
    const result = getDb().executeSync(
      `SELECT * FROM receipt_items WHERE receipt_id IN (${placeholders}) ORDER BY name ASC, id ASC`,
      chunk,
    );
    rows.push(...((result.rows ?? []) as unknown as ReceiptItemRow[]));
  }

  return rows;
};

const insertItemRows = (items: ReceiptItemRow[]): void => {
  for (const item of items) {
    getDb().executeSync(
      `INSERT INTO receipt_items (id, receipt_id, name, quantity, unit_price_minor)
       VALUES (?, ?, ?, ?, ?)`,
      [
        item.id,
        item.receipt_id,
        item.name,
        item.quantity ?? null,
        item.unit_price_minor ?? null,
      ],
    );
  }
};

const deleteItemsForReceipt = (receiptId: string): void => {
  getDb().executeSync(`DELETE FROM receipt_items WHERE receipt_id = ?`, [receiptId]);
};

/**
 * Local-only queries for receipt rows and their line items. Receipt CRUD itself
 * goes through the shared receiptRepository; this repository only covers the
 * reads and child rows that the shared repository does not expose.
 */
export const receiptQueryRepository = {
  findAll: findAllRows,
  findItemsByReceiptIds: findItemRowsByReceiptIds,
  insertItems: insertItemRows,
  deleteItemsForReceipt,

  replaceItemsForReceipt(receiptId: string, items: ReceiptItem[]): void {
    deleteItemsForReceipt(receiptId);
    insertItemRows(
      items.map((item) => ({
        id: item.id || uuidv4(),
        receipt_id: receiptId,
        name: item.name,
        quantity: item.quantity ?? null,
        unit_price_minor: item.unit_price_minor ?? null,
      })),
    );
  },

  findRecentLimit(limit = 10): ReceiptRow[] {
    return receiptRepository.findRecent(limit);
  },
};
