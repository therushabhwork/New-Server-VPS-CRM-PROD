import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, Linking, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { resolveOwnerName, useUserMap } from '../../src/utils/userLookup';
import apiClient from '../../src/api/client';
import { RootBottomNav } from '../../src/components/navigation/RootBottomNav';
import { AppHeader } from '../../src/components/ui/AppHeader';
import { DetailHeader } from '../../src/components/details/DetailHeader';
import { MetricGrid } from '../../src/components/details/MetricGrid';
import { PipelineProgress } from '../../src/components/details/PipelineProgress';
import { ExpandableSection } from '../../src/components/details/ExpandableSection';
import { ActivityUpdates } from '../../src/components/details/ActivityUpdates';
import { QuickActions } from '../../src/components/details/QuickActions';
import { ReminderBadge } from '../../src/components/reminders/ReminderBadge';
import { BottomSheet } from '../../src/components/details/BottomSheet';
import { EditableFieldRow } from '../../src/components/details/EditableFieldRow';
import { RemarkBottomSheet } from '../../src/components/remarks/RemarkBottomSheet';
import { ChangeStatusModal } from '../../src/components/status/ChangeStatusModal';
import { AddReminderModal } from '../../src/components/reminders/AddReminderModal';
import { colors } from '../../src/theme/colors';

