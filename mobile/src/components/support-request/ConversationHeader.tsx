import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { SR_COLORS } from '../../styles/support-request/supportRequest.styles';

export const ConversationHeader = React.memo(function ConversationHeader({ count }: { count: number }) {
  const padded = String(count).padStart(2, '0');
  return (
    <View style={styles.container}>
      <Text style={styles.title}>MESSAGES ({padded})</Text>
      <Feather name="message-square" size={16} color={SR_COLORS.primaryRed} />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    marginBottom: 4,
  },
  title: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: SR_COLORS.textPrimary,
  },
});
