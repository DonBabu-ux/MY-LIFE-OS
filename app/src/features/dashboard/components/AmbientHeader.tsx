import React from "react";
import {
  Image,
  StyleSheet,
  Text as RNText,
  TouchableOpacity,
  View,
} from "react-native";
import { myos } from "@design";
import { Icon } from "../../../components";
import headerLandscape from "../../../../assets/illustrations/header-landscape.webp";
import defaultAvatar from "../../../../assets/illustrations/avatar.webp";
import { GradientSurface } from "./GradientSurface";

export type AmbientHeaderProps = {
  greeting: string;
  date: string;
  profileImageUri?: string | null;
  syncEnabled?: boolean;
  onSearch: () => void;
  onNotifications: () => void;
  onSettings: () => void;
  onProfile?: () => void;
};

const splitGreeting = (greeting: string) => {
  const comma = greeting.indexOf(",");
  if (comma === -1) return { salutation: greeting, name: "" };
  return {
    salutation: greeting.slice(0, comma + 1),
    name: greeting.slice(comma + 1).trim(),
  };
};

export const AmbientHeader: React.FC<AmbientHeaderProps> = ({
  greeting,
  date,
  profileImageUri,
  syncEnabled = false,
  onSearch,
  onNotifications,
  onSettings,
  onProfile,
}) => {
  const { salutation, name } = splitGreeting(greeting);

  return (
    <View style={styles.header}>
      <Image
        source={headerLandscape}
        style={StyleSheet.absoluteFillObject}
        resizeMode="cover"
        accessibilityElementsHidden
        importantForAccessibility="no"
      />
      <View style={styles.darkOverlay} pointerEvents="none" />
      <GradientSurface
        stops={myos.headerFade}
        angle={90}
        style={styles.fade}
      />

      <View style={styles.controls}>
        <View style={styles.statusPill}>
          <View style={styles.statusDot} />
          <RNText style={styles.statusText}>
            {syncEnabled ? "Sync on" : "Offline"}
          </RNText>
        </View>
        <TouchableOpacity
          onPress={onNotifications}
          activeOpacity={0.7}
          hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
          accessibilityLabel="Notifications"
          style={styles.controlButton}
        >
          <Icon name="notifications-outline" size={19} color={myos.text} />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={onSearch}
          activeOpacity={0.7}
          hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
          accessibilityLabel="Search local data"
          style={styles.controlButton}
        >
          <Icon name="search" size={19} color={myos.text} />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={onSettings}
          activeOpacity={0.7}
          hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
          accessibilityLabel="Settings"
          style={styles.controlButton}
        >
          <Icon name="settings-outline" size={19} color={myos.text} />
        </TouchableOpacity>
      </View>

      <View style={styles.identity}>
        <TouchableOpacity
          onPress={onProfile}
          activeOpacity={0.85}
          disabled={!onProfile}
          accessibilityLabel="Profile"
          style={styles.avatarWrap}
        >
          <Image
            source={profileImageUri ? { uri: profileImageUri } : defaultAvatar}
            style={styles.avatar}
            resizeMode="cover"
          />
        </TouchableOpacity>
        <View style={styles.greetingBlock}>
          <RNText style={styles.salutation}>{salutation}</RNText>
          <RNText style={styles.name}>{name ? `${name} 👋` : "there 👋"}</RNText>
          <RNText style={styles.date}>{date}</RNText>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    height: 218,
    overflow: "hidden",
    backgroundColor: myos.bg,
  },
  darkOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(15,16,21,0.28)",
  },
  fade: { top: "auto", bottom: 0, height: "58%" },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 8,
    paddingTop: 14,
    paddingHorizontal: 20,
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: myos.radius.pill,
    backgroundColor: myos.glass,
    borderWidth: 1,
    borderColor: myos.border,
    marginRight: 4,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: myos.accent,
    shadowColor: myos.accent,
    shadowOpacity: 0.9,
    shadowRadius: 7,
    elevation: 5,
  },
  statusText: {
    color: myos.text,
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.3,
  },
  controlButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: myos.glass,
    borderWidth: 1,
    borderColor: myos.border,
  },
  identity: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    marginTop: 30,
  },
  avatarWrap: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: myos.accentBorder,
    shadowColor: myos.accent,
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  avatar: { width: 42, height: 42, borderRadius: 21 },
  greetingBlock: { flex: 1 },
  salutation: {
    color: myos.textSecondary,
    fontSize: myos.font.greeting,
    fontWeight: "500",
    letterSpacing: 0.1,
  },
  name: {
    color: myos.text,
    fontSize: myos.font.name,
    lineHeight: 34,
    fontWeight: "700",
    letterSpacing: -0.6,
    marginTop: 1,
  },
  date: {
    color: myos.textSecondary,
    fontSize: 12,
    marginTop: 3,
  },
});
