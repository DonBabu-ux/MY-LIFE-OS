import { createEventSchema } from "@shared/validators";
import { eventRepository } from "../../../db/repositories/eventRepository";

export const eventService = {
  save(input: unknown) {
    const data = createEventSchema.parse(input);
    return eventRepository.save(data);
  },
};
