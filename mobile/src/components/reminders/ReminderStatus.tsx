import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { ReminderVisualState } from '../../features/reminders/types/reminder.types';

const STATE_CONFIG: Record<
  Exclude<ReminderVisualState, 'empty'>,
  { label: string; bg: string; border: string; text: string }
> = {
  upcoming: {
    label: 'UPCOMING',
    bg: '#FEF9C3',
    border: '#FDE047',
    text: '#854D0E',
  },
  today: {
    label: 'TODAY',
    bg: '#FFEDD5',
    border: '#FDBA74',
    text: '#9A3412',
  },
  overdue: {
    label: 'OVERDUE',
    bg: '#FEE2E2',
    border: '#FCA5A5',
    text: '#991B1B',
  },
  completed: {
    label: 'COMPLETED',
    bg: '#DCFCE7',
    border: '#86EFAC',
    text: '#166534',
  },
};

export function getReminderCardTheme(state: Exclude<ReminderVisualState, 'empty'>) {
  return STATE_CONFIG[state];
}

export function ReminderStatus({ state }: { state: Exclude<ReminderVisualState, 'empty'> }) {
  const cfg = STATE_CONFIG[state];
  return (
    <View style={[styles.pill, { backgroundColor: cfg.border }]}>
      <Text style={[styles.pillText, { color: cfg.text }]}>{cfg.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
    alignSelf: 'flex-start',
  },
  pillText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});
