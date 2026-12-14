import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { CustomerRecord } from './CustomerSearch';

interface CustomerDetailsCardProps {
  customer: CustomerRecord;
}

export function CustomerDetailsCard({ customer }: CustomerDetailsCardProps) {
  const [expanded, setExpanded] = useState(true);

  const cleanVal = (v?: string | null) => {
    if (!v) return '';
    const s = String(v).trim();
    return s.toLowerCase() === 'null' ? '' : s;
  };

  const rows: { label: string; value?: string }[] = [
    { label: 'Customer Name', value: cleanVal(customer.customerName) || '-' },
    { label: 'Customer Owner', value: customer.customerOwner || customer.accountOwner || customer.dealOwner || customer.ownerUserId },
    { label: 'Address', value: customer.address },
    { label: 'Project Name', value: customer.projectName },
    { label: 'Industry Type', value: customer.industryType },
    { label: 'Customer Category', value: customer.customerCategory || customer.accountCategory },
    { label: 'Customer Status', value: customer.customerStatus || customer.status },
    { label: 'Product Category', value: customer.productCategory },
    { label: 'State', value: customer.state },
    { label: 'GSTIN', value: customer.gstin },
  ];

  return (
    <View style={styles.card}>
      <Pressable style={styles.header} onPress={() => setExpanded((prev) => !prev)}>
        <Text style={styles.title}>Customer Details</Text>
        <Feather
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={18}
          color={colors.primary}
        />
      </Pressable>

      {expanded && (
        <View style={styles.body}>
          {rows.map((row) => (
            <View key={row.label} style={styles.row}>
              <Text style={styles.rowLabel}>{row.label}</Text>
              <Text style={styles.rowValue}>{row.value || '-'}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.card,
    marginBottom: 16,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: colors.primaryVeryLight,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
  body: {
    padding: 12,
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingBottom: 6,
  },
  rowLabel: {
    fontSize: 12,
    color: colors.textMuted,
    flex: 1,
  },
  rowValue: {
    fontSize: 13,
    color: colors.textPrimary,
    fontWeight: '500',
    flex: 1,
    textAlign: 'right',
  },
});
