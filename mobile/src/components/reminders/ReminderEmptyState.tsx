import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors } from '../../theme/colors';

interface ReminderEmptyStateProps {
  onAdd: () => void;
}

export function ReminderEmptyState({ onAdd }: ReminderEmptyStateProps) {
  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <Feather name="bell" size={16} color={colors.textSecondary} />
        <Text style={styles.title}>NO UPCOMING REMINDER</Text>
      </View>
      <Text style={styles.subtitle}>Schedule your next follow-up.</Text>
      <TouchableOpacity style={styles.addBtn} onPress={onAdd} activeOpacity={0.7}>
        <Feather name="plus" size={14} color={colors.primary} />
        <Text style={styles.addText}>Add Reminder</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: 12,
    padding: 12,
    marginHorizontal: 16,
    marginBottom: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
    letterSpacing: 0.3,
  },
  subtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 4,
    marginBottom: 8,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: colors.primaryVeryLight,
    borderWidth: 1,
    borderColor: colors.primaryLight,
  },
  addText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
});
