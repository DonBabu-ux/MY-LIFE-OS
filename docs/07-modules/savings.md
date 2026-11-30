# Savings module

Purpose: create local savings goals, record contributions and review history offline.

- Reuses tables `goals` and `savings_contributions` from migration `010_local_intelligence.ts`.
- Shared types/validation: `shared/src/entities/Savings.ts`, `shared/src/validators/savings.schema.ts`.
- Data access: `app/src/db/repositories/savingsRepository.ts`.
- Service: `app/src/features/savings/services/savingsService.ts` validates all input before writing.
- Screen: `app/src/features/savings/screens/SavingsScreen.tsx`, route `Savings` inside the Money tab.

Amounts are stored as integer minor units. Contributions update the goal total atomically through the repository. No network or mock data is used.
