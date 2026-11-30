import { BaseEntity } from "./Common";

export interface MpesaAccount extends BaseEntity {
  phone_number: string;
  registered: boolean;
  consent_given: boolean;
  last_sms_at?: string | null;
  balance_minor: number;
  currency: string;
  note?: string | null;
}