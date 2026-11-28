import { create } from "zustand";
import { uuidv4 } from "@security/uuid";
import { ShoppingListStatus } from "@shared/enums";
import type { ShoppingList, ShoppingItem, PriceHistory } from "@shared/entities";
import { shoppingRepository } from "@db/repositories/shoppingRepository";
import type {
  PriceHistoryRow,
  ShoppingItemRow,
  ShoppingListRow,
} from "@db/types";
import {
  itemKeyForName,
  itemRowPatch,
  listRowPatch,
  mapItemRow,
  mapListRow,
  mapPriceHistoryRow,
  shoppingQueryRepository,
} from "../services/shoppingPersistence";

export type ShoppingState = {
  lists: ShoppingList[];
  items: ShoppingItem[];
  priceHistories: PriceHistory[];
  filterStatus: ShoppingListStatus | "all";

  // Actions
  hydrateShopping: () => void;
  setFilterStatus: (status: ShoppingListStatus | "all") => void;
  createList: (data: { name: string; budget_minor?: number | null; currency?: string }) => ShoppingList;
  updateList: (id: string, updates: Partial<ShoppingList>) => void;
  deleteList: (id: string) => void;

  addItem: (data: {
    list_id: string;
    name: string;
    quantity: number;
    unit?: string | null;
    priority?: number;
    estimated_price_minor?: number | null;
  }) => ShoppingItem;
  updateItem: (id: string, updates: Partial<ShoppingItem>) => void;
  deleteItem: (id: string) => void;
  togglePurchased: (id: string) => void;
  updateItemQty: (id: string, delta: number) => void;
  linkItemToTransaction: (itemId: string, transactionId: string, actualPriceMinor?: number | null) => void;

  // Computed helpers
  getListById: (id: string) => ShoppingList | undefined;
  getItemsByListId: (listId: string) => ShoppingItem[];
  getListStats: (listId: string) => {
    totalEstimatedMinor: number;
    totalActualMinor: number;
    itemCount: number;
    purchasedCount: number;
    budgetMinor: number;
    budgetRemainingMinor: number;
    percentBudgetUsed: number;
    isOverBudget: boolean;
  };
  getPriceHistory: (itemKey: string) => PriceHistory[];
};

