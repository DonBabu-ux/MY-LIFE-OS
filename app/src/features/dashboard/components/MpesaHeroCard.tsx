import React from "react";
import { StyleSheet, View, TouchableOpacity } from "react-native";
import { myos } from "@design";
import { Icon } from "../../../components";
import { PremiumCard } from "./PremiumCard";
import { BodyText, Pill, Value } from "./SectionParts";
import { mpesaAccountRepository } from "../../../db/repositories/mpesaAccountRepository";
import { saveMpesaConsent } from "../../../features/finance/services/mpesaService";
import type { DashboardData } from "../types";

export type MpesaHeroCardProps = {
  mpesa: DashboardData["mpesa"];
  money: DashboardData["money"];
  onOpenMoney: () => void;
};

export const MpesaHeroCard: React.FC<MpesaHeroCardProps> = ({
  mpesa,
  money,
  onOpenMoney,
}) => {
  const hasConnectedAccount = mpesaAccountRepository.getPrimary() !== null;
  const hasConsent = hasConnectedAccount
    ? mpesaAccountRepository.getPrimary()?.consent_given === 1
    : false;

  const balance = mpesa.balanceMinor ?? (hasConsent ? mpesaAccountRepository.getPrimary()?.balance_minor ?? 0 : null);

  const formatMinor = (minor: number, currency: string): string =>
    `${currency} ${(minor / 100).toLocaleString()}`;

  return (
    <PremiumCard onPress={onOpenMoney} style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.brandRow}>
          <View style={styles.brandIcon}>
            <Icon name="wallet-outline" size={20} color={myos.accent} />
          </View>
          <View>
            <BodyText strong>M-PESA</BodyText>
            <BodyText color={myos.textMuted}>Available balance</BodyText>
          </View>
        </View>
        <Pill
          label={hasConnectedAccount ? "Connected" : "Not connected"}
          tone={hasConnectedAccount ? "accent" : "neutral"}
        />
      </View>

      {hasConnectedAccount ? (
        <View>
          {hasConsent ? (
            <>
              <Value style={styles.balance}>
                {balance !== null ? formatMinor(balance, money.currency) : "—"}
              </Value>
              <BodyText color={myos.textMuted} style={styles.staleNote}>
                {mpesa.updatedAt
                  ? `Last recorded ${mpesa.updatedAt} · not a live balance`
                  : "Locally recorded balance · not a live balance"}
              </BodyText>
            </>
          ) : (
            <>
              <Value style={styles.balance}>
                Balance unavailable — consent needed
              </Value>
              <BodyText color={myos.warning} style={styles.staleNote}>
                Grant M-PESA consent to show your recorded balance.
              </BodyText>
            </>
          )}
        </View>
      ) : (
        <View>
          <Value size={myos.font.value - 3} color={myos.textSecondary} style={styles.balance}>
            Balance unavailable
          </Value>
          <BodyText color={myos.textMuted} style={styles.staleNote}>
            No M-PESA account is connected. Connect below to record your balance.
          </BodyText>
          {/* Connect prompt */}
          <View style={styles.connectRow}>
            <TouchableOpacity
              style={styles.connectButton}
              onPress={() => {
                // In a real app, this would open a consent modal
                // For now, simulate consent grant
                const account = mpesaAccountRepository.getPrimary();
                if (account) {
                  saveMpesaConsent(account.id, true);
                } else {
                  // Create a new account entry with consent
                  mpesaAccountRepository.upsert({
                    phoneNumber: "",
                    consentGiven: true,
                    balanceMinor: 0,
                  });
                }
              }}
            >
              <BodyText color={myos.accent} style={styles.connectText}>
                Connect M-PESA
              </BodyText>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </PremiumCard>
  );
};

const styles = StyleSheet.create({
  card: {
    borderColor: myos.accentBorder,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: myos.accentWash,
    borderWidth: 1,
    borderColor: myos.accentBorder,
  },
  balance: { marginTop: 16 },
  staleNote: { marginTop: 5, lineHeight: 17 },
  divider: {
    height: 1,
    backgroundColor: myos.divider,
    marginVertical: 16,
  },
  connectRow: { flexDirection: "row", alignItems: "center", gap: 7, marginTop: 12 },
  connectButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: myos.accent,
  },
  connectText: { color: "#FFFFFF", fontWeight: "700" },
});