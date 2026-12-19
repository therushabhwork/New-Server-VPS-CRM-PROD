import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { QuotationTabType } from '../../types/quotations/quotation.types';
import { colors } from '../../theme/colors';

interface QuotationTabsProps {
  activeTab: QuotationTabType;
  onChange: (tab: QuotationTabType) => void;
}

export function QuotationTabs({ activeTab, onChange }: QuotationTabsProps) {
  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={[styles.tab, activeTab === 'accounts' && styles.tabActive]}
        onPress={() => onChange('accounts')}
        activeOpacity={0.8}
      >
        <Text style={[styles.tabText, activeTab === 'accounts' && styles.tabTextActive]}>
          ACCOUNTS
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.tab, activeTab === 'deals' && styles.tabActive]}
        onPress={() => onChange('deals')}
        activeOpacity={0.8}
      >
        <Text style={[styles.tabText, activeTab === 'deals' && styles.tabTextActive]}>
          DEALS
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 8,
    backgroundColor: colors.background,
    borderRadius: 8,
    padding: 3,
  },
  tab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
  },
  tabActive: {
    backgroundColor: colors.primary,
  },
  tabText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
    letterSpacing: 0.4,
  },
  tabTextActive: {
    color: colors.white,
  },
});
