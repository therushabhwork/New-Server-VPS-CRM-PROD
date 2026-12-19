import React from 'react';
import { TouchableOpacity, StyleSheet } from 'react-native';
import { FontAwesome5 } from '@expo/vector-icons';
import { router } from 'expo-router';
import { colors } from '../../theme/colors';

interface RevisionHistoryIconProps {
  quotationId: string;
}

export function RevisionHistoryIcon({ quotationId }: RevisionHistoryIconProps) {
  if (!quotationId) return null;
  return (
    <TouchableOpacity
      style={styles.btn}
      onPress={() => router.push(`/quotations/${quotationId}/revisions` as any)}
      hitSlop={8}
    >
      <FontAwesome5 name="history" size={16} color={colors.primary} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  btn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.primaryVeryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
