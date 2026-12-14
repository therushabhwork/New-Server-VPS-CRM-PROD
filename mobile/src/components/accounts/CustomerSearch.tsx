import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import apiClient from '../../api/client';
import { colors } from '../../theme/colors';

export interface CustomerRecord {
  _id?: string;
  id?: string | number;
  accountNo?: string;
  leadNo?: string;
  dealNo?: string;
  customerName?: string;
  accountName?: string;
  dealName?: string;
  name?: string;
  customerOwner?: string;
  accountOwner?: string;
  dealOwner?: string;
  ownerUserId?: string;
  address?: string;
  projectName?: string;
  industryType?: string;
  customerCategory?: string;
  accountCategory?: string;
  customerStatus?: string;
  status?: string;
  productCategory?: string;
  state?: string;
  gstin?: string;
  sourceCollection?: 'customers' | 'leads' | 'deals';
}

interface CustomerSearchProps {
  selectedCustomer: CustomerRecord | null;
  onSelectCustomer: (customer: CustomerRecord) => void;
  onClearCustomer: () => void;
}

const cleanVal = (v?: string | null) => {
  if (!v) return '';
  const s = String(v).trim();
  return s.toLowerCase() === 'null' ? '' : s;
};

const getDisplayName = (item: CustomerRecord) =>
  cleanVal(item.customerName) ||
  cleanVal(item.accountName) ||
  cleanVal(item.dealName) ||
  cleanVal(item.name) ||
  cleanVal(item.projectName) ||
  '-';

const CustomerResultItem = React.memo(
  ({
    item,
    isSelected,
    ownerMap,
    onPress,
  }: {
    item: CustomerRecord;
    isSelected: boolean;
    ownerMap: Record<string, string>;
    onPress: (item: CustomerRecord) => void;
  }) => {
    const title = item.projectName && item.projectName !== getDisplayName(item)
      ? `${getDisplayName(item)} | ${item.projectName}`
      : getDisplayName(item);
    const sourceLabel =
      item.sourceCollection === 'leads'
        ? 'Account'
        : item.sourceCollection === 'deals'
        ? 'Deal'
        : 'Customer';
    const rawOwner = item.accountOwner || item.dealOwner || item.customerOwner || item.ownerUserId || '';
    const owner = ownerMap[String(rawOwner)] || String(rawOwner);
    const subtext = [sourceLabel, owner].filter(Boolean).join(' | ');

    return (
      <Pressable
        style={({ pressed }) => [
          styles.resultItem,
          pressed && styles.resultItemPressed,
          isSelected && styles.resultItemSelected,
        ]}
        onPress={() => onPress(item)}
      >
        <View style={styles.resultTextWrap}>
          <Text style={styles.resultName} numberOfLines={1}>
            {title}
          </Text>
          {subtext ? (
            <Text style={styles.resultMeta} numberOfLines={1}>
              {subtext}
            </Text>
          ) : null}
        </View>
        <Feather name="chevron-right" size={16} color={colors.textMuted} />
      </Pressable>
    );
  }
);