export const useShoppingStore = create<ShoppingState>((set, get) => {
  const recordPriceHistory = (item: ShoppingItem): void => {
    const priceMinor = item.actual_price_minor ?? item.estimated_price_minor;
    if (priceMinor == null) return;

    const currency = get().lists.find((list) => list.id === item.list_id)?.currency ?? "KES";
    const row: PriceHistoryRow = {
      id: uuidv4(),
      item_key: itemKeyForName(item.name),
      price_minor: priceMinor,
      currency,
      observed_at: new Date().toISOString(),
      source: "shopping",
    };
    shoppingQueryRepository.insertPriceHistory(row);
    const history = mapPriceHistoryRow(row);
    set((state) => ({ priceHistories: [history, ...state.priceHistories] }));
  };

  return {
    lists: [],
    items: [],
    priceHistories: [],
    filterStatus: "all",

    hydrateShopping: () => {
      try {
        const lists = shoppingRepository.findLists().map(mapListRow);
        const items = lists
          .flatMap((list) => shoppingQueryRepository.findItemsForList(list.id))
          .map(mapItemRow);
        const priceHistories = shoppingQueryRepository
          .findPriceHistory()
          .map(mapPriceHistoryRow);
        set({ lists, items, priceHistories });
      } catch {
        // The database may not be open yet; screens call this again on mount.
        set({ lists: [], items: [], priceHistories: [] });
      }
    },

    setFilterStatus: (status) => set({ filterStatus: status }),

    createList: (data) => {
      const now = new Date().toISOString();
      const row: ShoppingListRow = {
        id: uuidv4(),
        name: data.name,
        budget_minor: data.budget_minor ?? null,
        currency: data.currency ?? "KES",
        status: ShoppingListStatus.Open,
        created_at: now,
        updated_at: now,
      };

      shoppingQueryRepository.insertList(row);
      const newList = mapListRow(row);
      set((state) => ({ lists: [newList, ...state.lists] }));
      return newList;
    },

    updateList: (id, updates) => {
      const existing = get().lists.find((list) => list.id === id);
      if (!existing) return;

      const now = new Date().toISOString();
      shoppingQueryRepository.updateList(id, {
        ...listRowPatch(updates),
        updated_at: now,
      });
      const updated: ShoppingList = { ...existing, ...updates, updated_at: now };
      set((state) => ({
        lists: state.lists.map((list) => (list.id === id ? updated : list)),
      }));
    },

    deleteList: (id) => {
      for (const item of get().items.filter((item) => item.list_id === id)) {
        shoppingRepository.hardDelete(item.id);
      }
      shoppingQueryRepository.hardDeleteList(id);
      set((state) => ({
        lists: state.lists.filter((list) => list.id !== id),
        items: state.items.filter((item) => item.list_id !== id),
      }));
    },

    addItem: (data) => {
      const now = new Date().toISOString();
      const row: ShoppingItemRow = {
        id: uuidv4(),
        list_id: data.list_id,
        name: data.name,
        quantity: Math.max(data.quantity, 1),
        unit: data.unit ?? "pcs",
        priority: data.priority ?? 2,
        estimated_price_minor: data.estimated_price_minor ?? null,
        actual_price_minor: null,
        purchased: 0,
        transaction_id: null,
        sync_state: "local_only",
        version: 1,
        created_at: now,
        updated_at: now,
      };

      shoppingRepository.create(row);
      const newItem = mapItemRow(row);
      set((state) => ({ items: [...state.items, newItem] }));
      return newItem;
    },

    updateItem: (id, updates) => {
      const existing = get().items.find((item) => item.id === id);
      if (!existing) return;

      const now = new Date().toISOString();
      const version = existing.version + 1;
      shoppingRepository.update(id, {
        ...itemRowPatch(updates),
        updated_at: now,
        version,
      });

      const updated: ShoppingItem = {
        ...existing,
        ...updates,
        updated_at: now,
        version,
      };
      set((state) => ({
        items: state.items.map((item) => (item.id === id ? updated : item)),
      }));

      if (updated.purchased && !existing.purchased) {
        recordPriceHistory(updated);
      }
    },

    deleteItem: (id) => {
      shoppingRepository.hardDelete(id);
      set((state) => ({ items: state.items.filter((item) => item.id !== id) }));
    },

    togglePurchased: (id) => {
      const existing = get().items.find((item) => item.id === id);
      if (!existing) return;

      const now = new Date().toISOString();
      const version = existing.version + 1;
      const purchased = !existing.purchased;
      const actualPriceMinor = purchased && !existing.actual_price_minor
        ? existing.estimated_price_minor
        : existing.actual_price_minor;

      shoppingRepository.update(id, {
        purchased: purchased ? 1 : 0,
        actual_price_minor: actualPriceMinor ?? null,
        updated_at: now,
        version,
      });

      const updated: ShoppingItem = {
        ...existing,
        purchased,
        actual_price_minor: actualPriceMinor ?? null,
        updated_at: now,
        version,
      };
      set((state) => ({
        items: state.items.map((item) => (item.id === id ? updated : item)),
      }));

      if (purchased) {
        recordPriceHistory(updated);
      }
    },

    updateItemQty: (id, delta) => {
      const existing = get().items.find((item) => item.id === id);
      if (!existing) return;

      const now = new Date().toISOString();
      const version = existing.version + 1;
      const quantity = Math.max(1, existing.quantity + delta);
      shoppingRepository.update(id, {
        quantity,
        updated_at: now,
        version,
      });
      const updated: ShoppingItem = {
        ...existing,
        quantity,
        updated_at: now,
        version,
      };
      set((state) => ({
        items: state.items.map((item) => (item.id === id ? updated : item)),
      }));
    },

    linkItemToTransaction: (itemId, transactionId, actualPriceMinor) => {
      const existing = get().items.find((item) => item.id === itemId);
      if (!existing) return;

      const now = new Date().toISOString();
      const version = existing.version + 1;
      const resolvedPriceMinor =
        actualPriceMinor ?? existing.actual_price_minor ?? existing.estimated_price_minor;

      shoppingRepository.update(itemId, {
        purchased: 1,
        transaction_id: transactionId,
        actual_price_minor: resolvedPriceMinor ?? null,
        updated_at: now,
        version,
      });

      const updated: ShoppingItem = {
        ...existing,
        purchased: true,
        transaction_id: transactionId,
        actual_price_minor: resolvedPriceMinor ?? null,
        updated_at: now,
        version,
      };
      set((state) => ({
        items: state.items.map((item) => (item.id === itemId ? updated : item)),
      }));

      recordPriceHistory(updated);
    },

    getListById: (id) => {
      return get().lists.find((list) => list.id === id);
    },

    getItemsByListId: (listId) => {
      return get().items.filter((item) => item.list_id === listId);
    },

    getListStats: (listId) => {
      const list = get().lists.find((list) => list.id === listId);
      const listItems = get().items.filter((item) => item.list_id === listId);

      let totalEstimatedMinor = 0;
      let totalActualMinor = 0;
      let purchasedCount = 0;

      for (const item of listItems) {
        const itemEst = (item.estimated_price_minor ?? 0) * (item.quantity ?? 1);
        totalEstimatedMinor += itemEst;

        if (item.purchased) {
          purchasedCount += 1;
          const itemAct =
            (item.actual_price_minor ?? item.estimated_price_minor ?? 0) * (item.quantity ?? 1);
          totalActualMinor += itemAct;
        }
      }

      const budgetMinor = list?.budget_minor ?? 0;
      const effectiveSpend = totalActualMinor > 0 ? totalActualMinor : totalEstimatedMinor;
      const budgetRemainingMinor = budgetMinor - effectiveSpend;
      const percentBudgetUsed = budgetMinor > 0 ? effectiveSpend / budgetMinor : 0;
      const isOverBudget = budgetMinor > 0 && effectiveSpend > budgetMinor;

      return {
        totalEstimatedMinor,
        totalActualMinor,
        itemCount: listItems.length,
        purchasedCount,
        budgetMinor,
        budgetRemainingMinor,
        percentBudgetUsed,
        isOverBudget,
      };
    },

    getPriceHistory: (itemKey) => {
      return get().priceHistories.filter(
        (history) => history.item_key.toLowerCase() === itemKey.toLowerCase(),
      );
    },
  };
});

try {
  useShoppingStore.getState().hydrateShopping();
} catch {
  // Database may still be initializing; screens hydrate on mount.
}
