import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors } from '../../theme/colors';

export interface QuickActionItem {
  key: string;
  label: string;
  icon: string;
  onPress: () => void;
}

export function QuickActions({ actions }: { actions: QuickActionItem[] }) {
  const primaryAction = actions.find((a) => a.key === 'po');
  const rowActions = primaryAction ? actions.filter((a) => a.key !== 'po') : actions;

  return (
    <View style={styles.card}>
      <Text style={styles.heading}>QUICK ACTIONS</Text>
      <View style={styles.row}>
        {rowActions.map((a) => (
          <TouchableOpacity key={a.key} style={styles.btn} onPress={a.onPress} activeOpacity={0.7}>
            <Feather name={a.icon as any} size={18} color="#C8102E" />
            <Text style={styles.label} numberOfLines={1}>
              {a.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      {primaryAction ? (
        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={primaryAction.onPress}
          activeOpacity={0.7}
        >
          <Feather name={primaryAction.icon as any} size={16} color="#C8102E" />
          <Text style={styles.primaryLabel}>{primaryAction.label}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 12,
  },
  heading: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
    color: colors.textPrimary,
    marginBottom: 10,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  btn: {
    minWidth: 64,
    flexGrow: 1,
    backgroundColor: '#FDF2F4',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  primaryBtn: {
    marginTop: 10,
    backgroundColor: '#FDF2F4',
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#C8102E',
  },
});
