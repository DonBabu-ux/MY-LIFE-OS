import React, { useEffect, useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useTheme } from "@design";
import { useDatabaseState } from "../state/databaseState";
import {
  Badge,
  Card,
  Chip,
  GlassCard,
  Header,
  Icon,
  Input,
  Screen,
  Text,
} from "../components";
import { Routes } from "../navigation/routes";
import {
  globalSearch,
  type SearchEntityKind,
  type SearchHit,
  type SearchScope,
} from "../services/search/globalSearch";

const SCOPES: Array<{ value: SearchScope; label: string }> = [
  { value: "all", label: "All" },
  { value: "transactions", label: "Money" },
  { value: "receipts", label: "Receipts" },
  { value: "notes", label: "Notes" },
  { value: "diary", label: "Diary" },
  { value: "tasks", label: "Tasks" },
  { value: "shopping", label: "Shopping" },
  { value: "contacts", label: "Contacts" },
];

const KIND_META: Record<
  SearchEntityKind,
  { label: string; icon: string; color: string }
> = {
  transactions: { label: "Money", icon: "cash", color: "#10B981" },
  receipts: { label: "Receipt", icon: "receipt", color: "#F59E0B" },
  notes: { label: "Note", icon: "document-text-outline", color: "#8B5CF6" },
  diary: { label: "Diary", icon: "book-outline", color: "#9A86E8" },
  tasks: { label: "Task", icon: "checkbox-outline", color: "#6366F1" },
  shopping: { label: "Shopping", icon: "cart-outline", color: "#06B6D4" },
  contacts: { label: "Contact", icon: "person", color: "#3B82F6" },
};

const formatAmount = (hit: SearchHit): string | null => {
  if (hit.amountMinor === undefined) return null;
  const sign = hit.amountMinor < 0 ? "-" : "";
  return `${sign}${(Math.abs(hit.amountMinor) / 100).toFixed(2)} ${hit.currency ?? "KES"}`;
};

