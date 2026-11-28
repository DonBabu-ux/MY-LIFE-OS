import { create } from "zustand";
import { uuidv4 } from "@security/uuid";
import type { Receipt } from "@shared/entities";
import { ReceiptSource } from "@shared/enums";
import { receiptRepository } from "@db/repositories/receiptRepository";
import type { ReceiptItemRow, ReceiptRow } from "@db/types";
import type { DuplicateCandidate } from "../mock";
import { detectDuplicateCandidate } from "../services/duplicateDetection";
import {
  mapReceiptItemRow,
  mapReceiptRow,
  receiptDedupHash,
  receiptQueryRepository,
  receiptRowPatch,
  resolveCategoryId,
} from "../services/receiptPersistence";

export type ReceiptFilter = {
  search: string;
  categoryId?: string;
  merchant?: string;
  dateRange?: "all" | "month" | "recent";
};

export type ReceiptsState = {
  receipts: Receipt[];
  viewMode: "grid" | "list";
  filter: ReceiptFilter;
  activeDuplicate: DuplicateCandidate | null;
  dismissedDuplicateIds: string[];

  // Actions
  hydrateReceipts: () => void;
  setViewMode: (mode: "grid" | "list") => void;
  setFilter: (filter: Partial<ReceiptFilter>) => void;
  resetFilter: () => void;
  addReceipt: (data: {
    merchant: string;
    amount_minor: number;
    currency?: string;
    occurred_at?: string;
    category_id?: string | null;
    source?: ReceiptSource;
    extracted_text?: string;
    file_path?: string;
    mime?: string;
    items?: Array<{ name: string; quantity: number; unit_price_minor: number }>;
  }) => Receipt;
  updateReceipt: (id: string, updates: Partial<Receipt>) => void;
  deleteReceipt: (id: string) => void;
  getReceiptById: (id: string) => Receipt | undefined;
  getFilteredReceipts: () => Receipt[];
  resolveDuplicate: (action: "keep_both" | "merge" | "ignore") => void;
};

const duplicateFor = (
  receipts: Receipt[],
  dismissedIds: string[],
): DuplicateCandidate | null => {
  const candidate = detectDuplicateCandidate(receipts);
  return candidate && !dismissedIds.includes(candidate.id) ? candidate : null;
};

