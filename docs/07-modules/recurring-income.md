# Recurring income module

Purpose: schedule salaries or planned deposits and post each occurrence into the real transaction ledger.

- Migration: `015_recurring_income.ts` creates the `recurring_income` schedule table additively.
- Shared types/validation: `shared/src/entities/RecurringIncome.ts`, `shared/src/validators/recurringIncome.schema.ts`.
- Data access: `app/src/db/repositories/recurringIncomeRepository.ts`.
- Service: `app/src/features/recurring-income/services/recurringIncomeService.ts`.
- Screen: `app/src/features/recurring-income/screens/RecurringIncomeScreen.tsx`, route `RecurringIncome` in the Money tab.

`postOccurrence` creates an actual `transactions` row (`type='income'`) and advances the next date by the chosen frequency. No background jobs or mock income records are created.
