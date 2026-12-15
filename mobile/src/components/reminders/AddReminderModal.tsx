import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import apiClient from '../../api/client';
import { colors } from '../../theme/colors';
import { BottomSheet } from '../details/BottomSheet';
import { DateField } from '../accounts/DateField';
import { SelectField } from '../accounts/SelectField';

const TIME_SLOTS = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00'];
const REMINDER_MODES = [
  { label: 'Call', value: 'Call' },
  { label: 'Meeting', value: 'Meeting' },
  { label: 'Site Visit', value: 'Site Visit' },
  { label: 'Follow Up', value: 'Follow Up' },
  { label: 'Demo', value: 'Demo' },
  { label: 'Proposal', value: 'Proposal' },
  { label: 'Payment Followup', value: 'Payment Followup' },
  { label: 'Other', value: 'Other' },
];

const formatDateLocal = (date: Date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

interface AddReminderModalProps {
  visible: boolean;
  entityType: 'account' | 'deal';
  entityId: string;
  recordName: string;
  onClose: () => void;
  onSaved?: () => void;
}

export function AddReminderModal({
  visible,
  entityType,
  entityId,
  recordName,
  onClose,
  onSaved,
}: AddReminderModalProps) {
  const [title, setTitle] = useState('');
  const [reminderDate, setReminderDate] = useState(formatDateLocal(new Date()));
  const [reminderTime, setReminderTime] = useState('09:00');
  const [reminderMode, setReminderMode] = useState('Call');
  const [note, setNote] = useState('');
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!title.trim()) {
      Alert.alert('Validation', 'Reminder Title is required.');
      return;
    }
    if (!reminderDate) {
      Alert.alert('Validation', 'Reminder Date is required.');
      return;
    }
    try {
      setSaving(true);
      await apiClient.post('/reminders', {
        title: title.trim(),
        message: note.trim(),
        remindAt: new Date(`${reminderDate}T${reminderTime}:00`).toISOString(),
        status: 'scheduled',
        relatedEntityType: entityType,
        relatedEntityId: entityId,
        reminderDate,
        reminderTime,
        reminderMode,
      });
      setTitle('');
      setNote('');
      Alert.alert('Success', 'Reminder created');
      onSaved?.();
      onClose();
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.message || 'Failed to create reminder.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet visible={visible} title="Add Reminder" onClose={onClose}>
      <Text style={styles.recordSubtitle} numberOfLines={1}>
        {recordName || '-'}
      </Text>

      <Text style={styles.label}>REMINDER TITLE *</Text>
      <TextInput
        style={styles.input}
        placeholder="Enter reminder title..."
        placeholderTextColor={colors.textMuted}
        value={title}
        onChangeText={setTitle}
      />

      <DateField
        label="Reminder Date"
        required
        value={reminderDate}
        onChange={(d) => setReminderDate(formatDateLocal(d))}
      />

      <SelectField
        label="Reminder Mode"
        value={reminderMode}
        options={REMINDER_MODES}
        onChange={setReminderMode}
      />

      <Text style={styles.label}>REMINDER TIME</Text>
      <View style={styles.timeGrid}>
        {TIME_SLOTS.map((slot) => {
          const active = reminderTime === slot;
          return (
            <Pressable
              key={slot}
              style={[styles.slotBtn, active && styles.slotBtnActive]}
              onPress={() => setReminderTime(slot)}
            >
              <Text style={[styles.slotText, active && styles.slotTextActive]}>{slot}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.label}>OTHER (CUSTOM TIME)</Text>
      <TouchableOpacity
        style={[styles.input, { marginBottom: 12, justifyContent: 'center' }]}
        onPress={() => setShowTimePicker(true)}
      >
        <Text style={{ fontSize: 13, color: colors.textPrimary }}>{reminderTime}</Text>
      </TouchableOpacity>
      {showTimePicker && (
        <DateTimePicker
          value={new Date(`2026-01-01T${reminderTime}:00`)}
          mode="time"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(_, selected) => {
            setShowTimePicker(Platform.OS === 'ios');
            if (selected) {
              const hh = String(selected.getHours()).padStart(2, '0');
              const mm = String(selected.getMinutes()).padStart(2, '0');
              setReminderTime(`${hh}:${mm}`);
            }
          }}
        />
      )}

      <Text style={styles.label}>REMINDER NOTE</Text>
      <TextInput
        style={[styles.input, { minHeight: 75, textAlignVertical: 'top', marginBottom: 14 }]}
        placeholder="Add reminder note..."
        placeholderTextColor={colors.textMuted}
        multiline
        value={note}
        onChangeText={setNote}
      />

      <View style={styles.footer}>
        <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
          <Text style={styles.cancelText}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.saveBtn, saving && { opacity: 0.7 }]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.saveText}>Save</Text>
          )}
        </TouchableOpacity>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  recordSubtitle: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
    marginBottom: 12,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
    marginBottom: 6,
    letterSpacing: 0.4,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: colors.textPrimary,
    backgroundColor: colors.card,
    marginBottom: 12,
  },
  timeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  slotBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  slotBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  slotText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  slotTextActive: {
    color: '#FFFFFF',
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  cancelText: {
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  saveBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  saveText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