export const GlobalSearchScreen: React.FC = () => {
  const theme = useTheme();
  const navigation = useNavigation<any>();
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<SearchScope>("all");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const databaseStatus = useDatabaseState((s) => s.status);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 160);
    return () => clearTimeout(timer);
  }, [query]);

  const results = useMemo(() => {
    if (databaseStatus !== "CONNECTED") return [];
    try {
      return globalSearch(debouncedQuery, scope);
    } catch {
      return [];
    }
  }, [debouncedQuery, scope, databaseStatus]);

  const openResult = (hit: SearchHit): void => {
    const common = { screen: Routes.Main } as const;
    switch (hit.kind) {
      case "transactions":
        navigation.navigate(common.screen, {
          screen: Routes.TabMoney,
          params: { screen: Routes.TransactionDetail, params: { id: hit.id } },
        });
        break;
      case "receipts":
        navigation.navigate(common.screen, {
          screen: Routes.TabMoney,
          params: { screen: Routes.ReceiptDetail, params: { id: hit.id } },
        });
        break;
      case "notes":
        navigation.navigate(common.screen, {
          screen: Routes.TabVault,
          params: { screen: Routes.NoteEditor, params: { id: hit.id } },
        });
        break;
      case "diary":
        navigation.navigate(common.screen, {
          screen: Routes.TabVault,
          params: { screen: Routes.DiaryEditor, params: { id: hit.id } },
        });
        break;
      case "tasks":
        navigation.navigate(common.screen, {
          screen: Routes.TabPlan,
          params: { screen: Routes.TaskDetail, params: { id: hit.id } },
        });
        break;
      case "shopping":
        navigation.navigate(common.screen, {
          screen: Routes.TabMoney,
          params: {
            screen: Routes.ShoppingListDetail,
            params: { id: hit.parentId ?? hit.id },
          },
        });
        break;
      case "contacts":
        navigation.navigate(common.screen, {
          screen: Routes.TabMore,
          params: { screen: Routes.ContactDetail, params: { id: hit.id } },
        });
        break;
    }
  };

  const ready =
    debouncedQuery.trim().length >= 2 && databaseStatus === "CONNECTED";

  return (
    <Screen edges={["top", "bottom"]} keyboardAvoid style={styles.screen}>
      <Header
        title="Search"
        subtitle="Find anything stored on this device"
        showBack
        onBack={() => navigation.goBack()}
        right={<Badge label="Local only" variant="neutral" size="small" />}
      />

      <GlassCard intensity="subtle" style={styles.searchBox}>
        <Input
          autoFocus
          value={query}
          onChangeText={setQuery}
          placeholder="Search money, notes, tasks, contacts…"
          returnKeyType="search"
          autoCorrect={false}
          accessibilityLabel="Search local data"
        />
      </GlassCard>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scopes}
      >
        {SCOPES.map((item) => (
          <Chip
            key={item.value}
            label={item.label}
            selected={scope === item.value}
            onPress={() => setScope(item.value)}
          />
        ))}
      </ScrollView>

      {!ready ? (
        <Card style={styles.emptyCard}>
          <Icon name="search" size={28} color={theme.colors.accent} />
          <Text variant="bodyStrong" color="text" style={styles.emptyTitle}>
            Search your private data
          </Text>
          <Text variant="caption" color="textMuted" style={styles.emptyText}>
            {databaseStatus !== "CONNECTED"
              ? "Local data is still preparing. Search will become available automatically — nothing is sent anywhere."
              : "Type at least two characters. Everything is matched locally in encrypted SQLite — nothing is sent anywhere."}
          </Text>
        </Card>
      ) : results.length === 0 ? (
        <Card style={styles.emptyCard}>
          <Text variant="bodyStrong" color="text" style={styles.emptyTitle}>
            No matches
          </Text>
          <Text variant="caption" color="textMuted" style={styles.emptyText}>
            No local records matched “{debouncedQuery.trim()}”. Try a different
            word or category.
          </Text>
        </Card>
      ) : (
        <ScrollView
          style={styles.results}
          contentContainerStyle={styles.resultsContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Text variant="captionStrong" color="textMuted" style={styles.count}>
            {results.length} {results.length === 1 ? "result" : "results"}
          </Text>
          {results.map((hit) => {
            const meta = KIND_META[hit.kind];
            const amount = formatAmount(hit);
            return (
              <Pressable
                key={`${hit.kind}:${hit.id}`}
                onPress={() => openResult(hit)}
                style={({ pressed }) => [
                  styles.resultPressable,
                  { opacity: pressed ? 0.75 : 1 },
                ]}
              >
                <GlassCard intensity="subtle" style={styles.resultCard}>
                  <View
                    style={[
                      styles.resultIcon,
                      { backgroundColor: `${meta.color}1F` },
                    ]}
                  >
                    <Icon name={meta.icon} size={20} color={meta.color} />
                  </View>
                  <View style={styles.resultText}>
                    <View style={styles.resultTitleRow}>
                      <Text
                        variant="bodyStrong"
                        color="text"
                        numberOfLines={1}
                        style={styles.resultTitle}
                      >
                        {hit.title}
                      </Text>
                      {amount ? (
                        <Text variant="captionStrong" color="accent">
                          {amount}
                        </Text>
                      ) : null}
                    </View>
                    <Text
                      variant="caption"
                      color="textMuted"
                      numberOfLines={2}
                      style={styles.resultSubtitle}
                    >
                      {hit.subtitle || meta.label}
                    </Text>
                  </View>
                  <Badge label={meta.label} variant="neutral" size="small" />
                </GlassCard>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    </Screen>
  );
};

const styles = StyleSheet.create({
  screen: { paddingHorizontal: 16 },
  searchBox: { padding: 8, marginBottom: 12 },
  scopes: { gap: 8, paddingBottom: 14 },
  results: { flex: 1 },
  resultsContent: { gap: 10, paddingBottom: 24 },
  count: { marginBottom: 2 },
  emptyCard: {
    alignItems: "center",
    gap: 10,
    padding: 28,
    marginTop: 12,
  } as ViewStyle,
  emptyTitle: { textAlign: "center" } as TextStyle,
  emptyText: { textAlign: "center", lineHeight: 19 } as TextStyle,
  resultPressable: { width: "100%" },
  resultCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  resultIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  resultText: { flex: 1, gap: 3 },
  resultTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  resultTitle: { flexShrink: 1 },
  resultSubtitle: { lineHeight: 17 },
});
