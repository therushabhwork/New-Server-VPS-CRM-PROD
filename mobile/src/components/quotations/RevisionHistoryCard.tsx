import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { QuotationRevisionItem } from '../../types/quotations/quotation.types';
import { colors } from '../../theme/colors';

interface RevisionHistoryCardProps {
  revision: QuotationRevisionItem;
  onViewDetails: () => void;
  onViewAttachment?: () => void;
}

export function RevisionHistoryCard({
  revision,
  onViewDetails,
  onViewAttachment,
}: RevisionHistoryCardProps) {
  const dateDisplay = revision.quotationDate
    ? new Date(revision.quotationDate).toLocaleDateString('en-GB')
    : '—';

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.revBadge}>
          <Text style={styles.revBadgeText}>{revision.revisionCode}</Text>
        </View>
        <View style={styles.statusBadge}>
          <Text style={styles.statusText}>{revision.status}</Text>
        </View>
      </View>

      <Text style={styles.qNo} numberOfLines={1}>{revision.quotationNumber}</Text>

      <View style={styles.metaGrid}>
        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Amount</Text>
          <Text style={styles.metaValue}>{revision.currency} {revision.amount}</Text>
        </View>
        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Date</Text>
          <Text style={styles.metaValue}>{dateDisplay}</Text>
        </View>
        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Created By</Text>
          <Text style={styles.metaValue} numberOfLines={1}>{revision.createdBy}</Text>
        </View>
        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Updated By</Text>
          <Text style={styles.metaValue} numberOfLines={1}>{revision.updatedBy}</Text>
        </View>
      </View>

      <View style={styles.footerRow}>
        {revision.hasAttachment && onViewAttachment ? (
          <TouchableOpacity style={styles.pdfBtn} onPress={onViewAttachment}>
            <Feather name="file-text" size={14} color={colors.primary} />
            <Text style={styles.pdfText}>View PDF</Text>
          </TouchableOpacity>
        ) : (
          <View />
        )}
        <TouchableOpacity style={styles.detailsBtn} onPress={onViewDetails}>
          <Text style={styles.detailsText}>View Details</Text>
          <Feather name="chevron-right" size={16} color={colors.primary} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: 10,
    padding: 14,
    marginBottom: 12,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  revBadge: {
    backgroundColor: colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  revBadgeText: { color: colors.white, fontSize: 12, fontWeight: '700' },
  statusBadge: {
    backgroundColor: 'rgba(198, 40, 40, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  statusText: { color: colors.primary, fontSize: 12, fontWeight: '600' },
  qNo: { fontSize: 15, fontWeight: '700', color: colors.textPrimary, marginBottom: 8 },
  metaGrid: { gap: 4, marginBottom: 10 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between' },
  metaLabel: { fontSize: 12, color: colors.textSecondary },
  metaValue: { fontSize: 12, fontWeight: '600', color: colors.textPrimary, maxWidth: '65%' },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    paddingTop: 10,
  },
  pdfBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  pdfText: { fontSize: 13, fontWeight: '600', color: colors.primary },
  detailsBtn: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  detailsText: { fontSize: 13, fontWeight: '700', color: colors.primary },
});
