import type { CategoryRow, TransactionRow } from "@db/types";
import type { Category, Transaction } from "@shared/entities";
import { CategoryKind, SourceType, TransactionType } from "@shared/enums";

export const mapTransactionRow = (row: TransactionRow): Transaction => ({
  id: row.id,
  type: row.type as TransactionType,
  amount_minor: Number(row.amount_minor ?? 0),
  currency: row.currency ?? "KES",
  occurred_at: row.occurred_at ?? row.created_at,
  merchant: row.merchant ?? null,
  reference: row.reference ?? null,
  description: row.description ?? null,
  category_id: row.category_id ?? null,
  source: row.source as SourceType,
  receipt_id: row.receipt_id ?? null,
  sync_state: row.sync_state,
  version: Number(row.version ?? 1),
  created_at: row.created_at,
  updated_at: row.updated_at,
  deleted_at: row.deleted_at ?? null,
});

export const mapCategoryRow = (row: CategoryRow): Category => ({
  id: row.id,
  name: row.name,
  kind: row.kind as CategoryKind,
  icon: row.icon ?? null,
  color: row.color ?? null,
  is_system: Number(row.is_system ?? 0) === 1,
  sort_order: Number(row.sort_order ?? 0),
  created_at: row.created_at,
  updated_at: row.updated_at,
});

export const transactionRowPatch = (updates: Partial<Transaction>): Partial<TransactionRow> => {
  const patch: Partial<TransactionRow> = {};

  if (updates.type !== undefined) patch.type = updates.type;
  if (updates.amount_minor !== undefined) patch.amount_minor = updates.amount_minor;
  if (updates.currency !== undefined) patch.currency = updates.currency;
  if (updates.occurred_at !== undefined) patch.occurred_at = updates.occurred_at;
  if (updates.merchant !== undefined) patch.merchant = updates.merchant ?? null;
  if (updates.reference !== undefined) patch.reference = updates.reference ?? null;
  if (updates.description !== undefined) patch.description = updates.description ?? null;
  if (updates.category_id !== undefined) patch.category_id = updates.category_id ?? null;
  if (updates.source !== undefined) patch.source = updates.source;
  if (updates.receipt_id !== undefined) patch.receipt_id = updates.receipt_id ?? null;
  if (updates.sync_state !== undefined) patch.sync_state = updates.sync_state;
  if (updates.version !== undefined) patch.version = updates.version;
  if (updates.created_at !== undefined) patch.created_at = updates.created_at;
  if (updates.updated_at !== undefined) patch.updated_at = updates.updated_at;
  if (updates.deleted_at !== undefined) patch.deleted_at = updates.deleted_at ?? null;

  return patch;
};
