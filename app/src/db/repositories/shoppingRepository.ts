import { getDb } from '../client';
import { BaseRepository } from './BaseRepository';
import type { ShoppingItemRow, ShoppingListRow } from '../types';

export interface ShoppingSummary {
  openListCount: number;
  openItemCount: number;
  estimatedTotalMinor: number;
  actualTotalMinor: number;
}

export class ShoppingRepository extends BaseRepository<ShoppingItemRow> {
  constructor() {
    super('shopping_items', { softDelete: false });
  }

  findLists(): ShoppingListRow[] {
    const result = getDb().executeSync(
      `SELECT * FROM shopping_lists ORDER BY updated_at DESC`,
    );
    return (result.rows ?? []) as unknown as ShoppingListRow[];
  }

  findItems(listId: string): ShoppingItemRow[] {
    const result = getDb().executeSync(
      `SELECT * FROM shopping_items
       WHERE list_id = ?
       ORDER BY purchased ASC, priority DESC, created_at ASC`,
      [listId],
    );
    return (result.rows ?? []) as unknown as ShoppingItemRow[];
  }

  summary(): ShoppingSummary {
    const result = getDb().executeSync(
      `SELECT
         COUNT(DISTINCT l.id) AS openLists,
         COUNT(i.id) AS openItems,
         COALESCE(SUM(CASE WHEN i.purchased = 0 THEN i.estimated_price_minor ELSE 0 END), 0) AS estimated,
         COALESCE(SUM(CASE WHEN i.purchased = 1 THEN i.actual_price_minor ELSE 0 END), 0) AS actual
       FROM shopping_lists l
       LEFT JOIN shopping_items i
         ON i.list_id = l.id
       WHERE l.status = 'open'`,
    );
    const row = (result.rows?.[0] ?? {}) as Record<string, number>;
    return {
      openListCount: Number(row.openLists ?? 0),
      openItemCount: Number(row.openItems ?? 0),
      estimatedTotalMinor: Number(row.estimated ?? 0),
      actualTotalMinor: Number(row.actual ?? 0),
    };
  }
}

export const shoppingRepository = new ShoppingRepository();
