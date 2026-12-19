import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getStatusBadgeColors } from '../../utils/support-request/supportRequest.utils';

export const TicketStatusBadge = React.memo(function TicketStatusBadge({ status }: { status?: string }) {
  const { color, bg, dot } = getStatusBadgeColors(status);
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <View style={[styles.dot, { backgroundColor: dot }]} />
      <Text style={[styles.text, { color }]}>{(status || 'OPEN').toUpperCase()}</Text>
    </View>
  );
});

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    gap: 5,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  text: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
});
