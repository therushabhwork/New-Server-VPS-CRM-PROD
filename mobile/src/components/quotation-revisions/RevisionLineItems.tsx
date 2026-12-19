import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { RevisionLineItem } from '../../types/quotation-revisions/revision.types';

interface RevisionLineItemsProps {
  items: RevisionLineItem[];
  currency: string;
}

export function RevisionLineItems({ items, currency }: RevisionLineItemsProps) {
  return (
    <View style={styles.card}>
      <Text style={styles.heading}>Quotation Line Items</Text>
      {items.length === 0 ? (
        <Text style={styles.emptyText}>No quotation items available</Text>
      ) : (
        items.map((item, idx) => (
          <View
            key={`${item.serialNo}-${idx}`}
            style={[styles.itemBlock, idx === items.length - 1 && styles.lastItem]}
          >
            <Text style={styles.serial}>{item.serialNo}</Text>
            <Text style={styles.desc}>{item.description}</Text>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Quantity</Text>
              <Text style={styles.metaVal}>{String(item.quantity)}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Unit</Text>
              <Text style={styles.metaVal}>{item.unit}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Rate</Text>
              <Text style={styles.metaVal}>{currency} {String(item.rate)}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Amount</Text>
              <Text style={styles.metaValBold}>{currency} {String(item.amount)}</Text>
            </View>
          </View>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E6E6E6',
    borderLeftWidth: 3,
    borderLeftColor: '#C8102E',
    borderRadius: 12,
    padding: 16,
    marginBottom: 14,
  },
  heading: {
    fontSize: 12,
    fontWeight: '700',
    color: '#A30D25',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  emptyText: {
    fontSize: 13,
    color: '#737373',
    fontStyle: 'italic',
  },
  itemBlock: {
    paddingBottom: 12,
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E6E6E6',
  },
  lastItem: {
    paddingBottom: 0,
    marginBottom: 0,
    borderBottomWidth: 0,
  },
  serial: { fontSize: 11, fontWeight: '700', color: '#C8102E', marginBottom: 2 },
  desc: { fontSize: 14, fontWeight: '600', color: '#202124', marginBottom: 8 },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  metaLabel: { fontSize: 12, color: '#737373' },
  metaVal: { fontSize: 12, fontWeight: '600', color: '#202124' },
  metaValBold: { fontSize: 13, fontWeight: '700', color: '#202124' },
});
