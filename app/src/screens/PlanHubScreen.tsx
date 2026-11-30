import React from "react";
import { ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { myos } from "@design";
import { Screen, Header, Icon, Text } from "../components";
import { Routes } from "../navigation/routes";

export const PlanHubScreen: React.FC = () => {
  const navigation = useNavigation<any>();

  const sections = [
    {
      title: "Tasks",
      caption: "Due dates, priorities, reminders and recurrence",
      icon: "checkbox-outline",
      onPress: () => navigation.navigate(Routes.DayView),
    },
    {
      title: "Agenda & upcoming",
      caption: "Today's schedule and upcoming items",
      icon: "calendar-outline",
      onPress: () => navigation.navigate(Routes.Upcoming),
    },
    {
      title: "Diary",
      caption: "Private journal with calendar browsing",
      icon: "book-open-outline",
      onPress: () => navigation.navigate(Routes.TabVault, { screen: Routes.DiaryTimeline }),
    },
    {
      title: "Notes",
      caption: "Create, edit and organize notes",
      icon: "document-outline",
      onPress: () => navigation.navigate(Routes.TabVault, { screen: Routes.NotesList }),
    },
    {
      title: "Reminders",
      caption: "Standalone alerts and recurring reminders",
      icon: "alarm-outline",
      onPress: () => navigation.navigate(Routes.Reminders),
    },
    {
      title: "Events",
      caption: "Day, week and month calendar",
      icon: "calendar-days-outline",
      onPress: () => navigation.navigate(Routes.Events),
    },
    {
      title: "Shopping",
      caption: "Lists, quantities and estimated totals",
      icon: "cart-outline",
      onPress: () => navigation.navigate(Routes.TabMoney, { screen: Routes.ShoppingLists }),
    },
  ];

  return (
    <Screen style={[styles.screen, { backgroundColor: myos.bg }]} edges={["top", "bottom"]}>
      <Header title="Plan" subtitle="Tasks, agenda and organization" />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text variant="captionStrong" color="textMuted" style={styles.sectionTitle}>
          ORGANIZE YOUR DAY
        </Text>

        <View style={styles.card}>
          {sections.map((section, index) => (
            <React.Fragment key={section.title}>
              {index > 0 ? <View style={styles.divider} /> : null}
              <TouchableOpacity style={styles.row} onPress={section.onPress} activeOpacity={0.75}>
                <View style={styles.iconBox}>
                  <Icon name={section.icon} size={19} color={myos.accent} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="bodyStrong" style={styles.rowTitle}>
                    {section.title}
                  </Text>
                  <Text variant="caption" color="textMuted">
                    {section.caption}
                  </Text>
                </View>
                <Icon name="chevron-forward" size={16} color={myos.textMuted} />
              </TouchableOpacity>
            </React.Fragment>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  sectionTitle: { fontSize: 11, letterSpacing: 0.8 },
  card: {
    padding: 4,
    borderRadius: 20,
    backgroundColor: myos.surface,
    borderWidth: 1,
    borderColor: myos.border,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: myos.accentWash,
  },
  rowTitle: { color: myos.text },
  divider: { height: 1, backgroundColor: myos.divider, marginHorizontal: 14 },
});
