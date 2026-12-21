import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { toTitleCase } from '../../utils/statusHelpers';

interface AccountStatusBadgeProps {
  status: string;
}

function getBadgeColors(status: string): { bg: string; text: string } {
  const s = String(status || '').trim().toLowerCase();
  if (s === 'active') return { bg: '#EAF7EF', text: '#166534' };
  if (s === 'draft') return { bg: '#F1F2F4', text: '#4B5563' };
  if (s.includes('follow')) return { bg: '#FFF3E0', text: '#C2410C' };
  if (s.includes('convert') || s.includes('po')) return { bg: '#E8F2FF', text: '#1D4ED8' };
  return { bg: '#FCE8EB', text: '#C8102E' };
}

export function AccountStatusBadge({ status }: AccountStatusBadgeProps) {
  const { bg, text } = getBadgeColors(status);
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.text, { color: text }]} numberOfLines={1}>
        {toTitleCase(status)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  text: {
    fontSize: 11,
    fontWeight: '600',
  },
});
