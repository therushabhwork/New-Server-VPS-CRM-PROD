import React from 'react';
import {
  View,
  Text,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
  Linking,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import { colors } from '../../../../src/theme/colors';
import { DocumentHeader } from '../../../../src/components/documents/DocumentHeader';
import { EntityInfoCard } from '../../../../src/components/documents/EntityInfoCard';
import { RevisionHistoryCard } from '../../../../src/components/quotations/RevisionHistoryCard';
import { useRevisionHistory } from '../../../../src/hooks/quotations/useRevisionHistory';
import { getRevisionAttachmentViewUrl } from '../../../../src/services/quotations/quotationApi';

export default function RevisionHistoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const quotationId = String(id || '');
  const { summary, isLoading, error, refresh } = useRevisionHistory(quotationId);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <DocumentHeader title="Revision History" onBack={() => router.back()} />

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={refresh}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : !summary ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>No revision history available.</Text>
        </View>
      ) : (
        <FlatList
          data={summary.revisions}
          keyExtractor={(item) => item.revisionCode}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <View>
              <EntityInfoCard
                title={`${summary.entityContext} Quotation`}
                rows={[
                  { label: 'Company Name', value: summary.companyName },
                  { label: 'Base Quotation', value: summary.baseQuotationNumber },
                  { label: 'Total Revisions', value: String(summary.totalRevisions) },
                  { label: 'Current Revision', value: summary.currentRevision },
                ]}
              />
              <Text style={styles.sectionTitle}>REVISION HISTORY</Text>
            </View>
          }
          renderItem={({ item }) => (
            <RevisionHistoryCard
              revision={item}
              onViewDetails={() =>
                router.push(
                  `/quotations/${quotationId}/revisions/${encodeURIComponent(item.revisionCode)}` as any
                )
              }
              onViewAttachment={
                item.hasAttachment
                  ? () => {
                      const url = getRevisionAttachmentViewUrl(quotationId, item.revisionCode);
                      Linking.openURL(url).catch(() => {});
                    }
                  : undefined
              }
            />
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.white },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  listContent: { padding: 16, paddingBottom: 32 },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  errorText: { fontSize: 14, color: colors.primary, textAlign: 'center', marginBottom: 12 },
  retryBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
  },
  retryText: { color: colors.white, fontWeight: '600' },
  emptyText: { fontSize: 14, color: colors.textSecondary },
});
