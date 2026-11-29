import { getDb } from '../client';
import type { CategoryRow } from '../types';

export const DEFAULT_CATEGORIES: Array<Omit<CategoryRow, 'created_at' | 'updated_at'>> = [
  { id: 'cat-food', name: 'Food', kind: 'expense', icon: 'restaurant', color: '#F59E0B', is_system: 1, sort_order: 1 },
  { id: 'cat-transport', name: 'Transport', kind: 'expense', icon: 'car', color: '#3B82F6', is_system: 1, sort_order: 2 },
  { id: 'cat-education', name: 'Education', kind: 'expense', icon: 'school', color: '#8B5CF6', is_system: 1, sort_order: 3 },
  { id: 'cat-shopping', name: 'Shopping', kind: 'expense', icon: 'bag', color: '#9A86E8', is_system: 1, sort_order: 4 },
  { id: 'cat-airtime', name: 'Airtime', kind: 'expense', icon: 'phone', color: '#06B6D4', is_system: 1, sort_order: 5 },
  { id: 'cat-data', name: 'Data bundles', kind: 'expense', icon: 'wifi', color: '#14B8A6', is_system: 1, sort_order: 6 },
  { id: 'cat-subscriptions', name: 'Subscriptions', kind: 'expense', icon: 'refresh', color: '#6366F1', is_system: 1, sort_order: 7 },
  { id: 'cat-housing', name: 'Housing', kind: 'expense', icon: 'home', color: '#F97316', is_system: 1, sort_order: 8 },
  { id: 'cat-entertainment', name: 'Entertainment', kind: 'expense', icon: 'film', color: '#A855F7', is_system: 1, sort_order: 9 },
  { id: 'cat-health', name: 'Health', kind: 'expense', icon: 'heart', color: '#EF4444', is_system: 1, sort_order: 10 },
  { id: 'cat-personal', name: 'Personal', kind: 'expense', icon: 'person', color: '#64748B', is_system: 1, sort_order: 11 },
  { id: 'cat-other', name: 'Other', kind: 'expense', icon: 'grid', color: '#94A3B8', is_system: 1, sort_order: 12 },
  { id: 'cat-income', name: 'Income', kind: 'income', icon: 'cash', color: '#10B981', is_system: 1, sort_order: 13 },
];

export const categoryRepository = {
  all(): CategoryRow[] {
    const result = getDb().executeSync(
      `SELECT * FROM categories ORDER BY sort_order ASC, name ASC`,
    );
    return (result.rows ?? []) as unknown as CategoryRow[];
  },

  seedDefaults(): void {
    const now = new Date().toISOString();
    for (const category of DEFAULT_CATEGORIES) {
      getDb().executeSync(
        `INSERT OR IGNORE INTO categories
           (id, name, kind, icon, color, is_system, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          category.id,
          category.name,
          category.kind,
          category.icon ?? null,
          category.color ?? null,
          category.is_system,
          category.sort_order,
          now,
          now,
        ],
      );
    }
  },
};
