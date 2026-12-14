import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors } from '../../theme/colors';

export interface ActivityItemData {
  id?: string;
  description?: string;
  message?: string;
  userName?: string;
  createdAt?: string;
  type?: 'recent' | 'system';
}

export function ActivityUpdates({ items = [] }: { items?: ActivityItemData[] }) {
  const [tab, setTab] = useState<'recent' | 'system'>('recent');
  const [limit, setLimit] = useState(5);

  const filtered = items.filter((i) => (tab === 'system' ? i.type === 'system' : i.type !== 'system'));
  const visible = filtered.slice(0, limit);

  return (
    <View style={styles.card}>
      <Text style={styles.heading}>ACTIVITY & UPDATES</Text>
      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, tab === 'recent' && styles.tabActive]}
          onPress={() => setTab('recent')}
        >
          <Text style={[styles.tabText, tab === 'recent' && styles.tabTextActive]}>
            Recent Updates
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, tab === 'system' && styles.tabActive]}
          onPress={() => setTab('system')}
        >
          <Text style={[styles.tabText, tab === 'system' && styles.tabTextActive]}>
            System Updates
          </Text>
        </TouchableOpacity>
      </View>

      {visible.length === 0 ? (
        <Text style={styles.empty}>No updates available.</Text>
      ) : (
        <ScrollView
          nestedScrollEnabled
          showsVerticalScrollIndicator
          style={limit > 5 ? styles.internalScroll : undefined}
        >
          {visible.map((u, idx) => (
            <View key={u.id || String(idx)} style={styles.item}>
              <View style={styles.itemTop}>
                <View style={styles.userRow}>
                  <Feather name="message-circle" size={13} color={colors.primary} />
                  <Text style={styles.user} numberOfLines={1}>
                    {u.userName || 'System'}
                  </Text>
                </View>
                <Text style={styles.meta} numberOfLines={1}>
                  {u.createdAt ? new Date(u.createdAt).toLocaleString() : ''}
                </Text>
              </View>
              <Text style={styles.desc}>{u.description || u.message || '-'}</Text>
            </View>
          ))}
        </ScrollView>
      )}

      {filtered.length > limit && (
        <TouchableOpacity style={styles.loadMore} onPress={() => setLimit((l) => l + 5)}>
          <Text style={styles.loadMoreText}>Load More</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 16,
  },
  internalScroll: {
    maxHeight: 280,
  },
  heading: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  tabs: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  tab: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    alignItems: 'center',
  },
  tabActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  tabTextActive: {
    color: '#FFFFFF',
  },
  item: {
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    backgroundColor: colors.background,
    marginBottom: 8,
  },
  itemTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
    gap: 8,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
  },
  user: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
    flexShrink: 1,
  },
  desc: {
    fontSize: 13,
    color: colors.textPrimary,
  },
  meta: {
    fontSize: 10,
    color: colors.textMuted,
    flexShrink: 0,
  },
  empty: {
    fontSize: 13,
    color: colors.textMuted,
    textAlign: 'center',
    paddingVertical: 12,
  },
  loadMore: {
    marginTop: 8,
    alignItems: 'center',
    paddingVertical: 8,
  },
  loadMoreText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
  },
});