export function CustomerSearch({
  selectedCustomer,
  onSelectCustomer,
  onClearCustomer,
}: CustomerSearchProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CustomerRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [ownerMap, setOwnerMap] = useState<Record<string, string>>({});
  const requestIdRef = useRef(0);

  useEffect(() => {
    apiClient
      .get('/users/directory')
      .then((res) => {
        const users = res.data?.data || res.data?.users || [];
        if (Array.isArray(users)) {
          const map: Record<string, string> = {};
          users.forEach((u: any) => {
            const name = u.name || u.fullName || u.username || '';
            if (u.id != null && name) map[String(u.id)] = name;
            if (u._id != null && name) map[String(u._id)] = name;
          });
          setOwnerMap(map);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setErrorMsg(null);
      setLoading(false);
      return;
    }

    const currentReqId = ++requestIdRef.current;
    const timer = setTimeout(async () => {
      try {
        setLoading(true);
        setErrorMsg(null);
        const [custRes, leadsRes, dealsRes] = await Promise.allSettled([
          apiClient.get('/customers', { params: { search: trimmed, limit: 15 } }),
          apiClient.get('/leads', { params: { search: trimmed, limit: 15 } }),
          apiClient.get('/deals', { params: { search: trimmed, limit: 15 } }),
        ]);

        if (currentReqId !== requestIdRef.current) return;

        const extract = (
          res: PromiseSettledResult<any>,
          source: 'customers' | 'leads' | 'deals'
        ): CustomerRecord[] => {
          if (res.status !== 'fulfilled') return [];
          const raw = res.value?.data?.data || res.value?.data?.[source] || [];
          return Array.isArray(raw)
            ? raw.map((item: any) => ({ ...item, sourceCollection: source }))
            : [];
        };

        const merged = [
          ...extract(custRes, 'customers'),
          ...extract(leadsRes, 'leads'),
          ...extract(dealsRes, 'deals'),
        ];

        const lower = trimmed.toLowerCase();
        const filtered = merged.filter((item) =>
          getDisplayName(item).toLowerCase().includes(lower) ||
          (item.projectName || '').toLowerCase().includes(lower)
        );

        setResults(filtered);
      } catch (err) {
        if (currentReqId !== requestIdRef.current) return;
        console.log('[CustomerSearch] Error searching:', err);
        setErrorMsg('Failed to search customers.');
        setResults([]);
      } finally {
        if (currentReqId === requestIdRef.current) {
          setLoading(false);
        }
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [query]);

  const handleSelect = useCallback(
    (item: CustomerRecord) => {
      onSelectCustomer(item);
      setQuery('');
      setResults([]);
    },
    [onSelectCustomer]
  );

  if (selectedCustomer) {
    return (
      <View style={styles.selectedBox}>
        <View style={{ flex: 1 }}>
          <Text style={styles.selectedLabel}>Selected Customer</Text>
          <Text style={styles.selectedName} numberOfLines={1}>
            {getDisplayName(selectedCustomer)}
          </Text>
        </View>
        <Pressable onPress={onClearCustomer} style={styles.clearBtn}>
          <Feather name="x" size={16} color={colors.primary} />
          <Text style={styles.clearText}>Change</Text>
        </Pressable>
      </View>
    );
  }

  const trimmedLen = query.trim().length;

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Search Existing Customer</Text>
      <View style={styles.inputRow}>
        <Feather name="search" size={16} color={colors.textMuted} />
        <TextInput
          style={styles.input}
          placeholder="Search customer, lead, or deal..."
          placeholderTextColor={colors.textMuted}
          value={query}
          onChangeText={setQuery}
        />
        {loading && <ActivityIndicator size="small" color={colors.primary} />}
        {query.length > 0 && !loading && (
          <Pressable
            onPress={() => {
              setQuery('');
              setResults([]);
              setErrorMsg(null);
            }}
            hitSlop={8}
          >
            <Feather name="x" size={16} color={colors.textMuted} />
          </Pressable>
        )}
      </View>

      {trimmedLen >= 2 && (results.length > 0 || errorMsg || !loading) && (
        <View style={styles.resultsCard}>
          <View style={styles.resultsHeader}>
            <Text style={styles.resultsHeaderTitle}>SEARCH RESULTS</Text>
            <Text style={styles.resultsHeaderCount}>{results.length}</Text>
          </View>

          {errorMsg ? (
            <Text style={styles.emptyText}>{errorMsg}</Text>
          ) : results.length === 0 && !loading ? (
            <Text style={styles.emptyText}>No matching records found.</Text>
          ) : (
            <ScrollView
              style={styles.resultsList}
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
            >
              {results.map((item, idx) => (
                <CustomerResultItem
                  key={`${item.sourceCollection || 'c'}-${item._id || item.id || idx}`}
                  item={item}
                  isSelected={false}
                  ownerMap={ownerMap}
                  onPress={handleSelect}
                />
              ))}
            </ScrollView>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 14,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 6,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    backgroundColor: colors.card,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: colors.textPrimary,
  },
  resultsCard: {
    marginTop: 8,
    maxHeight: 240,
    width: '100%',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.card,
    overflow: 'hidden',
  },
  resultsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.background,
  },
  resultsHeaderTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
    letterSpacing: 0.5,
  },
  resultsHeaderCount: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  resultsList: {
    maxHeight: 200,
  },
  resultItem: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  resultItemPressed: {
    backgroundColor: colors.background,
  },
  resultItemSelected: {
    backgroundColor: colors.primaryVeryLight,
  },
  resultTextWrap: {
    flex: 1,
    marginRight: 8,
  },
  resultName: {
    fontSize: 14,
    color: colors.textPrimary,
    fontWeight: '500',
  },
  resultMeta: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
  emptyText: {
    padding: 14,
    fontSize: 13,
    color: colors.textMuted,
    textAlign: 'center',
  },
  selectedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryVeryLight,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
  },
  selectedLabel: {
    fontSize: 11,
    color: colors.primary,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  selectedName: {
    fontSize: 15,
    color: colors.textPrimary,
    fontWeight: '700',
    marginTop: 2,
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  clearText: {
    fontSize: 13,
    color: colors.primary,
    fontWeight: '600',
  },
});
