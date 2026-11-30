import { BaseEntity } from "./Common";

export interface CalendarEvent extends BaseEntity {
  title: string;
  description?: string | null;
  start_at: string;
  end_at: string;
  all_day: boolean;
  location?: string | null;
  reminder_minutes: number;
}
