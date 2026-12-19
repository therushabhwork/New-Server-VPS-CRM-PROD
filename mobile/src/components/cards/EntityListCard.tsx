import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { FontAwesome5, Feather } from '@expo/vector-icons';
import { AccountStatusBadge } from '../accounts/AccountStatusBadge';

export interface EntityMetaPair {
  label: string;
  value: string;
}

interface EntityListCardProps {
  icon: string;
  iconFamily?: 'Feather' | 'FontAwesome5';
  primaryId: string;
  title: string;
  subtitle?: string;
  status: string;
  meta: [EntityMetaPair, EntityMetaPair, EntityMetaPair, EntityMetaPair];
  viewLabel?: string;
  onDelete?: () => void;
  onViewDetails: () => void;
}

export const EntityListCard = React.memo(function EntityListCard({
  icon,
  iconFamily = 'FontAwesome5',
  primaryId,
  title,
  subtitle,
  status,
  meta,
  viewLabel = 'View Details',
  onDelete,
  onViewDetails,
}: EntityListCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.topSection}>
        <View style={styles.iconCircle}>
          {iconFamily === 'Feather' ? (
            <Feather name={icon as any} size={20} color="#C8102E" />
          ) : (
            <FontAwesome5 name={icon} size={20} color="#C8102E" />
          )}
        </View>
        <View style={styles.mainInfo}>
          <View style={styles.headerRow}>
            <Text style={styles.primaryId} numberOfLines={1}>
              {primaryId}
            </Text>
            <View style={styles.headerActions}>
              <AccountStatusBadge status={status} />
              {onDelete ? (
                <TouchableOpacity onPress={onDelete} hitSlop={8} style={styles.deleteBtn}>
                  <FontAwesome5 name="trash-alt" size={14} color="#C8102E" />
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.subtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>

      <View style={styles.divider} />

      <View style={styles.metaGrid}>
        <View style={styles.metaCol}>
          <Text style={styles.metaLabel}>{meta[0].label}</Text>
          <Text style={styles.metaValue} numberOfLines={1}>
            {meta[0].value || '—'}
          </Text>
        </View>
        <View style={styles.metaCol}>
          <Text style={styles.metaLabel}>{meta[1].label}</Text>
          <Text style={styles.metaValue} numberOfLines={1}>
            {meta[1].value || '—'}
          </Text>
        </View>
      </View>

      <View style={styles.metaGrid}>
        <View style={styles.metaCol}>
          <Text style={styles.metaLabel}>{meta[2].label}</Text>
          <Text style={styles.metaValue} numberOfLines={1}>
            {meta[2].value || '—'}
          </Text>
        </View>
        <View style={styles.metaCol}>
          <Text style={styles.metaLabel}>{meta[3].label}</Text>
          <Text style={styles.metaValue} numberOfLines={1}>
            {meta[3].value || '—'}
          </Text>
        </View>
      </View>

      <TouchableOpacity style={styles.viewDetailsBtn} onPress={onViewDetails} activeOpacity={0.7}>
        <Text style={styles.viewDetailsText}>{viewLabel}</Text>
        <FontAwesome5 name="chevron-right" size={13} color="#C8102E" />
      </TouchableOpacity>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8E8E8',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
  },
  topSection: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FCE8EB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  mainInfo: { flex: 1 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  primaryId: {
    fontSize: 13,
    fontWeight: '600',
    color: '#777777',
    flex: 1,
    marginRight: 8,
  },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  deleteBtn: { padding: 4 },
  title: { fontSize: 16, fontWeight: '600', color: '#202124' },
  subtitle: { fontSize: 13, color: '#777777', marginTop: 2 },
  divider: { height: 1, backgroundColor: '#F1F2F4', marginVertical: 10 },
  metaGrid: { flexDirection: 'row', gap: 12, marginBottom: 8 },
  metaCol: { flex: 1 },
  metaLabel: { fontSize: 12, color: '#777777' },
  metaValue: { fontSize: 13, fontWeight: '600', color: '#202124', marginTop: 1 },
  viewDetailsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingTop: 6,
    gap: 2,
  },
  viewDetailsText: { fontSize: 14, fontWeight: '600', color: '#C8102E' },
});
