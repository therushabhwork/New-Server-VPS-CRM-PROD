import React from 'react';
import { View, Text, TouchableOpacity, Alert, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { RelatedEntityType } from '../../features/reminders/types/reminder.types';
import { useEntityReminder } from '../../features/reminders/hooks/useEntityReminder';
import {
  formatReminderDate,
  formatReminderTime12h,
  getReminderVisualState,
} from '../../features/reminders/utils/reminderDateUtils';
import { ReminderStatus, getReminderCardTheme } from './ReminderStatus';
import { ReminderActions } from './ReminderActions';
import { ReminderEmptyState } from './ReminderEmptyState';

interface ReminderBadgeProps {
  relatedEntityType: RelatedEntityType;
  relatedEntityId: string;
}

export function ReminderBadge({ relatedEntityType, relatedEntityId }: ReminderBadgeProps) {
  const { reminder, isLoading, isCompleting, markComplete } = useEntityReminder(
    relatedEntityType,
    relatedEntityId
  );

  const handleAdd = () => {
    router.push({
      pathname: '/reminders/new',
      params: { relatedEntityType, relatedEntityId },
    } as any);
  };

  const handleComplete = () => {
    Alert.alert('Complete Reminder', 'Mark this reminder as completed?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Complete',
        onPress: () => {
          markComplete().catch(() => {
            Alert.alert('Error', 'Unable to complete reminder.');
          });
        },
      },
    ]);
  };

  if (isLoading) return null;

  const state = getReminderVisualState(reminder);
  if (state === 'empty' || !reminder) {
    return <ReminderEmptyState onAdd={handleAdd} />;
  }

  const theme = getReminderCardTheme(state);
  const dateLabel = formatReminderDate(reminder.reminderDate);
  const timeLabel = formatReminderTime12h(reminder.reminderTime);
  const dateTimeText = [dateLabel, timeLabel].filter(Boolean).join(' • ');

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={() => router.push(`/reminder/${reminder.id}` as any)}
      style={[
        styles.card,
        { backgroundColor: theme.bg, borderColor: theme.border },
      ]}
    >
      <View style={styles.headerRow}>
        <View style={styles.leftMeta}>
          <Feather name="bell" size={16} color={theme.text} style={styles.bell} />
          <View style={styles.metaTextWrap}>
            {dateTimeText ? (
              <Text style={[styles.dateTime, { color: theme.text }]} numberOfLines={1}>
                {dateTimeText}
              </Text>
            ) : null}
            <Text style={styles.owner} numberOfLines={1}>
              {reminder.ownerName}
            </Text>
          </View>
        </View>
        <ReminderStatus state={state} />
      </View>

      <View style={styles.bodyRow}>
        <Text style={styles.title} numberOfLines={2}>
          {reminder.title}
        </Text>
        <ReminderActions
          showComplete={state !== 'completed'}
          isCompleting={isCompleting}
          onComplete={handleComplete}
          onAdd={handleAdd}
        />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginHorizontal: 16,
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  leftMeta: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flex: 1,
  },
  bell: {
    marginTop: 2,
    marginRight: 8,
  },
  metaTextWrap: {
    flex: 1,
  },
  dateTime: {
    fontSize: 12,
    fontWeight: '700',
  },
  owner: {
    fontSize: 12,
    color: '#475569',
    marginTop: 1,
  },
  bodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    gap: 10,
  },
  title: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
  },
});