export const useReceiptsStore = create<ReceiptsState>((set, get) => ({
  receipts: [],
  viewMode: "grid",
  filter: {
    search: "",
    dateRange: "all",
  },
  activeDuplicate: null,
  dismissedDuplicateIds: [],

  hydrateReceipts: () => {
    try {
      const rows = receiptQueryRepository.findAll();
      const itemRows = receiptQueryRepository.findItemsByReceiptIds(
        rows.map((row) => row.id),
      );
      const receipts = rows.map((row) =>
        mapReceiptRow(
          row,
          itemRows
            .filter((item) => item.receipt_id === row.id)
            .map(mapReceiptItemRow),
        ),
      );
      set({
        receipts,
        activeDuplicate: duplicateFor(receipts, get().dismissedDuplicateIds),
      });
    } catch {
      // The database may not be open yet; screens call this again on mount.
      set({
        receipts: [],
        activeDuplicate: null,
      });
    }
  },

  setViewMode: (mode) => set({ viewMode: mode }),

  setFilter: (newFilter) =>
    set((state) => ({
      filter: { ...state.filter, ...newFilter },
    })),

  resetFilter: () =>
    set({
      filter: { search: "", dateRange: "all" },
    }),

  addReceipt: (data) => {
    const now = new Date().toISOString();
    const id = uuidv4();
    const mime = data.mime ?? "application/octet-stream";
    const row: ReceiptRow = {
      id,
      file_path: data.file_path ?? `receipts/${id}`,
      mime,
      source: data.source ?? ReceiptSource.Camera,
      merchant: data.merchant,
      amount_minor: data.amount_minor,
      currency: data.currency ?? "KES",
      occurred_at: data.occurred_at ?? now,
      extracted_text: data.extracted_text ?? null,
      category_id: resolveCategoryId(data.category_id),
      dedup_hash: receiptDedupHash(id, data.merchant, data.amount_minor),
      sync_state: "local_only",
      version: 1,
      created_at: now,
      updated_at: now,
    };

    receiptRepository.create(row);

    const itemRows: ReceiptItemRow[] = (data.items ?? []).map((item) => ({
      id: uuidv4(),
      receipt_id: id,
      name: item.name,
      quantity: item.quantity,
      unit_price_minor: item.unit_price_minor,
    }));
    receiptQueryRepository.insertItems(itemRows);

    const newReceipt = mapReceiptRow(row, itemRows.map(mapReceiptItemRow));
    set((state) => {
      const receipts = [newReceipt, ...state.receipts];
      return {
        receipts,
        activeDuplicate: duplicateFor(receipts, state.dismissedDuplicateIds),
      };
    });

    return newReceipt;
  },

  updateReceipt: (id, updates) => {
    const existing = get().receipts.find((receipt) => receipt.id === id);
    if (!existing) return;

    const now = new Date().toISOString();
    const version = existing.version + 1;
    receiptRepository.update(id, {
      ...receiptRowPatch(updates),
      updated_at: now,
      version,
    });

    let items = existing.items;
    if (updates.items !== undefined) {
      items = updates.items.map((item) => ({
        ...item,
        id: item.id || uuidv4(),
        receipt_id: id,
      }));
      receiptQueryRepository.replaceItemsForReceipt(id, items);
    }

    const updated: Receipt = {
      ...existing,
      ...updates,
      items,
      updated_at: now,
      version,
    };

    set((state) => {
      const receipts = state.receipts.map((receipt) =>
        receipt.id === id ? updated : receipt,
      );
      return {
        receipts,
        activeDuplicate: duplicateFor(receipts, state.dismissedDuplicateIds),
      };
    });
  },

  deleteReceipt: (id) => {
    receiptQueryRepository.deleteItemsForReceipt(id);
    receiptRepository.hardDelete(id);
    set((state) => {
      const receipts = state.receipts.filter((receipt) => receipt.id !== id);
      const dismissedDuplicateIds = state.dismissedDuplicateIds.filter(
        (duplicateId) => !duplicateId.includes(id),
      );
      const deletesActiveDuplicate =
        state.activeDuplicate?.receiptA.id === id ||
        state.activeDuplicate?.receiptB.id === id;
      return {
        receipts,
        dismissedDuplicateIds,
        activeDuplicate: deletesActiveDuplicate
          ? null
          : duplicateFor(receipts, dismissedDuplicateIds),
      };
    });
  },

  getReceiptById: (id) => {
    return get().receipts.find((receipt) => receipt.id === id);
  },

  getFilteredReceipts: () => {
    const { receipts, filter } = get();
    return receipts.filter((receipt) => {
      if (filter.categoryId && receipt.category_id !== filter.categoryId) {
        return false;
      }
      if (
        filter.merchant &&
        receipt.merchant?.toLowerCase() !== filter.merchant.toLowerCase()
      ) {
        return false;
      }
      if (filter.dateRange === "month" && receipt.occurred_at) {
        const d = new Date(receipt.occurred_at);
        const now = new Date();
        if (d.getMonth() !== now.getMonth() || d.getFullYear() !== now.getFullYear()) {
          return false;
        }
      }
      if (filter.search.trim()) {
        const query = filter.search.toLowerCase().trim();
        const merchantMatch = receipt.merchant?.toLowerCase().includes(query) ?? false;
        const ocrMatch = receipt.extracted_text?.toLowerCase().includes(query) ?? false;
        const itemMatch =
          receipt.items?.some((item) => item.name.toLowerCase().includes(query)) ?? false;
        return merchantMatch || ocrMatch || itemMatch;
      }
      return true;
    });
  },

  resolveDuplicate: (action) => {
    const activeDuplicate = get().activeDuplicate;
    if (!activeDuplicate) return;

    if (action === "merge") {
      const { receiptA, receiptB } = activeDuplicate;
      const now = new Date().toISOString();
      const combinedItems = [
        ...(receiptA.items ?? []),
        ...(receiptB.items ?? []).filter(
          (itemB) => !(receiptA.items ?? []).some((itemA) => itemA.name === itemB.name),
        ),
      ].map((item) => ({
        ...item,
        id: item.id || uuidv4(),
        receipt_id: receiptA.id,
      }));

      receiptRepository.update(receiptA.id, {
        updated_at: now,
        version: receiptA.version + 1,
      });
      receiptQueryRepository.replaceItemsForReceipt(receiptA.id, combinedItems);
      receiptQueryRepository.deleteItemsForReceipt(receiptB.id);
      receiptRepository.hardDelete(receiptB.id);

      set((state) => ({
        receipts: state.receipts
          .filter((receipt) => receipt.id !== receiptB.id)
          .map((receipt) =>
            receipt.id === receiptA.id
              ? {
                  ...receipt,
                  items: combinedItems,
                  updated_at: now,
                  version: receipt.version + 1,
                }
              : receipt,
          ),
        activeDuplicate: null,
        dismissedDuplicateIds: [...state.dismissedDuplicateIds, activeDuplicate.id],
      }));
      return;
    }

    set((state) => ({
      activeDuplicate: null,
      dismissedDuplicateIds: state.dismissedDuplicateIds.includes(activeDuplicate.id)
        ? state.dismissedDuplicateIds
        : [...state.dismissedDuplicateIds, activeDuplicate.id],
    }));
  },
}));

try {
  useReceiptsStore.getState().hydrateReceipts();
} catch {
  // Database may still be initializing; screens hydrate on mount.
}
