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
  return (
    <View style={styles.card}>
      <Text style={styles.heading}>Quick Actions</Text>
      <View style={styles.grid}>
        {actions.map((a) => (
          <TouchableOpacity key={a.key} style={styles.btn} onPress={a.onPress}>
            <Feather name={a.icon as any} size={18} color={colors.primary} />
            <Text style={styles.label} numberOfLines={1}>
              {a.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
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
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 10,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  btn: {
    width: '23%',
    minWidth: 72,
    flexGrow: 1,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textPrimary,
  },
});
