import {
  createSavingsGoalSchema,
  savingsContributionSchema,
} from "@shared/validators";
import { savingsRepository } from "../../../db/repositories/savingsRepository";

export const savingsService = {
  createGoal(input: unknown) {
    const data = createSavingsGoalSchema.parse(input);
    return savingsRepository.createGoal(data);
  },

  contribute(input: unknown) {
    const data = savingsContributionSchema.parse(input);
    savingsRepository.contribute(data.goalId, data.amountMinor, data.note);
  },
};
