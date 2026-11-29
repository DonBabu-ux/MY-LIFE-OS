import React from "react";
import {
  StyleSheet,
  Text as RNText,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { myos } from "@design";
import { Icon, Text } from "../../../components";

export type SectionHeaderProps = {
  icon: string;
  title: string;
  right?: React.ReactNode;
};

export const SectionHeader: React.FC<SectionHeaderProps> = ({ icon, title, right }) => (
  <View style={styles.headerRow}>
    <View style={styles.titleRow}>
      <View style={styles.iconBox}>
        <Icon name={icon} size={17} color={myos.accent} />
      </View>
      <RNText
        style={{
          color: myos.text,
          fontSize: myos.font.section,
          lineHeight: 25,
          fontWeight: "700",
          letterSpacing: -0.3,
        }}
      >
        {title}
      </RNText>
    </View>
    {right}
  </View>
);

export type PillTone = "accent" | "green" | "neutral" | "lavender" | "danger";

export type PillProps = {
  label: string;
  tone?: PillTone;
  style?: StyleProp<ViewStyle>;
};

const TONE_COLORS: Record<PillTone, string> = {
  accent: myos.accentSecondary,
  green: myos.success,
  neutral: myos.textSecondary,
  lavender: myos.accentSecondary,
  danger: myos.danger,
};

export const Pill: React.FC<PillProps> = ({ label, tone = "neutral", style }) => (
  <View style={[styles.pill, style]}>
    <RNText style={[styles.pillText, { color: TONE_COLORS[tone] }]}>{label}</RNText>
  </View>
);

export type CardFooterProps = {
  left: string;
  leftIcon?: string;
  leftIconColor?: string;
  action: string;
  onPress?: () => void;
};

export const CardFooter: React.FC<CardFooterProps> = ({
  left,
  leftIcon,
  leftIconColor,
  action,
  onPress,
}) => (
  <View style={styles.footerWrap}>
    <View style={styles.divider} />
    <View style={styles.footerRow}>
      <View style={styles.footerLeft}>
        {leftIcon ? (
          <Icon name={leftIcon} size={14} color={leftIconColor ?? myos.textMuted} />
        ) : null}
        <Text variant="caption" style={{ color: myos.textMuted, flexShrink: 1 }}>
          {left}
        </Text>
      </View>
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={onPress}
        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
        style={styles.actionRow}
      >
        <RNText style={styles.actionText}>
          {action}
          <RNText style={{ color: myos.accent }}> →</RNText>
        </RNText>
      </TouchableOpacity>
    </View>
  </View>
);

export const Value: React.FC<{
  children: React.ReactNode;
  color?: string;
  size?: number;
  style?: any;
}> = ({ children, color = myos.text, size = myos.font.value, style }) => (
  <RNText
    style={[
      {
        color,
        fontSize: size,
        lineHeight: Math.round(size * 1.18),
        fontWeight: "700",
        letterSpacing: -0.8,
      },
      style,
    ]}
  >
    {children}
  </RNText>
);

export const BodyText: React.FC<{
  children: React.ReactNode;
  color?: string;
  strong?: boolean;
  numberOfLines?: number;
  style?: any;
}> = ({ children, color = myos.text, strong, numberOfLines, style }) => (
  <RNText
    numberOfLines={numberOfLines}
    style={[
      {
        color,
        fontSize: strong ? myos.font.cardValue : myos.font.support,
        lineHeight: strong ? 24 : 18,
        fontWeight: strong ? "600" : "400",
      },
      style,
    ]}
  >
    {children}
  </RNText>
);

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 14,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flexShrink: 1,
  },
  iconBox: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: myos.accentWash,
    borderWidth: 1,
    borderColor: myos.accentBorder,
  },
  pill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: myos.radius.pill,
    backgroundColor: myos.whiteWash,
    borderWidth: 1,
    borderColor: myos.divider,
  },
  pillText: {
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.2,
  },
  footerWrap: { marginTop: 14 },
  divider: {
    height: 1,
    backgroundColor: myos.divider,
    marginBottom: 12,
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  footerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 1,
  },
  actionRow: { paddingVertical: 2 },
  actionText: {
    color: myos.accentSecondary,
    fontSize: myos.font.support,
    fontWeight: "600",
  },
});
