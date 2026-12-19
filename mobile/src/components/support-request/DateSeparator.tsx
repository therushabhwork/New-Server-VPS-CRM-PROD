import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SR_COLORS } from '../../styles/support-request/supportRequest.styles';

export const DateSeparator = React.memo(function DateSeparator({ label }: { label: string }) {
  return (
    <View style={styles.wrap}>
      <View style={styles.pill}>
        <Text style={styles.text}>{label}</Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    marginVertical: 8,
  },
  pill: {
    backgroundColor: '#EAECEF',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
  },
  text: {
    fontSize: 11,
    fontWeight: '600',
    color: SR_COLORS.textSecondary,
  },
});
