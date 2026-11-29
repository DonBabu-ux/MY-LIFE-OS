import React, { useEffect, useState } from "react";
import { Alert, ScrollView, StyleSheet, TextInput, TouchableOpacity, View } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import DocumentPicker from "react-native-document-picker";
import { useTheme } from "@design";
import { Badge, Button, Chip, GlassCard, Header, Text } from "../../../components";
import { Screen } from "../../../components/layout/Screen";
import { Routes } from "../../../navigation/routes";
import {
  createWorkbookDocument,
  describeWorkbookInsights,
  evaluateWhitelistedFormula,
  exportBarChartSvg,
  exportWorkbookAsCsv,
  importExternalFile,
  readWorkbookDocument,
  updateWorkbookDocument,
  type SheetCell,
  type SheetMatrix,
} from "../../../services/office";

const MIN_ROWS = 10;
const MIN_COLUMNS = 6;

const columnLabel = (index: number): string => {
  let value = index + 1;
  let label = "";
  while (value > 0) {
    const remainder = (value - 1) % 26;
    label = String.fromCharCode(65 + remainder) + label;
    value = Math.floor((value - 1) / 26);
  }
  return label;
};

const normalizeRows = (input: SheetMatrix): SheetMatrix => {
  const rowCount = Math.max(MIN_ROWS, input.length);
  const columnCount = Math.max(MIN_COLUMNS, input.reduce((max, row) => Math.max(max, row.length), 0));
  return Array.from({ length: rowCount }, (_, rowIndex) =>
    Array.from({ length: columnCount }, (_, columnIndex) => input[rowIndex]?.[columnIndex] ?? null),
  );
};

const blankRows = (): SheetMatrix => normalizeRows([["Item", "Quantity", "Price"], ["Example", 1, 100]]);

const displayCell = (cell: SheetCell, rows: SheetMatrix): string => {
  if (typeof cell === "string" && cell.startsWith("=")) {
    const result = evaluateWhitelistedFormula(cell, rows);
    return result.supported && typeof result.value === "number" ? String(result.value) : cell;
  }
  return cell === null ? "" : String(cell);
};

