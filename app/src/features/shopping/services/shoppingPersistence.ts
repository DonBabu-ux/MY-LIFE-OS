import { getDb } from "@db/client";
import { shoppingRepository } from "@db/repositories/shoppingRepository";
import type {
  PriceHistoryRow,
  ShoppingItemRow,
  ShoppingListRow,
} from "@db/types";
import type { PriceHistory, ShoppingItem, ShoppingList } from "@shared/entities";
import { ShoppingListStatus } from "@shared/enums";

export const mapListRow = (row: ShoppingListRow): ShoppingList => ({
  id: row.id,
  name: row.name,
  budget_minor: row.budget_minor == null ? null : Number(row.budget_minor),
  currency: row.currency ?? "KES",
  status: row.status as ShoppingListStatus,
  created_at: row.created_at,
  updated_at: row.updated_at,
});

export const mapItemRow = (row: ShoppingItemRow): ShoppingItem => ({
  id: row.id,
  list_id: row.list_id,
  name: row.name,
  quantity: Number(row.quantity ?? 1),
  unit: row.unit ?? null,
  priority: Number(row.priority ?? 0),
  estimated_price_minor:
    row.estimated_price_minor == null ? null : Number(row.estimated_price_minor),
  actual_price_minor:
    row.actual_price_minor == null ? null : Number(row.actual_price_minor),
  purchased: Number(row.purchased ?? 0) === 1,
  transaction_id: row.transaction_id ?? null,
  sync_state: row.sync_state,
  version: Number(row.version ?? 1),
  created_at: row.created_at,
  updated_at: row.updated_at,
  deleted_at: row.deleted_at ?? null,
});

export const mapPriceHistoryRow = (row: PriceHistoryRow): PriceHistory => ({
  id: row.id,
  item_key: row.item_key,
  price_minor: Number(row.price_minor ?? 0),
  currency: row.currency ?? "KES",
  observed_at: row.observed_at,
  source: row.source ?? "",
});

export const listRowPatch = (
  updates: Partial<ShoppingList>,
): Partial<ShoppingListRow> => {
  const patch: Partial<ShoppingListRow> = {};

  if (updates.name !== undefined) patch.name = updates.name;
  if (updates.budget_minor !== undefined) patch.budget_minor = updates.budget_minor ?? null;
  if (updates.currency !== undefined) patch.currency = updates.currency;
  if (updates.status !== undefined) patch.status = updates.status;
  if (updates.created_at !== undefined) patch.created_at = updates.created_at;
  if (updates.updated_at !== undefined) patch.updated_at = updates.updated_at;

  return patch;
};

export const itemRowPatch = (
  updates: Partial<ShoppingItem>,
): Partial<ShoppingItemRow> => {
  const patch: Partial<ShoppingItemRow> = {};

  if (updates.list_id !== undefined) patch.list_id = updates.list_id;
  if (updates.name !== undefined) patch.name = updates.name;
  if (updates.quantity !== undefined) patch.quantity = updates.quantity;
  if (updates.unit !== undefined) patch.unit = updates.unit ?? null;
  if (updates.priority !== undefined) patch.priority = updates.priority;
  if (updates.estimated_price_minor !== undefined) {
    patch.estimated_price_minor = updates.estimated_price_minor ?? null;
  }
  if (updates.actual_price_minor !== undefined) {
    patch.actual_price_minor = updates.actual_price_minor ?? null;
  }
  if (updates.purchased !== undefined) patch.purchased = updates.purchased ? 1 : 0;
  if (updates.transaction_id !== undefined) patch.transaction_id = updates.transaction_id ?? null;
  if (updates.sync_state !== undefined) patch.sync_state = updates.sync_state;
  if (updates.version !== undefined) patch.version = updates.version;
  if (updates.created_at !== undefined) patch.created_at = updates.created_at;
  if (updates.updated_at !== undefined) patch.updated_at = updates.updated_at;
  if (updates.deleted_at !== undefined) patch.deleted_at = updates.deleted_at ?? null;

  return patch;
};

/** Matches the key format produced by the price-history screen navigation. */
export const itemKeyForName = (name: string): string =>
  name.toLowerCase().replace(/[^a-z0-9]/g, "_");

const findAllItemRows = (): ShoppingItemRow[] => {
  const result = getDb().executeSync(
    `SELECT * FROM shopping_items ORDER BY purchased ASC, priority DESC, created_at ASC`,
  );
  return (result.rows ?? []) as unknown as ShoppingItemRow[];
};

/**
 * Local-only queries for shopping lists and price history. Item CRUD goes
 * through the shared shoppingRepository.
 */
export const shoppingQueryRepository = {
  findAllItems: findAllItemRows,

  findItemsForList(listId: string): ShoppingItemRow[] {
    return shoppingRepository.findItems(listId);
  },

  findPriceHistory(): PriceHistoryRow[] {
    const result = getDb().executeSync(
      `SELECT * FROM price_history ORDER BY observed_at DESC`,
    );
    return (result.rows ?? []) as unknown as PriceHistoryRow[];
  },

  insertList(row: ShoppingListRow): void {
    getDb().executeSync(
      `INSERT INTO shopping_lists
         (id, name, budget_minor, currency, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        row.id,
        row.name,
        row.budget_minor ?? null,
        row.currency,
        row.status,
        row.created_at,
        row.updated_at,
      ],
    );
  },

  updateList(id: string, patch: Partial<ShoppingListRow>): void {
    const keys = Object.keys(patch) as Array<keyof ShoppingListRow>;
    if (keys.length === 0) return;
    const values = keys.map((key) => patch[key] ?? null);
    const setClause = keys.map((key) => `${key} = ?`).join(", ");
    getDb().executeSync(
      `UPDATE shopping_lists SET ${setClause} WHERE id = ?`,
      [...values, id],
    );
  },

  hardDeleteList(id: string): void {
    getDb().executeSync(`DELETE FROM shopping_lists WHERE id = ?`, [id]);
  },

  insertPriceHistory(row: PriceHistoryRow): void {
    getDb().executeSync(
      `INSERT INTO price_history
         (id, item_key, price_minor, currency, observed_at, source)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [row.id, row.item_key, row.price_minor, row.currency, row.observed_at, row.source],
    );
  },
};
