/**
 * Security bootstrap. Keystore and PIN are initialized lazily by the security
 * services so no sensitive material is created before onboarding.
 */
export const initSecurity = async (): Promise<void> => {
  return;
};
