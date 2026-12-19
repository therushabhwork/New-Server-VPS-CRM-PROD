import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SupportTicket } from '../../types/support-request/supportRequest.types';
import { SR_COLORS } from '../../styles/support-request/supportRequest.styles';
import { TicketStatusBadge } from './TicketStatusBadge';

export const TicketSummaryCard = React.memo(function TicketSummaryCard({ ticket }: { ticket: SupportTicket }) {
  const title = ticket.subject || ticket.title || 'Support Request';
  const srNo = ticket.srNumber || ticket.ticketNo || ticket.id || '—';

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>
        <TicketStatusBadge status={ticket.status} />
      </View>
      <Text style={styles.srNo} numberOfLines={1}>
        {srNo}
      </Text>
      {ticket.description ? (
        <>
          <View style={styles.divider} />
          <Text style={styles.descLabel}>Description</Text>
          <Text style={styles.descText}>{ticket.description}</Text>
        </>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: SR_COLORS.cardBg,
    borderRadius: 0,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: SR_COLORS.border,
    padding: 14,
    marginBottom: 8,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  title: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: SR_COLORS.textPrimary,
  },
  srNo: {
    fontSize: 12,
    fontWeight: '600',
    color: SR_COLORS.textSecondary,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: SR_COLORS.border,
    marginVertical: 10,
  },
  descLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: SR_COLORS.textSecondary,
    marginBottom: 2,
  },
  descText: {
    fontSize: 13,
    color: SR_COLORS.textPrimary,
    lineHeight: 18,
  },
});