export default function DealDetailsPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const userMap = useUserMap();
  const handleBack = () => {
    router.replace((user?.role === 'admin' ? '/(admin)/deals' : '/(tabs)/deals') as any);
  };
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleBack();
      return true;
    });
    return () => sub.remove();
  }, [user]);
  const [deal, setDeal] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [remarkOpen, setRemarkOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [reminderOpen, setReminderOpen] = useState(false);
  const [remarksList, setRemarksList] = useState<any[]>([]);

  const fetchRemarks = async () => {
    try {
      const res = await apiClient.get('/remarks', {
        params: { relatedEntityType: 'deal', relatedEntityId: id },
      });
      const list = res.data?.data || res.data?.remarks || [];
      if (Array.isArray(list)) {
        setRemarksList(
          list.map((r: any) => ({
            id: r._id || r.id,
            description: r.content || r.remark || r.description || r.message || '',
            userName: r.userName || r.createdByName || r.createdBy,
            createdAt: r.createdAt,
            type: (r.isSystem || r.category === 'system' || (r.content || '').toLowerCase().startsWith('re-assign') ? 'system' : 'recent') as 'system' | 'recent',
          }))
        );
      }
    } catch {}
  };

  useEffect(() => {
    if (id) fetchRemarks();
  }, [id]);

  const handleUpdateField = async (key: string, val: string) => {
    try {
      await apiClient.put(`/deals/${id}`, { [key]: val });
      setDeal((prev: any) => ({ ...prev, [key]: val }));
    } catch {
      Alert.alert('Error', 'Failed to update field');
    }
  };

  useEffect(() => {
    const fetchDeal = async () => {
      try {
        const res = await apiClient.get(`/deals/${id}`);
        if (res.data?.success) {
          setDeal(res.data.data);
        }
      } catch (err) {
        console.error('Error fetching deal details:', err);
      } finally {
        setIsLoading(false);
      }
    };
    if (id) fetchDeal();
  }, [id]);

  if (isLoading) {
    return (
      <RootBottomNav>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </RootBottomNav>
    );
  }

  if (!deal) {
    return (
      <RootBottomNav>
        <View style={styles.center}>
          <Text style={styles.empty}>Deal not found.</Text>
        </View>
      </RootBottomNav>
    );
  }

  const dealValue = deal.dealValue ?? deal.amount ?? 0;
  const poValue = deal.poValue ?? 0;

  return (
    <RootBottomNav>
      <AppHeader title="Deal Details" showBack onBack={handleBack} />
      <ScrollView style={styles.container} contentContainerStyle={{ padding: 16, paddingBottom: 160 }}>
        <DetailHeader
          title={deal.dealName || deal.projectName || deal.title || 'Deal Details'}
          subtitle={deal.customerName ? `Customer: ${deal.customerName}` : undefined}
          status={deal.status || deal.stage || 'New'}
          owner={resolveOwnerName(deal.dealOwner || deal.ownerUserId, userMap)}
          meta={deal.dealNo ? `Deal No: ${deal.dealNo}` : undefined}
        />

        <MetricGrid
          items={[
            { label: 'DEAL VALUE', value: `₹${Number(dealValue).toLocaleString()}` },
            { label: 'DEAL SCORE', value: String(deal.dealScore ?? 0) },
            { label: 'PROBABILITY', value: `${deal.probability ?? 0}%` },
            { label: 'DEAL TYPE', value: deal.dealType || '-' },
            {
              label: 'DEAL DATE',
              value: deal.dealDate ? new Date(deal.dealDate).toLocaleDateString() : '-',
            },
            {
              label: 'EXPECTED CLOSE',
              value: deal.expectedClosureDate
                ? new Date(deal.expectedClosureDate).toLocaleDateString()
                : '-',
            },
          ]}
        />

        <PipelineProgress
          title="DEAL PIPELINE"
          currentStage={deal.stage || deal.status}
          owner={resolveOwnerName(deal.dealOwner || deal.ownerUserId, userMap)}
          updatedAt={deal.updatedAt}
        />

        <QuickActions
          actions={[
            { key: 'email', label: 'Email', icon: 'mail', onPress: () => deal.email && Linking.openURL(`mailto:${deal.email}`) },
            { key: 'call', label: 'Call', icon: 'phone', onPress: () => (deal.phone || deal.contactPhone) && Linking.openURL(`tel:${deal.phone || deal.contactPhone}`) },
            { key: 'remark', label: 'Remark', icon: 'message-square', onPress: () => setRemarkOpen(true) },
            { key: 'reminder', label: 'Reminder', icon: 'bell', onPress: () => setReminderOpen(true) },
            { key: 'status', label: 'Status', icon: 'check-circle', onPress: () => setStatusOpen(true) },
            { key: 'doc', label: 'Document', icon: 'file-text', onPress: () => router.push(`/deals/quotations/upload/${id}`) },
            { key: 'po', label: 'Convert PO', icon: 'repeat', onPress: () => {} },
          ]}
        />
        <ReminderBadge relatedEntityType="deal" relatedEntityId={String(id || '')} />

        <ExpandableSection title="Contact Information" defaultExpanded>
          <EditableFieldRow label="Contact Name" fieldKey="contactPerson" value={deal.contactPerson || deal.contactName} onSave={handleUpdateField} />
          <EditableFieldRow label="Phone" fieldKey="phone" value={deal.phone || deal.contactPhone} onSave={handleUpdateField} />
          <EditableFieldRow label="Secondary Phone" fieldKey="secondaryPhone" value={deal.secondaryPhone} onSave={handleUpdateField} />
          <EditableFieldRow label="Email" fieldKey="email" value={deal.email} onSave={handleUpdateField} />
          <EditableFieldRow label="Address" fieldKey="address" value={deal.address} onSave={handleUpdateField} />
        </ExpandableSection>

        <ExpandableSection title="Deal Information" defaultExpanded={false}>
          <View style={styles.row}><Text style={styles.label}>Description</Text><Text style={styles.value}>{deal.description || '-'}</Text></View>
          <View style={styles.row}><Text style={styles.label}>Product Category</Text><Text style={styles.value}>{deal.productCategory || '-'}</Text></View>
          <View style={styles.row}><Text style={styles.label}>Project Name</Text><Text style={styles.value}>{deal.projectName || '-'}</Text></View>
          <View style={styles.row}><Text style={styles.label}>Job No.</Text><Text style={styles.value}>{deal.jobNo || '-'}</Text></View>
        </ExpandableSection>

        <ExpandableSection title="Other Details" defaultExpanded={false}>
          <View style={styles.row}><Text style={styles.label}>PO Value</Text><Text style={styles.value}>{poValue ? `₹${Number(poValue).toLocaleString()}` : '-'}</Text></View>
          <View style={styles.row}><Text style={styles.label}>Consultant Name</Text><Text style={styles.value}>{deal.consultantName || '-'}</Text></View>
          <View style={styles.row}><Text style={styles.label}>GSTIN</Text><Text style={styles.value}>{deal.gstin || '-'}</Text></View>
          <View style={styles.row}><Text style={styles.label}>City</Text><Text style={styles.value}>{deal.city || '-'}</Text></View>
        </ExpandableSection>

        <ExpandableSection title="Tracking Information" defaultExpanded={false}>
          <View style={styles.row}><Text style={styles.label}>Last Updated</Text><Text style={styles.value}>{deal.updatedAt ? new Date(deal.updatedAt).toLocaleDateString() : '-'}</Text></View>
          <View style={styles.row}><Text style={styles.label}>Added By</Text><Text style={styles.value}>{deal.addedBy || deal.dealOwner || '-'}</Text></View>
          <View style={styles.row}><Text style={styles.label}>Deal Type</Text><Text style={styles.value}>{deal.dealType || '-'}</Text></View>
        </ExpandableSection>

        <ExpandableSection title="Activity & Updates" defaultExpanded={false}>
          <ActivityUpdates items={[...remarksList, ...(deal.activities || []).map((a: any) => ({ ...a, type: 'system' as const }))]} />
        </ExpandableSection>
      </ScrollView>
      <RemarkBottomSheet
        visible={remarkOpen}
        entityType="deal"
        entityId={String(id || '')}
        recordName={deal.dealName || deal.projectName || deal.title || 'Deal'}
        onClose={() => setRemarkOpen(false)}
        onSaved={fetchRemarks}
      />
      <ChangeStatusModal
        visible={statusOpen}
        entityType="deal"
        entityId={String(id || '')}
        recordName={deal.dealName || deal.projectName || deal.title || 'Deal'}
        currentStatus={deal.status || deal.stage}
        onClose={() => setStatusOpen(false)}
        onUpdated={(fields) => setDeal((prev: any) => ({ ...prev, ...fields }))}
      />
      <AddReminderModal
        visible={reminderOpen}
        entityType="deal"
        entityId={String(id || '')}
        recordName={deal.dealName || deal.projectName || deal.title || 'Deal'}
        onClose={() => setReminderOpen(false)}
      />
    </RootBottomNav>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  empty: {
    fontSize: 14,
    color: colors.textMuted,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  label: {
    fontSize: 12,
    color: colors.textMuted,
    flex: 1,
  },
  value: {
    fontSize: 13,
    color: colors.textPrimary,
    fontWeight: '500',
    flex: 1,
    textAlign: 'right',
  },
});
