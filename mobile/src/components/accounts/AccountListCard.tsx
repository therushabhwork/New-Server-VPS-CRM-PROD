import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { AccountProfileIcon } from './AccountProfileIcon';
import { AccountStatusBadge } from './AccountStatusBadge';

interface AccountListCardProps {
  accountId: string;
  accountName: string;
  projectName: string;
  status: string;
  owner: string;
  category: string;
  state: string;
  poValue: string;
  onDelete: () => void;
  onViewDetails: () => void;
}

export const AccountListCard = React.memo(function AccountListCard({
  accountId,
  accountName,
  projectName,
  status,
  owner,
  category,
  state,
  poValue,
  onDelete,
  onViewDetails,
}: AccountListCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.topSection}>
        <AccountProfileIcon />
        <View style={styles.mainInfo}>
          <View style={styles.headerRow}>
            <Text style={styles.accountId} numberOfLines={1}>
              {accountId}
            </Text>
            <View style={styles.headerActions}>
              <AccountStatusBadge status={status} />
              <TouchableOpacity onPress={onDelete} hitSlop={8} style={styles.deleteBtn}>
                <Feather name="trash-2" size={14} color="#C8102E" />
              </TouchableOpacity>
            </View>
          </View>
          <Text style={styles.accountName} numberOfLines={2}>
            {accountName}
          </Text>
          {projectName ? (
            <Text style={styles.projectName} numberOfLines={1}>
              {projectName}
            </Text>
          ) : null}
        </View>
      </View>

      <View style={styles.divider} />

      <View style={styles.metaGrid}>
        <View style={styles.metaCol}>
          <Text style={styles.metaLabel}>Owner</Text>
          <Text style={styles.metaValue} numberOfLines={1}>
            {owner || '—'}
          </Text>
        </View>
        <View style={styles.metaCol}>
          <Text style={styles.metaLabel}>Category</Text>
          <Text style={styles.metaValue} numberOfLines={1}>
            {category || '—'}
          </Text>
        </View>
      </View>

      <View style={styles.metaGrid}>
        <View style={styles.metaCol}>
          <Text style={styles.metaLabel}>State</Text>
          <Text style={styles.metaValue} numberOfLines={1}>
            {state || '—'}
          </Text>
        </View>
        <View style={styles.metaCol}>
          <Text style={styles.metaLabel}>PO Value</Text>
          <Text style={styles.metaValue} numberOfLines={1}>
            {poValue || '—'}
          </Text>
        </View>
      </View>

      <TouchableOpacity style={styles.viewDetailsBtn} onPress={onViewDetails} activeOpacity={0.7}>
        <Text style={styles.viewDetailsText}>View Details</Text>
        <Feather name="chevron-right" size={16} color="#C8102E" />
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
  mainInfo: {
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  accountId: {
    fontSize: 13,
    fontWeight: '600',
    color: '#777777',
    flex: 1,
    marginRight: 8,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  deleteBtn: {
    padding: 4,
  },
  accountName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#202124',
  },
  projectName: {
    fontSize: 13,
    color: '#777777',
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F2F4',
    marginVertical: 10,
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
    fontSize: 12,
    color: '#777777',
  },
  metaValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#202124',
    marginTop: 1,
  },
  viewDetailsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingTop: 6,
    gap: 2,
  },
  viewDetailsText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#C8102E',
  },
});
