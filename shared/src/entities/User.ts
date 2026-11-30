import { BaseEntity } from "./Common";

export interface User extends BaseEntity {
  displayName: string;
  callerVisibility: boolean; // 0 = hidden, 1 = visible
}