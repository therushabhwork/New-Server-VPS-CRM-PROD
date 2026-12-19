import React from 'react';
import { TouchableOpacity, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';

interface ApproveButtonProps {
  isApproving?: boolean;
  isApproved?: boolean;
  disabled?: boolean;
  onPress: () => void;
}

export function ApproveButton({
  isApproving = false,
  isApproved = false,
  disabled = false,
  onPress,
}: ApproveButtonProps) {
  if (isApproved) return null;

  return (
    <TouchableOpacity
      style={[styles.btn, (isApproving || disabled) && styles.btnDisabled]}
      onPress={onPress}
      disabled={isApproving || disabled}
      activeOpacity={0.85}
    >
      {isApproving ? (
        <ActivityIndicator size="small" color="#FFFFFF" />
      ) : (
        <Feather name="check" size={18} color="#FFFFFF" />
      )}
      <Text style={styles.text}>{isApproving ? 'Approving...' : 'Approve'}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  btn: {
    height: 48,
    borderRadius: 10,
    backgroundColor: '#C8102E',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 8,
  },
  btnDisabled: {
    opacity: 0.65,
  },
  text: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
