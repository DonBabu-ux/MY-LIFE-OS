# Investments module

Purpose: record investment holdings, contributions, withdrawals and valuations offline.

- Migration: `014_investments.ts` creates `investments` and `investment_history` additively.
- Shared types/validation: `shared/src/entities/Investment.ts`, `shared/src/validators/investment.schema.ts`.
- Data access: `app/src/db/repositories/investmentRepository.ts`.
- Service: `app/src/features/investments/services/investmentService.ts` validates all writes.
- Screen: `app/src/features/investments/screens/InvestmentsScreen.tsx`, route `Investments` inside the Money tab.

No market data is fetched. Current value is a user-recorded valuation, not a live quote. All amounts are integer minor units.
