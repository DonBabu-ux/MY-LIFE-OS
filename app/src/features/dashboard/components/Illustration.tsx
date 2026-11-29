import React from "react";
import { useWindowDimensions, type StyleProp, type ViewStyle } from "react-native";
import type { SvgProps } from "react-native-svg";
import WalletIllustration from "../../../../assets/illustrations/wallet-illustration.svg";
import PlannerIllustration from "../../../../assets/illustrations/planner-illustration.svg";
import PhoneIllustration from "../../../../assets/illustrations/phone-usage-illustration.svg";
import ActivityIllustration from "../../../../assets/illustrations/activity-illustration.svg";
import ShoppingIllustration from "../../../../assets/illustrations/shopping-illustration.svg";
import VaultIllustration from "../../../../assets/illustrations/vault-illustration.svg";

export type IllustrationName =
  | "wallet"
  | "planner"
  | "phone"
  | "shoe"
  | "shoppingBag"
  | "safe";

const SOURCES: Record<IllustrationName, React.ComponentType<SvgProps>> = {
  wallet: WalletIllustration,
  planner: PlannerIllustration,
  phone: PhoneIllustration,
  shoe: ActivityIllustration,
  shoppingBag: ShoppingIllustration,
  safe: VaultIllustration,
};

export const illustrationSources = SOURCES;

export type IllustrationProps = {
  name: IllustrationName;
  size?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * Large custom M.Y.O.S. feature artwork. These are standalone SVG assets,
 * separate from the small Lucide-style interface icons.
 */
export const Illustration: React.FC<IllustrationProps> = ({
  name,
  size = 96,
  style,
}) => {
  const Asset = SOURCES[name];
  const { width: screenWidth } = useWindowDimensions();
  const scale = Math.min(1, Math.max(0.78, screenWidth / 390));
  const scaled = Math.round(size * scale);

  return (
    <Asset
      width={scaled}
      height={scaled}
      style={style}
      accessible={false}
      importantForAccessibility="no"
    />
  );
};
