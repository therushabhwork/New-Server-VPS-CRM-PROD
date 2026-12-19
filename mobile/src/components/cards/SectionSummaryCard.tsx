import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { FontAwesome5, Feather } from '@expo/vector-icons';

export interface SummaryMetricItem {
  label: string;
  value: number | string;
}

interface SectionSummaryCardProps {
  title: string;
  totalCount: number;
  icon: string;
  iconFamily?: 'Feather' | 'FontAwesome5';
  metrics: SummaryMetricItem[];
}

export function SectionSummaryCard({
  title,
  totalCount,
  icon,
  iconFamily = 'FontAwesome5',
  metrics,
}: SectionSummaryCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.iconCircle}>
          {iconFamily === 'Feather' ? (
            <Feather name={icon as any} size={16} color="#C8102E" />
          ) : (
            <FontAwesome5 name={icon} size={16} color="#C8102E" />
          )}
        </View>
        <View>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.total}>{totalCount} Total</Text>
        </View>
      </View>

      <View style={styles.metricsRow}>
        {metrics.slice(0, 3).map((m, idx) => (
          <View key={`${m.label}-${idx}`} style={styles.metricItem}>
            <Text style={styles.metricLabel}>{m.label}</Text>
            <Text style={styles.metricValue}>{m.value}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#C8102E',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 8,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  total: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.85)',
    marginTop: 1,
  },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.2)',
    paddingTop: 10,
  },
  metricItem: { alignItems: 'center' },
  metricLabel: { fontSize: 11, color: 'rgba(255,255,255,0.85)' },
  metricValue: { fontSize: 15, fontWeight: '700', color: '#FFFFFF', marginTop: 2 },
});
