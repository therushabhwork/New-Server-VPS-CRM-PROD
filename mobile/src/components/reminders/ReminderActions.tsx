import React from 'react';
import { View, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors } from '../../theme/colors';

interface ReminderActionsProps {
  showComplete: boolean;
  isCompleting?: boolean;
  onComplete: () => void;
  onAdd: () => void;
}

export function ReminderActions({
  showComplete,
  isCompleting = false,
  onComplete,
  onAdd,
}: ReminderActionsProps) {
  return (
    <View style={styles.row}>
      {showComplete ? (
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={onComplete}
          disabled={isCompleting}
          hitSlop={8}
        >
          {isCompleting ? (
            <ActivityIndicator size="small" color="#166534" />
          ) : (
            <Feather name="check" size={16} color="#166534" />
          )}
        </TouchableOpacity>
      ) : null}

      <TouchableOpacity style={styles.iconBtn} onPress={onAdd} hitSlop={8}>
        <Feather name="plus" size={16} color={colors.primary} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
