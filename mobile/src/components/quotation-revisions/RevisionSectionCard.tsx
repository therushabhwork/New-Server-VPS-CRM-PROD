import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export interface RevisionRow {
  label: string;
  value: string;
  highlight?: boolean;
}

interface RevisionSectionCardProps {
  title: string;
  rows: RevisionRow[];
}

export function RevisionSectionCard({ title, rows }: RevisionSectionCardProps) {
  return (
    <View style={styles.card}>
      <Text style={styles.heading}>{title}</Text>
      {rows.map((row, idx) => (
        <View
          key={`${row.label}-${idx}`}
          style={[styles.row, idx === rows.length - 1 && styles.lastRow]}
        >
          <Text style={styles.label}>{row.label}</Text>
          <Text style={[styles.value, row.highlight && styles.valueHighlight]}>
            {row.value || '—'}
          </Text>
        </View>
      ))}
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
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    gap: 12,
  },
  lastRow: {
    borderBottomWidth: 0,
    paddingBottom: 0,
  },
  label: {
    fontSize: 13,
    color: '#737373',
    flex: 1,
  },
  value: {
    fontSize: 13,
    fontWeight: '600',
    color: '#202124',
    flex: 1.3,
    textAlign: 'right',
  },
  valueHighlight: {
    fontSize: 15,
    fontWeight: '700',
    color: '#C8102E',
  },
});
