import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import apiClient from '../../api/client';
import { colors } from '../../theme/colors';
import { BottomSheet } from '../details/BottomSheet';

const REMARK_TYPES = ['FEEDBACK', 'GENERAL', 'CALL LOG'] as const;
const TIME_SLOTS = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00'];
const REMINDER_ACTIONS = ['Call', 'Meeting', 'Site Visit', 'Follow Up', 'Demo', 'Proposal', 'Payment Followup', 'Other'];
const PRIORITIES = ['High', 'Medium', 'Low'] as const;

interface RemarkBottomSheetProps {
  visible: boolean;
  entityType: 'account' | 'deal';
  entityId: string;
  recordName: string;
  onClose: () => void;
  onSaved: () => void;
}

const formatDate = (offsetDays: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().split('T')[0];
};

export function RemarkBottomSheet({
  visible,
  entityType,
  entityId,
  recordName,
  onClose,
  onSaved,
}: RemarkBottomSheetProps) {
  const [remarkType, setRemarkType] = useState<string>('GENERAL');
  const [remark, setRemark] = useState('');
  const [saving, setSaving] = useState(false);

  // Call Log Duration
  const [callStartTime, setCallStartTime] = useState('09:00');
  const [callEndTime, setCallEndTime] = useState('09:30');

  // Add Reminder/Followup
  const [addReminder, setAddReminder] = useState(false);
  const [followUpDate, setFollowUpDate] = useState(formatDate(0));
  const [followUpTime, setFollowUpTime] = useState('09:00');
  const [showReminderAction, setShowReminderAction] = useState(false);
  const [reminderAction, setReminderAction] = useState('Call');
  const [priority, setPriority] = useState<'High' | 'Medium' | 'Low'>('Medium');
  const [assignTo, setAssignTo] = useState<'owner' | 'other'>('owner');
  const [selectedUser, setSelectedUser] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [reminderNote, setReminderNote] = useState('');
  const [users, setUsers] = useState<{ label: string; value: string }[]>([]);

  useEffect(() => {
    if (!visible) return;
    apiClient
      .get('/users/directory')
      .then((res) => {
        const list = res.data?.data || res.data?.users || (Array.isArray(res.data) ? res.data : []);
        if (Array.isArray(list)) {
          setUsers(
            list.map((u: any) => ({
              label: u.name || u.fullName || u.username || u.email || String(u.id || u._id),
              value: String(u.id || u._id),
            }))
          );
        }
      })
      .catch(() => {});
  }, [visible]);

  const handleSave = async () => {
    const trimmed = remark.trim();
    if (!trimmed) {
      Alert.alert('Validation', 'Please enter a remark.');
      return;
    }
    try {
      setSaving(true);
      await apiClient.post('/remarks', {
        ...(entityType === 'account' ? { accountId: entityId } : { dealId: entityId }),
        content: trimmed,
        category: remarkType.toLowerCase(),
        ...(remarkType === 'CALL LOG' ? { startTime: callStartTime, endTime: callEndTime } : {}),
      });

      if (remarkType !== 'CALL LOG' && addReminder) {
        await apiClient
          .post('/reminders', {
            title: `${reminderAction} Follow-up`,
            message: reminderNote.trim() || trimmed,
            remindAt: new Date(`${followUpDate}T${followUpTime}:00`).toISOString(),
            status: 'scheduled',
            relatedEntityType: entityType,
            relatedEntityId: entityId,
            reminderDate: followUpDate,
            reminderTime: followUpTime,
            reminderMode: reminderAction,
            priority,
            ...(assignTo === 'other' && selectedUser ? { assignedTo: selectedUser } : {}),
          })
          .catch(() => {});
      }

      setRemark('');
      setReminderNote('');
      onSaved();
      onClose();
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.message || 'Failed to save remark.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet visible={visible} title="Add Remark" onClose={onClose}>
      <Text style={styles.sectionLabel}>RELATED RECORD</Text>
      <View style={styles.recordBox}>
        <Text style={styles.recordName} numberOfLines={1}>
          {recordName || '-'}
        </Text>
      </View>

      <Text style={styles.sectionLabel}>REMARK CATEGORY</Text>
      <View style={styles.typeRow}>
        {REMARK_TYPES.map((t) => {
          const active = remarkType === t;
          return (
            <Pressable
              key={t}
              style={[styles.typePill, active && styles.typePillActive]}
              onPress={() => setRemarkType(t)}
            >
              <Text style={[styles.typeText, active && styles.typeTextActive]}>{t}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.sectionLabel}>REMARK DETAILS *</Text>
      <TextInput
        style={styles.input}
        placeholder="Add remark here..."
        placeholderTextColor={colors.textMuted}
        multiline
        maxLength={1000}
        value={remark}
        onChangeText={setRemark}
      />
      <Text style={styles.counter}>{remark.length} / 1000</Text>

      {remarkType === 'CALL LOG' ? (
        <View style={styles.subCard}>
          <Text style={styles.subTitle}>Call Log Duration</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.slotRow}>
            {TIME_SLOTS.map((slot) => (
              <Pressable
                key={slot}
                style={[styles.slotBtn, callStartTime === slot && styles.slotBtnActive]}
                onPress={() => setCallStartTime(slot)}
              >
                <Text style={[styles.slotText, callStartTime === slot && styles.slotTextActive]}>{slot}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <View style={styles.timeInputsRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.miniLabel}>Start Time</Text>
              <TextInput style={styles.miniInput} value={callStartTime} onChangeText={setCallStartTime} placeholder="09:00" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.miniLabel}>End Time</Text>
              <TextInput style={styles.miniInput} value={callEndTime} onChangeText={setCallEndTime} placeholder="09:30" />
            </View>
          </View>
        </View>
      ) : (
        <>
          <Pressable style={styles.checkRow} onPress={() => setAddReminder((p) => !p)}>
            <View style={[styles.checkbox, addReminder && styles.checkboxActive]}>
              {addReminder && <Text style={styles.checkMark}>✓</Text>}
            </View>
            <Text style={styles.checkLabel}>Add Reminder/Followup</Text>
          </Pressable>

          {addReminder && (
            <View style={styles.subCard}>
              <Text style={styles.subTitle}>Follow-up Date & Time</Text>
              <View style={styles.slotRow}>
                {[
                  { label: 'Today', val: formatDate(0) },
                  { label: 'Tomorrow', val: formatDate(1) },
                  { label: 'Next Week', val: formatDate(7) },
                ].map((d) => (
                  <Pressable
                    key={d.label}
                    style={[styles.slotBtn, followUpDate === d.val && styles.slotBtnActive]}
                    onPress={() => setFollowUpDate(d.val)}
                  >
                    <Text style={[styles.slotText, followUpDate === d.val && styles.slotTextActive]}>{d.label}</Text>
                  </Pressable>
                ))}
              </View>
              <TextInput
                style={[styles.miniInput, { marginTop: 8, marginBottom: 8 }]}
                value={followUpDate}
                onChangeText={setFollowUpDate}
                placeholder="YYYY-MM-DD"
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.slotRow}>
                {TIME_SLOTS.map((slot) => (
                  <Pressable
                    key={slot}
                    style={[styles.slotBtn, followUpTime === slot && styles.slotBtnActive]}
                    onPress={() => setFollowUpTime(slot)}
                  >
                    <Text style={[styles.slotText, followUpTime === slot && styles.slotTextActive]}>{slot}</Text>
                  </Pressable>
                ))}
              </ScrollView>

              <Pressable
                style={styles.actionToggle}
                onPress={() => setShowReminderAction((p) => !p)}
              >
                <Text style={styles.actionToggleText}>+ Add Reminder Action</Text>
              </Pressable>

              {showReminderAction && (
                <View style={{ marginTop: 10, gap: 10 }}>
                  <Text style={styles.miniLabel}>Reminder Action</Text>
                  <View style={styles.wrapGrid}>
                    {REMINDER_ACTIONS.map((act) => (
                      <Pressable
                        key={act}
                        style={[styles.slotBtn, reminderAction === act && styles.slotBtnActive]}
                        onPress={() => setReminderAction(act)}
                      >
                        <Text style={[styles.slotText, reminderAction === act && styles.slotTextActive]}>{act}</Text>
                      </Pressable>
                    ))}
                  </View>

                  <Text style={styles.miniLabel}>Priority</Text>
                  <View style={styles.slotRow}>
                    {PRIORITIES.map((p) => (
                      <Pressable
                        key={p}
                        style={[styles.slotBtn, priority === p && styles.slotBtnActive]}
                        onPress={() => setPriority(p)}
                      >
                        <Text style={[styles.slotText, priority === p && styles.slotTextActive]}>{p}</Text>
                      </Pressable>
                    ))}
                  </View>

                  <Text style={styles.miniLabel}>Assign Reminder To</Text>
                  <View style={styles.slotRow}>
                    <Pressable
                      style={[styles.slotBtn, assignTo === 'owner' && styles.slotBtnActive]}
                      onPress={() => setAssignTo('owner')}
                    >
                      <Text style={[styles.slotText, assignTo === 'owner' && styles.slotTextActive]}>Account Owner</Text>
                    </Pressable>
                    <Pressable
                      style={[styles.slotBtn, assignTo === 'other' && styles.slotBtnActive]}
                      onPress={() => setAssignTo('other')}
                    >
                      <Text style={[styles.slotText, assignTo === 'other' && styles.slotTextActive]}>Other</Text>
                    </Pressable>
                  </View>

                  {assignTo === 'other' && (
                    <View style={{ gap: 6 }}>
                      <TextInput
                        style={styles.miniInput}
                        placeholder="Search user..."
                        placeholderTextColor={colors.textMuted}
                        value={userSearch}
                        onChangeText={setUserSearch}
                      />
                      <ScrollView
                        style={{ maxHeight: 140, borderWidth: 1, borderColor: colors.border, borderRadius: 8, backgroundColor: colors.card }}
                        nestedScrollEnabled
                        keyboardShouldPersistTaps="handled"
                      >
                        {users
                          .filter((u) => u.label.toLowerCase().includes(userSearch.trim().toLowerCase()))
                          .map((u) => {
                            const active = selectedUser === u.value;
                            return (
                              <Pressable
                                key={u.value}
                                onPress={() => setSelectedUser(u.value)}
                                style={{
                                  paddingHorizontal: 10,
                                  paddingVertical: 8,
                                  borderBottomWidth: 1,
                                  borderBottomColor: colors.border,
                                  backgroundColor: active ? colors.primaryLight : colors.card,
                                }}
                              >
                                <Text style={{ fontSize: 13, fontWeight: active ? '700' : '500', color: active ? colors.primary : colors.textPrimary }}>
                                  {u.label}
                                </Text>
                              </Pressable>
                            );
                          })}
                      </ScrollView>
                    </View>
                  )}

                  <Text style={styles.miniLabel}>Reminder Note</Text>
                  <TextInput
                    style={[styles.input, { minHeight: 60 }]}
                    placeholder="Add reminder note here..."
                    placeholderTextColor={colors.textMuted}
                    multiline
                    value={reminderNote}
                    onChangeText={setReminderNote}
                  />
                </View>
              )}
            </View>
          )}
        </>
      )}

      <TouchableOpacity
        style={[styles.saveBtn, saving && { opacity: 0.7 }]}
        onPress={handleSave}
        disabled={saving}
      >
        {saving ? (
          <ActivityIndicator color="#FFFFFF" size="small" />
        ) : (
          <Text style={styles.saveText}>Add</Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
        <Text style={styles.cancelText}>Close</Text>
      </TouchableOpacity>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
    marginBottom: 6,
    letterSpacing: 0.4,
  },
  recordBox: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  recordName: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  typeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  typePill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    backgroundColor: colors.card,
  },
  typePillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  typeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  typeTextActive: {
    color: '#FFFFFF',
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 12,
    minHeight: 84,
    maxHeight: 140,
    textAlignVertical: 'top',
    fontSize: 14,
    color: colors.textPrimary,
    backgroundColor: colors.card,
  },
  counter: {
    fontSize: 11,
    color: colors.textMuted,
    textAlign: 'right',
    marginTop: 4,
    marginBottom: 10,
  },
  subCard: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  subTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 8,
  },
  slotRow: {
    flexDirection: 'row',
    gap: 6,
  },
  wrapGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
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
  timeInputsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  miniLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 4,
  },
  miniInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 13,
    color: colors.textPrimary,
    backgroundColor: colors.card,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  checkMark: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  checkLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  actionToggle: {
    marginTop: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
  },
  actionToggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  saveBtn: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 8,
  },
  saveText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  cancelBtn: {
    paddingVertical: 10,
    alignItems: 'center',
  },
  cancelText: {
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
});
