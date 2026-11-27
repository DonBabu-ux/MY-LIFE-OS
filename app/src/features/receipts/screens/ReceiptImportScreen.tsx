import React, { useState, useEffect } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useTheme } from "@design";
import {
  Screen,
  Header,
  Card,
  Text,
  Button,
  Icon,
  Badge,
  Input,
  useToast,
} from "../../../components";
import { Routes } from "../../../navigation/routes";
import { useReceiptsStore } from "../state/receiptsSlice";
import { useFinanceStore } from "../../finance/state/financeSlice";
import { ReceiptSource, TransactionType } from "@shared/enums";

type ImportSource = "camera" | "gallery" | "file";

export const ReceiptImportScreen: React.FC = () => {
  const theme = useTheme();
  const navigation = useNavigation<any>();
  const { show: showToast } = useToast();

  const addReceipt = useReceiptsStore((state) => state.addReceipt);
  const hydrateReceipts = useReceiptsStore((state) => state.hydrateReceipts);
  const addTransaction = useFinanceStore((state) => state.addTransaction);
  const hydrateFinance = useFinanceStore((state) => state.hydrateFinance);

  useEffect(() => {
    hydrateReceipts();
    hydrateFinance();
  }, [hydrateReceipts, hydrateFinance]);

  const [selectedSource, setSelectedSource] = useState<ImportSource | null>("camera");
  const [isProcessing, setIsProcessing] = useState(false);
  const [extracted, setExtracted] = useState(true);

  // User-entered receipt fields
  const [merchant, setMerchant] = useState("");
  const [amountStr, setAmountStr] = useState("");
  const [createLedgerTx, setCreateLedgerTx] = useState(true);

  const handleSourceSelect = (source: ImportSource) => {
    setSelectedSource(source);
    setIsProcessing(true);
    setTimeout(() => {
      setIsProcessing(false);
      setExtracted(true);
      showToast("Receipt source selected", "success");
    }, 700);
  };

  const handleSave = () => {
    const amount = parseFloat(amountStr);
    if (!merchant.trim()) {
      showToast("Please enter a merchant", "danger");
      return;
    }
    if (isNaN(amount) || amount <= 0) {
      showToast("Please enter a valid amount", "danger");
      return;
    }

    const amountMinor = Math.round(amount * 100);
    const sourceEnum =
      selectedSource === "camera"
        ? ReceiptSource.Camera
        : selectedSource === "gallery"
        ? ReceiptSource.Import
        : ReceiptSource.Import;

    // 1. Add receipt
    const newReceipt = addReceipt({
      merchant: merchant.trim(),
      amount_minor: amountMinor,
      source: sourceEnum,
      extracted_text: `${merchant.trim().toUpperCase()}\nTOTAL: KES ${amount.toFixed(2)}`,
    });

    // 2. Optionally create ledger transaction
    if (createLedgerTx) {
      addTransaction({
        type: TransactionType.Expense,
        amount_minor: amountMinor,
        currency: "KES",
        merchant: merchant.trim(),
        receipt_id: newReceipt.id,
        description: "Receipt import",
      });
    }

    showToast("Receipt saved to local vault", "success");
    navigation.navigate(Routes.ReceiptDetail, { id: newReceipt.id });
  };

  return (
    <Screen style={styles.container}>
      <Header title="Scan & Import Receipt" subtitle="Local receipt entry" showBack />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Source Selection Cards */}
        <Text variant="captionStrong" color="textMuted">
          SELECT IMPORT METHOD
        </Text>
        <View style={styles.sourcesRow}>
          {[
            { id: "camera", label: "Camera", icon: "camera-outline" },
            { id: "gallery", label: "Gallery", icon: "images-outline" },
            { id: "file", label: "PDF / File", icon: "document-attach-outline" },
          ].map((src) => {
            const isSelected = selectedSource === src.id;
            return (
              <TouchableOpacity
                key={src.id}
                activeOpacity={0.7}
                onPress={() => handleSourceSelect(src.id as ImportSource)}
                style={[
                  styles.sourceCard,
                  {
                    backgroundColor: isSelected ? theme.colors.accentSubtle : theme.colors.surface,
                    borderColor: isSelected ? theme.colors.accent : theme.colors.border,
                  },
                ]}
              >
                <Icon
                  name={src.icon}
                  size={24}
                  color={isSelected ? theme.colors.accent : theme.colors.textMuted}
                />
                <Text
                  variant="captionStrong"
                  color={isSelected ? "accent" : "text"}
                  style={{ marginTop: 6 }}
                >
                  {src.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Viewfinder Preview Simulation */}
        <Card style={styles.previewCard} padding="md">
          <View style={styles.previewHeader}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Icon name="scan" size={16} color={theme.colors.accent} />
              <Text variant="bodyStrong">
                {selectedSource === "camera"
                  ? "Camera Source Selected"
                  : selectedSource === "gallery"
                  ? "Gallery Source Selected"
                  : "Document Source Selected"}
              </Text>
            </View>
            <Badge label="Local" tone="success" />
          </View>

          {/* Simulated scanning frame */}
          <View style={[styles.scannerFrame, { borderColor: theme.colors.accent }]}>
            <View style={[styles.scannerBeam, { backgroundColor: theme.colors.accent }]} />
            <Icon name="receipt" size={60} color={theme.colors.textSubtle} />
            <Text variant="caption" color="textMuted" style={{ marginTop: 12 }}>
              {isProcessing ? "Preparing receipt form..." : "Manual receipt details"}
            </Text>
          </View>
        </Card>

        {/* Extracted Fields Form */}
        {extracted && (
          <Card style={styles.fieldsCard} padding="md">
            <View style={styles.fieldsHeader}>
              <Text variant="h3">Receipt Details</Text>
              <Badge label="Manual Entry" tone="neutral" />
            </View>

            <Input
              label="Merchant"
              value={merchant}
              onChangeText={setMerchant}
              containerStyle={{ marginBottom: 12 }}
            />

            <Input
              label="Total Amount (KES)"
              value={amountStr}
              onChangeText={setAmountStr}
              keyboardType="numeric"
              containerStyle={{ marginBottom: 12 }}
            />

            {/* Checkbox toggle: Create Ledger Entry */}
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => setCreateLedgerTx(!createLedgerTx)}
              style={styles.checkboxRow}
            >
              <View
                style={[
                  styles.checkboxBox,
                  {
                    backgroundColor: createLedgerTx ? theme.colors.accent : "transparent",
                    borderColor: createLedgerTx ? theme.colors.accent : theme.colors.border,
                  },
                ]}
              >
                {createLedgerTx && <Icon name="checkmark" size={14} color={theme.colors.onAccent} />}
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">Create Ledger Entry in Finance</Text>
                <Text variant="caption" color="textMuted">
                  Automatically link an expense transaction to this receipt
                </Text>
              </View>
            </TouchableOpacity>
          </Card>
        )}

        {/* Action Button */}
        <View style={styles.actionSection}>
          <Button
            label="Save Receipt to Vault"
            variant="primary"
            size="lg"
            onPress={handleSave}
            fullWidth
          />
        </View>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 16,
  },
  sourcesRow: {
    flexDirection: "row",
    gap: 12,
  },
  sourceCard: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  previewCard: {
    borderRadius: 16,
  },
  previewHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  scannerFrame: {
    height: 180,
    borderRadius: 12,
    borderWidth: 2,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    overflow: "hidden",
  },
  scannerBeam: {
    position: "absolute",
    top: 40,
    left: 0,
    right: 0,
    height: 2,
    opacity: 0.6,
  },
  fieldsCard: {
    borderRadius: 16,
  },
  fieldsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  checkboxRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingTop: 4,
  },
  checkboxBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  actionSection: {
    marginTop: 8,
  },
});

export default ReceiptImportScreen;
