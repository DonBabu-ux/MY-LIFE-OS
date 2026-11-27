import { useFinanceStore } from "../features/finance/state/financeSlice";
import { useReceiptsStore } from "../features/receipts/state/receiptsSlice";
import { useShoppingStore } from "../features/shopping/state/shoppingSlice";
import { hydrateNotes } from "../features/notes/state/notesSlice";
import { hydrateDiary } from "../features/diary/state/diarySlice";
import { hydratePlanner } from "../features/planner/state/plannerSlice";
import { hydrateUsage } from "../features/usage/state/usageSlice";
import { hydrateActivity } from "../features/activity/state/activitySlice";
import { hydrateContacts } from "../features/contacts/state/contactsSlice";

/**
 * Loads every feature store from SQLite after the database has been opened
 * and migrated. Screens can call their own hydrate action again on refresh.
 */
export const hydrateStores = async (): Promise<void> => {
  useFinanceStore.getState().hydrateFinance();
  useReceiptsStore.getState().hydrateReceipts();
  useShoppingStore.getState().hydrateShopping();

  await Promise.all([
    hydrateNotes(),
    hydrateDiary(),
    hydratePlanner(),
  ]);

  hydrateUsage();
  hydrateActivity();
  hydrateContacts();
};
