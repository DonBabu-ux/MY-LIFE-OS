import { subscriptionRepository } from "../../../db/repositories/subscriptionRepository";
import { userRepository } from "../../../db/repositories/userRepository";

export const subscriptionService = {
  /** Get the current subscription state for the default user. */
  getCurrentSubscription() {
    const user = userRepository.getProfile();
    return subscriptionRepository.getSubscriptionState(user.id);
  },

  /** Check if a feature is entitled for the current user. */
  hasEntitlement(featureKey: string): boolean {
    const user = userRepository.getProfile();
    return subscriptionRepository.hasEntitlement(user.id, featureKey);
  },

  /** Grant a feature entitlement locally (offline). */
  grantFeature(featureKey: string, expiresAt?: string | null): void {
    const user = userRepository.getProfile();
    subscriptionRepository.grantEntitlement({
      userId: user.id,
      featureKey,
      expiresAt,
      source: "offline",
    });
  },

  /** List all available packages. */
  listPackages() {
    return subscriptionRepository.allPackages();
  },
};