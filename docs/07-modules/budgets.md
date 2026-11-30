# Budgets module

Purpose: offline-first monthly and category spending limits.

- Migration: `013_budgets.ts` creates `budgets` and `budget_history`. All statements are additive.
- Shared types/validation: `shared/src/entities/Budget.ts`, `shared/src/validators/budget.schema.ts`.
- Data access: `app/src/db/repositories/budgetRepository.ts`.
- Service: `app/src/features/budgets/services/budgetService.ts` calculates status from real local `transactions`.
- Screen: `app/src/features/budgets/screens/BudgetsScreen.tsx`, route `Budgets` inside the Money tab.

The legacy `monthlyBudgetMinor` setting is migrated into an overall budget row on first use; it is never deleted. Only exact category matches count toward a category budget. No fake values or network data are used.
