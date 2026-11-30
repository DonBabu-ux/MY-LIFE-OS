import { createRecurringIncomeSchema } from "@shared/validators";
import { recurringIncomeRepository } from "../../../db/repositories/recurringIncomeRepository";

export const recurringIncomeService = {
  save(input: unknown) {
    const data = createRecurringIncomeSchema.parse(input);
    return recurringIncomeRepository.save(data);
  },

  postOccurrence(id: string) {
    recurringIncomeRepository.postOccurrence(id);
  },
};
