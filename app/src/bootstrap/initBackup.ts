/**
 * Backup is user-triggered. Startup only makes the local backup service
 * available; it never creates, overwrites or deletes a backup automatically.
 */
export const initBackup = async (): Promise<void> => {
  return;
};
