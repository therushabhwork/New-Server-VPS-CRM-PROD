import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { FontAwesome5 } from '@expo/vector-icons';
import { colors } from '../../theme/colors';

interface ReminderEmptyStateProps {
  onAdd: () => void;
}

export function ReminderEmptyState({ onAdd }: ReminderEmptyStateProps) {
  return (
    <View style={styles.card}>
      <View style={styles.leftRow}>
        <View style={styles.iconCircle}>
          <FontAwesome5 name="bell" size={16} color={colors.primary} />
        </View>
        <View style={styles.textWrap}>
          <Text style={styles.title}>Upcoming Reminder</Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            No upcoming reminder scheduled.
          </Text>
        </View>
      </View>

      <TouchableOpacity style={styles.addBtn} onPress={onAdd} activeOpacity={0.7}>
        <Text style={styles.addText}>+ Add Reminder</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8E8E8',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
    gap: 10,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FCE8EB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  textWrap: { flex: 1 },
  title: {
    fontSize: 13,
    fontWeight: '700',
    color: '#202124',
  },
  subtitle: {
    fontSize: 12,
    color: '#777777',
    marginTop: 1,
  },
  addBtn: {
    paddingLeft: 10,
    borderLeftWidth: 1,
    borderLeftColor: '#E8E8E8',
    paddingVertical: 4,
  },
  addText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
});
