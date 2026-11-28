import { otaService } from "../services/ota/otaService";

/**
 * Reads (but never applies) staged OTA state. A missing or failing native OTA
 * module is non-critical and does not affect offline-first functionality.
 */
export const initOta = async (): Promise<void> => {
  await otaService.getState();
};
