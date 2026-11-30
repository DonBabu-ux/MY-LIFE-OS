import {
  createInvestmentSchema,
  investmentEventSchema,
} from "@shared/validators";
import { investmentRepository } from "../../../db/repositories/investmentRepository";

export const investmentService = {
  create(input: unknown) {
    const data = createInvestmentSchema.parse(input);
    return investmentRepository.create(data);
  },

  record(input: unknown) {
    const data = investmentEventSchema.parse(input);
    investmentRepository.recordEvent(data);
  },
};