export const MySheetsScreen: React.FC = () => {
  const theme = useTheme();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const initialId = route.params?.id as string | undefined;

  const [documentId, setDocumentId] = useState<string | null>(initialId ?? null);
  const [title, setTitle] = useState("New spreadsheet");
  const [sheetName, setSheetName] = useState("Sheet1");
  const [rows, setRows] = useState<SheetMatrix>(blankRows());
  const [selected, setSelected] = useState({ row: 0, column: 0 });
  const [cellText, setCellText] = useState("Item");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!initialId) return;
    void (async () => {
      try {
        const loaded = await readWorkbookDocument(initialId);
        setDocumentId(initialId);
        setTitle(String(loaded.document.title));
        const first = loaded.sheets[0];
        if (first) {
          setSheetName(first.name);
          setRows(normalizeRows(first.rows));
        }
      } catch (error) {
        Alert.alert("Could not open workbook", error instanceof Error ? error.message : String(error));
      }
    })();
  }, [initialId]);

  useEffect(() => {
    const raw = rows[selected.row]?.[selected.column] ?? null;
    setCellText(raw === null ? "" : String(raw));
  }, [selected, rows]);

  const patchCell = (value: string): void => {
    const trimmed = value.trim();
    const converted: SheetCell = trimmed === "" ? null : Number.isFinite(Number(trimmed)) ? Number(trimmed) : value;
    setRows((current) => current.map((row, rowIndex) =>
      rowIndex === selected.row ? row.map((cell, columnIndex) => (columnIndex === selected.column ? converted : cell)) : row,
    ));
  };

  const importWorkbook = async () => {
    try {
      const result = await DocumentPicker.pickSingle({ copyTo: "cachesDirectory" });
      const sourcePath = (result as any).fileCopyUri ?? result.uri;
      const name = result.name ?? `workbook-${Date.now()}`;
      const extension = name.split(".").pop()?.toLowerCase() ?? "";
      if (!["xlsx", "xls", "csv"].includes(extension)) {
        throw new Error("Choose an XLSX, XLS or CSV file.");
      }
      const id = await importExternalFile({ sourcePath, name });
      const loaded = await readWorkbookDocument(id);
      const first = loaded.sheets[0];
      setDocumentId(id);
      setTitle(String(loaded.document.title));
      setSheetName(first?.name ?? "Sheet1");
      setRows(normalizeRows(first?.rows ?? []));
      Alert.alert("Imported", "The workbook is open in the local grid editor. Complex styles/formulas may not be preserved.");
    } catch (error) {
      if (DocumentPicker.isCancel(error)) return;
      Alert.alert("Import failed", error instanceof Error ? error.message : String(error));
    }
  };

  const saveWorkbook = async (): Promise<string | null> => {
    setBusy(true);
    try {
      const sheets = [{ name: sheetName.trim() || "Sheet1", rows }];
      let id = documentId;
      if (id) {
        await updateWorkbookDocument(id, { title: title.trim() || "Workbook", sheets });
      } else {
        id = await createWorkbookDocument({ title: title.trim() || "Workbook", sheets, sourceKind: "sheets_grid" });
        setDocumentId(id);
      }
      return id;
    } catch (error) {
      Alert.alert("Save failed", error instanceof Error ? error.message : String(error));
      return null;
    } finally {
      setBusy(false);
    }
  };

  const chartData = (() => {
    const header = rows[0] ?? [];
    const target = header.findIndex((cell) => typeof cell === "number" || (typeof cell === "string" && /qty|amount|price|value|score/i.test(cell)));
    const column = target >= 0 ? target : 1;
    const values: number[] = [];
    const labels: string[] = [];
    rows.slice(1).forEach((row, index) => {
      const raw = row[column];
      if (typeof raw === "number" && Number.isFinite(raw)) {
        values.push(raw);
        labels.push(String(row[0] ?? index + 1));
      }
    });
    return { values: values.slice(0, 12), labels: labels.slice(0, 12) };
  })();

  const selectedFormula = typeof cellText === "string" && cellText.startsWith("=")
    ? evaluateWhitelistedFormula(cellText, rows)
    : null;
  const insights = describeWorkbookInsights([{ name: sheetName, rows }]).slice(0, 8);
  const maxChartValue = Math.max(1, ...chartData.values.map((value) => Math.abs(value)));

  return (
    <Screen edges={["top"]} style={styles.screen}>
      <Header
        title="MySheets"
        subtitle="Local grid, whitelisted formulas and charts"
        showBack
        onBack={() => navigation.goBack()}
        right={<Badge label="SheetJS CE" variant="accent" size="small" />}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <GlassCard intensity="regular" style={styles.card}>
          <TextInput value={title} onChangeText={setTitle} placeholder="Workbook title" placeholderTextColor={theme.colors.textMuted} style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border }]} />
          <TextInput value={sheetName} onChangeText={setSheetName} placeholder="Sheet name" placeholderTextColor={theme.colors.textMuted} style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border }]} />
          <View style={styles.row}>
            <Button label="Import XLSX/CSV" size="small" variant="secondary" onPress={importWorkbook} disabled={busy} />
            <Button label="Save XLSX" size="small" onPress={() => void saveWorkbook().then((id) => { if (id) navigation.navigate(Routes.OfficeDocument, { id }); })} loading={busy} />
            <Button
              label="Export CSV"
              size="small"
              variant="secondary"
              disabled={busy}
              onPress={async () => {
                const id = await saveWorkbook();
                if (!id) return;
                const exported = await exportWorkbookAsCsv(id);
                navigation.navigate(Routes.OfficeDocument, { id: exported.id });
              }}
            />
          </View>
          <Text variant="caption" color="textMuted">
            Offline formulas: =SUM/AVERAGE/MIN/MAX/COUNT(A1:A10). Exported cells contain computed values; the formula
            map is kept in local metadata. This is not Excel-compatible calculation or macro support.
          </Text>
        </GlassCard>

        <GlassCard intensity="regular" style={styles.card}>
          <Text variant="bodyStrong">Grid</Text>
          <ScrollView horizontal style={styles.gridScroll}>
            <View>
              <View style={styles.gridRow}>
                <View style={styles.corner} />
                {rows[0]?.map((_, column) => (
                  <View key={column} style={styles.headerCell}><Text variant="captionStrong">{columnLabel(column)}</Text></View>
                ))}
              </View>
              {rows.map((row, rowIndex) => (
                <View key={rowIndex} style={styles.gridRow}>
                  <View style={styles.rowHeader}><Text variant="captionStrong">{rowIndex + 1}</Text></View>
                  {row.map((cell, columnIndex) => {
                    const isSelected = selected.row === rowIndex && selected.column === columnIndex;
                    return (
                      <TouchableOpacity
                        key={columnIndex}
                        onPress={() => setSelected({ row: rowIndex, column: columnIndex })}
                        style={[styles.cell, isSelected && { borderColor: theme.colors.accent, backgroundColor: `${theme.colors.accent}18` }]}
                      >
                        <Text variant="caption" numberOfLines={1}>{displayCell(cell, rows)}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ))}
            </View>
          </ScrollView>
          <View style={styles.row}>
            <Button label="Add row" size="small" variant="secondary" onPress={() => setRows((current) => [...current, Array(Math.max(MIN_COLUMNS, current[0]?.length ?? 0)).fill(null)])} />
            <Button label="Add column" size="small" variant="secondary" onPress={() => setRows((current) => current.map((row) => [...row, null]))} />
          </View>
        </GlassCard>

        <GlassCard intensity="regular" style={styles.card}>
          <Text variant="bodyStrong">Cell {columnLabel(selected.column)}{selected.row + 1}</Text>
          <TextInput value={cellText} onChangeText={(value) => { setCellText(value); patchCell(value); }} placeholder="Value or whitelisted formula" placeholderTextColor={theme.colors.textMuted} style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border }]} />
          {selectedFormula ? (
            <Text variant="caption" color={selectedFormula.supported ? "success" : "warning"}>
              {selectedFormula.supported ? `Result: ${selectedFormula.value ?? 0}` : selectedFormula.error}
            </Text>
          ) : null}
          <View style={styles.row}>
            {(["SUM", "AVERAGE", "MIN", "MAX", "COUNT"] as const).map((fn) => (
              <Chip key={fn} label={fn} selected={false} onPress={() => { const value = `=${fn}(A2:A${Math.max(2, rows.length)})`; setCellText(value); patchCell(value); }} />
            ))}
          </View>
        </GlassCard>

        <GlassCard intensity="regular" style={styles.card}>
          <Text variant="bodyStrong">Insights</Text>
          {insights.map((insight, index) => (
            <Text key={index} variant="caption" color="textMuted">{insight.label}: {insight.value}</Text>
          ))}
        </GlassCard>

        <GlassCard intensity="regular" style={styles.card}>
          <Text variant="bodyStrong">Chart</Text>
          <View style={styles.chart}>
            {chartData.values.map((value, index) => (
              <View key={index} style={styles.chartColumn}>
                <View style={[styles.chartBar, { height: Math.max(3, (Math.abs(value) / maxChartValue) * 110) }]} />
                <Text variant="caption" color="textMuted" numberOfLines={1}>{chartData.labels[index]}</Text>
              </View>
            ))}
            {chartData.values.length === 0 ? <Text variant="caption" color="textMuted">Add numeric values to preview a bar chart.</Text> : null}
          </View>
          <Button
            label="Export chart SVG"
            size="small"
            variant="secondary"
            disabled={chartData.values.length === 0}
            onPress={async () => {
              const exported = await exportBarChartSvg({ title: `${title} chart`, values: chartData.values, labels: chartData.labels, sourceId: documentId ?? undefined });
              navigation.navigate(Routes.OfficeDocument, { id: exported.id });
            }}
          />
        </GlassCard>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  card: { padding: 16, gap: 10 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10 },
  row: { flexDirection: "row", gap: 8, flexWrap: "wrap", alignItems: "center" },
  gridScroll: { maxHeight: 320 },
  gridRow: { flexDirection: "row" },
  corner: { width: 40, height: 34, borderWidth: StyleSheet.hairlineWidth, borderColor: "#8884" },
  headerCell: { width: 96, height: 34, borderWidth: StyleSheet.hairlineWidth, borderColor: "#8884", alignItems: "center", justifyContent: "center" },
  rowHeader: { width: 40, height: 34, borderWidth: StyleSheet.hairlineWidth, borderColor: "#8884", alignItems: "center", justifyContent: "center" },
  cell: { width: 96, minHeight: 34, borderWidth: StyleSheet.hairlineWidth, borderColor: "#8884", justifyContent: "center", paddingHorizontal: 6 },
  chart: { flexDirection: "row", gap: 8, alignItems: "flex-end", minHeight: 140 },
  chartColumn: { width: 34, alignItems: "center", gap: 4 },
  chartBar: { width: 24, backgroundColor: "#3B82F6", borderTopLeftRadius: 4, borderTopRightRadius: 4 },
});
