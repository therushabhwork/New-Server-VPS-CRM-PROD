import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { AccountProfileIcon } from '../accounts/AccountProfileIcon';

interface SupportListCardProps {
  srNumber: string;
  customerName: string;
  subject?: string;
  status: string;
  serviceType: string;
  owner: string;
  dateLabel: string;
  dateValue: string;
  lastUpdated: string;
  closedBy?: string;
  isClosedTab?: boolean;
  canClose?: boolean;
  onCloseRequest?: () => void;
  onViewDetails: () => void;
}

const getStatusStyle = (status: string) => {
  const s = (status || '').toLowerCase();
  if (s === 'closed' || s === 'resolved') {
    return { color: '#38a169', bg: '#f0fff4' };
  }
  if (s === 'in progress') {
    return { color: '#C8102E', bg: '#FDF2F4' };
  }
  if (s === 'escalated') {
    return { color: '#e53e3e', bg: '#fff5f5' };
  }
  return { color: '#dd6b20', bg: '#feebc8' };
};

export const SupportListCard = React.memo(function SupportListCard({
  srNumber,
  customerName,
  subject,
  status,
  serviceType,
  owner,
  dateLabel,
  dateValue,
  lastUpdated,
  closedBy,
  isClosedTab,
  canClose,
  onCloseRequest,
  onViewDetails,
}: SupportListCardProps) {
  const { color: statusColor, bg: statusBg } = getStatusStyle(status);

  return (
    <View style={styles.card}>
      <View style={styles.topSection}>
        <AccountProfileIcon />
        <View style={styles.mainInfo}>
          <View style={styles.headerRow}>
            <Text style={styles.srNumber} numberOfLines={1}>
              {srNumber || '—'}
            </Text>
            <View style={[styles.statusBadge, { backgroundColor: statusBg }]}>
              <Text style={[styles.statusText, { color: statusColor }]}>{status || 'Open'}</Text>
            </View>
          </View>
          <Text style={styles.customerName} numberOfLines={2}>
            {customerName || 'Unknown'}
          </Text>
          {subject ? (
            <Text style={styles.subject} numberOfLines={1}>
              {subject}
            </Text>
          ) : null}
        </View>
      </View>

      <View style={styles.divider} />

      <View style={styles.metaGrid}>
        <View style={styles.metaCol}>
          <Text style={styles.metaLabel}>Service Type</Text>
          <Text style={styles.metaValue} numberOfLines={1}>
            {serviceType || '—'}
          </Text>
        </View>
        <View style={styles.metaCol}>
          <Text style={styles.metaLabel}>Owner</Text>
          <Text style={styles.metaValue} numberOfLines={1}>
            {owner || '—'}
          </Text>
        </View>
      </View>

      <View style={styles.metaGrid}>
        <View style={styles.metaCol}>
          <Text style={styles.metaLabel}>{dateLabel}</Text>
          <Text style={styles.metaValue} numberOfLines={1}>
            {dateValue || '—'}
          </Text>
        </View>
        <View style={styles.metaCol}>
          <Text style={styles.metaLabel}>{isClosedTab ? 'Closed By' : 'Last Updated'}</Text>
          <Text style={styles.metaValue} numberOfLines={1}>
            {isClosedTab ? closedBy || '—' : lastUpdated || '—'}
          </Text>
        </View>
      </View>

      <View style={styles.footerRow}>
        {canClose && onCloseRequest ? (
          <TouchableOpacity style={styles.closeBtn} onPress={onCloseRequest} activeOpacity={0.7}>
            <Text style={styles.closeBtnText}>Close Request</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.viewDetailsBtn} onPress={onViewDetails} activeOpacity={0.7}>
            <Text style={styles.viewDetailsText}>View Details</Text>
            <Feather name="chevron-right" size={16} color="#C8102E" />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  topSection: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  mainInfo: {
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  srNumber: {
    fontSize: 12,
    fontWeight: '600',
    color: '#718096',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  customerName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1A202C',
    marginBottom: 2,
  },
  subject: {
    fontSize: 13,
    color: '#4A5568',
  },
  divider: {
    height: 1,
    backgroundColor: '#EDF2F7',
    marginVertical: 12,
  },
  metaGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 8,
  },
  metaCol: {
    flex: 1,
  },
  metaLabel: {
    fontSize: 11,
    color: '#718096',
    marginBottom: 2,
  },
  metaValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2D3748',
  },
  footerRow: {
    marginTop: 4,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#EDF2F7',
  },
  viewDetailsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
  },
  viewDetailsText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#C8102E',
  },
  closeBtn: {
    backgroundColor: '#C8102E',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  closeBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
