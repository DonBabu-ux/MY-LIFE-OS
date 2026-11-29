import React from "react";
import { Image, StyleSheet, type StyleProp, type ImageStyle } from "react-native";
import wallet from "../../../../assets/illustrations/wallet.webp";
import planner from "../../../../assets/illustrations/planner.webp";
import phone from "../../../../assets/illustrations/phone.webp";
import shoe from "../../../../assets/illustrations/shoe.webp";
import shoppingBag from "../../../../assets/illustrations/shopping-bag.webp";
import safe from "../../../../assets/illustrations/safe.webp";
import avatar from "../../../../assets/illustrations/avatar.webp";

export type IllustrationName =
  | "wallet"
  | "planner"
  | "phone"
  | "shoe"
  | "shoppingBag"
  | "safe"
  | "avatar";

const SOURCES: Record<IllustrationName, any> = {
  wallet,
  planner,
  phone,
  shoe,
  shoppingBag,
  safe,
  avatar,
};

export const illustrationSources = SOURCES;

export type IllustrationProps = {
  name: IllustrationName;
  size?: number;
  source?: any;
  style?: StyleProp<ImageStyle>;
};

export const Illustration: React.FC<IllustrationProps> = ({
  name,
  size = 96,
  source,
  style,
}) => (
  <Image
    source={source ?? SOURCES[name]}
    style={[styles.image, { width: size, height: size }, style]}
    resizeMode="contain"
    accessibilityElementsHidden
    importantForAccessibility="no"
  />
);

const styles = StyleSheet.create({
  image: { backgroundColor: "transparent" },
});
