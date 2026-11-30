import { BaseEntity } from "./Common";

export type ReminderRepeatRule = "none" | "daily" | "weekly" | "monthly";

export interface StandaloneReminder extends BaseEntity {
  title: string;
  note?: string | null;
  fire_at: string;
  repeat_rule: ReminderRepeatRule;
  enabled: boolean;
  fired: boolean;
}
