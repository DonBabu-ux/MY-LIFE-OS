import React from "react";
import { ScrollView, StyleSheet, TextInput, TouchableOpacity, View } from "react-native";
import { myos } from "@design";
import { Screen, Header, Icon, Text } from "../../../components";
import { eventRepository } from "../../../db/repositories/eventRepository";
import type { EventRow } from "../../../db/types";
import { eventService } from "../services/eventService";

type Mode = "day" | "week" | "month";

const pad = (value: number) => String(value).padStart(2, "0");
const dayKey = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const fromKey = (key: string) => new Date(`${key}T00:00:00`);
const addDays = (key: string, days: number) => {
  const date = fromKey(key);
  date.setDate(date.getDate() + days);
  return dayKey(date);
};
const startOfWeek = (key: string) => {
  const date = fromKey(key);
  const monday = (date.getDay() + 6) % 7;
  return addDays(key, -monday);
};
const monthGrid = (key: string) => {
  const date = fromKey(key);
  const first = new Date(date.getFullYear(), date.getMonth(), 1);
  const gridStart = startOfWeek(dayKey(first));
  return Array.from({ length: 42 }, (_, index) => addDays(gridStart, index));
};

export const EventsScreen: React.FC = () => {
  const [mode, setMode] = React.useState<Mode>("day");
  const [selected, setSelected] = React.useState(dayKey(new Date()));
  const [events, setEvents] = React.useState<EventRow[]>(() => eventRepository.all());
  const [title, setTitle] = React.useState("");
  const [startAt, setStartAt] = React.useState(`${dayKey(new Date())}T09:00`);
  const [endAt, setEndAt] = React.useState(`${dayKey(new Date())}T10:00`);
  const [location, setLocation] = React.useState("");
  const [showForm, setShowForm] = React.useState(false);

  const refresh = React.useCallback(() => setEvents(eventRepository.all()), []);

  const visibleEvents = React.useMemo(() => {
    if (mode === "day") return events.filter((event) => event.start_at.slice(0, 10) === selected);
    if (mode === "week") {
      const start = startOfWeek(selected);
      const end = addDays(start, 6);
      return events.filter((event) => {
        const key = event.start_at.slice(0, 10);
        return key >= start && key <= end;
      });
    }
    const prefix = selected.slice(0, 7);
    return events.filter((event) => event.start_at.startsWith(prefix));
  }, [events, mode, selected]);

  const addEvent = () => {
    try {
      eventService.save({
        title,
        startAt: new Date(startAt).toISOString(),
        endAt: new Date(endAt).toISOString(),
        location: location || null,
      });
      setTitle("");
      setLocation("");
      setShowForm(false);
      refresh();
    } catch {
      // Invalid input is not persisted.
    }
  };

  const shift = (direction: number) => {
    if (mode === "day") setSelected(addDays(selected, direction));
    else if (mode === "week") setSelected(addDays(selected, direction * 7));
    else {
      const date = fromKey(selected);
      date.setMonth(date.getMonth() + direction);
      setSelected(dayKey(date));
    }
  };

  const grid = mode === "month" ? monthGrid(selected) : [];
  const counts = React.useMemo(() => {
    const map = new Map<string, number>();
    events.forEach((event) => {
      const key = event.start_at.slice(0, 10);
      map.set(key, (map.get(key) ?? 0) + 1);
    });
    return map;
  }, [events]);

  return (
    <Screen style={[styles.screen, { backgroundColor: myos.bg }]} edges={["top", "bottom"]}>
      <Header
        title="Events"
        subtitle="Calendar and schedule"
        right={
          <TouchableOpacity style={styles.headerButton} onPress={() => setShowForm((value) => !value)}>
            <Icon name={showForm ? "close" : "add"} size={19} color={myos.accent} />
          </TouchableOpacity>
        }
      />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <View style={styles.modeRow}>
            {(["day", "week", "month"] as const).map((option) => (
              <TouchableOpacity
                key={option}
                style={[styles.modeChip, mode === option && styles.modeChipActive]}
                onPress={() => setMode(option)}
              >
                <Text variant="caption" style={mode === option ? styles.modeTextActive : styles.modeText}>
                  {option}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.navRow}>
            <TouchableOpacity onPress={() => shift(-1)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Icon name="chevron-back" size={18} color={myos.accent} />
            </TouchableOpacity>
            <Text variant="bodyStrong" style={styles.periodLabel}>
              {mode === "day"
                ? fromKey(selected).toDateString()
                : mode === "week"
                  ? `Week of ${fromKey(startOfWeek(selected)).toDateString()}`
                  : fromKey(selected).toLocaleDateString(undefined, { month: "long", year: "numeric" })}
            </Text>
            <TouchableOpacity onPress={() => shift(1)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Icon name="chevron-forward" size={18} color={myos.accent} />
            </TouchableOpacity>
          </View>

          {mode === "month" ? (
            <View style={styles.grid}>
              {grid.map((key) => {
                const count = counts.get(key) ?? 0;
                const inMonth = key.slice(0, 7) === selected.slice(0, 7);
                return (
                  <TouchableOpacity
                    key={key}
                    style={[styles.gridCell, key === selected && styles.gridCellActive]}
                    onPress={() => setSelected(key)}
                  >
                    <Text variant="caption" style={{ color: inMonth ? myos.text : myos.textMuted }}>
                      {Number(key.slice(8, 10))}
                    </Text>
                    {count > 0 ? <View style={styles.eventDot} /> : null}
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : null}
        </View>

        {showForm ? (
          <View style={styles.card}>
            <Text variant="bodyStrong" style={styles.sectionTitle}>
              New event
            </Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Event title"
              placeholderTextColor={myos.textMuted}
              style={styles.input}
            />
            <TextInput
              value={startAt}
              onChangeText={setStartAt}
              placeholder="Start (YYYY-MM-DDTHH:mm)"
              placeholderTextColor={myos.textMuted}
              style={styles.input}
            />
            <TextInput
              value={endAt}
              onChangeText={setEndAt}
              placeholder="End (YYYY-MM-DDTHH:mm)"
              placeholderTextColor={myos.textMuted}
              style={styles.input}
            />
            <TextInput
              value={location}
              onChangeText={setLocation}
              placeholder="Location (optional)"
              placeholderTextColor={myos.textMuted}
              style={styles.input}
            />
            <TouchableOpacity style={styles.primaryButton} onPress={addEvent}>
              <Text variant="bodyStrong" style={styles.buttonText}>
                Save event
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        <View style={styles.card}>
          <Text variant="bodyStrong" style={styles.sectionTitle}>
            Scheduled
          </Text>
          {visibleEvents.length === 0 ? (
            <Text variant="caption" color="textMuted">
              No events in this period.
            </Text>
          ) : (
            visibleEvents.map((event) => (
              <View key={event.id} style={styles.eventRow}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="bodyStrong" style={styles.eventTitle}>
                    {event.title}
                  </Text>
                  <Text variant="caption" color="textMuted">
                    {`${new Date(event.start_at).toLocaleString()} · ${new Date(event.end_at).toLocaleTimeString()}`}
                  </Text>
                  {event.location ? (
                    <Text variant="caption" color="textMuted">
                      {event.location}
                    </Text>
                  ) : null}
                </View>
                <TouchableOpacity
                  onPress={() => {
                    eventRepository.remove(event.id);
                    refresh();
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Icon name="trash-outline" size={17} color={myos.danger} />
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  headerButton: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: myos.accentWash,
  },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  card: {
    padding: 16,
    borderRadius: 20,
    gap: 12,
    backgroundColor: myos.surface,
    borderWidth: 1,
    borderColor: myos.border,
  },
  modeRow: { flexDirection: "row", gap: 6 },
  modeChip: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: myos.surfaceAlt,
  },
  modeChipActive: { backgroundColor: myos.accentWash, borderWidth: 1, borderColor: myos.accentBorder },
  modeText: { color: myos.textMuted },
  modeTextActive: { color: myos.accent },
  navRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  periodLabel: { color: myos.text, flex: 1, textAlign: "center" },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  gridCell: {
    width: "14.28%",
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    borderRadius: 10,
  },
  gridCellActive: { backgroundColor: myos.accentWash },
  eventDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: myos.accent },
  sectionTitle: { color: myos.text },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: myos.border,
    backgroundColor: myos.surfaceAlt,
    color: myos.text,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  primaryButton: {
    alignItems: "center",
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: myos.accent,
  },
  buttonText: { color: "#FFFFFF", fontWeight: "700" },
  eventRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: myos.divider,
  },
  eventTitle: { color: myos.text },
});
