import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors } from '../../theme/colors';

interface EditableFieldRowProps {
  label: string;
  value?: string | number | null;
  fieldKey: string;
  onSave: (key: string, val: string) => Promise<void>;
}

export function EditableFieldRow({ label, value, fieldKey, onSave }: EditableFieldRowProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value != null ? String(value) : '');
  const [saving, setSaving] = useState(false);

  const handleCommit = async () => {
    setEditing(false);
    const trimmed = draft.trim();
    if (trimmed === (value != null ? String(value) : '')) return;
    try {
      setSaving(true);
      await onSave(fieldKey, trimmed);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      {editing ? (
        <View style={styles.editWrap}>
          <TextInput
            style={styles.input}
            value={draft}
            onChangeText={setDraft}
            autoFocus
            onBlur={handleCommit}
            onSubmitEditing={handleCommit}
          />
        </View>
      ) : (
        <TouchableOpacity
          style={styles.valWrap}
          onPress={() => {
            setDraft(value != null ? String(value) : '');
            setEditing(true);
          }}
        >
          <Text style={styles.value} numberOfLines={2}>
            {saving ? 'Saving...' : value != null && String(value) !== '' ? String(value) : '-'}
          </Text>
          <Feather name="edit-2" size={13} color={colors.primary} />
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 10,
  },
  label: {
    fontSize: 12,
    color: colors.textSecondary,
    flex: 1,
  },
  valWrap: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
  },
  value: {
    fontSize: 13,
    color: colors.textPrimary,
    fontWeight: '500',
    textAlign: 'right',
  },
  editWrap: {
    flex: 1.2,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontSize: 13,
    color: colors.textPrimary,
    backgroundColor: colors.card,
    textAlign: 'right',
  },
});
