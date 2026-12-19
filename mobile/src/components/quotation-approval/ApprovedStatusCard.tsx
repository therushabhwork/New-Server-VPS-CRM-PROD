import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';

interface ApprovedStatusCardProps {
  approvedBy?: string;
  approvedAt?: string;
}

export function ApprovedStatusCard({ approvedBy, approvedAt }: ApprovedStatusCardProps) {
  const dateDisplay = approvedAt
    ? new Date(approvedAt).toLocaleDateString('en-GB')
    : '';

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Feather name="check-circle" size={18} color="#166534" />
        <Text style={styles.title}>QUOTATION APPROVED</Text>
      </View>
      <Text style={styles.row}>Status: Approved</Text>
      {approvedBy ? <Text style={styles.row}>Approved By: {approvedBy}</Text> : null}
      {dateDisplay ? <Text style={styles.row}>Approved At: {dateDisplay}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: 10,
    padding: 14,
    marginTop: 8,
    gap: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  title: { fontSize: 13, fontWeight: '700', color: '#166534', letterSpacing: 0.3 },
  row: { fontSize: 13, fontWeight: '600', color: '#166534' },
});
