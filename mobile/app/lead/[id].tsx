import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, ScrollView, Linking, TextInput, TouchableOpacity, Alert, BackHandler } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import apiClient from '../../src/api/client';
import { RootBottomNav } from '../../src/components/navigation/RootBottomNav';
import { AppHeader } from '../../src/components/ui/AppHeader';
import { DetailHeader } from '../../src/components/details/DetailHeader';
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

export default function LeadDetailScreen() {
  const { id } = useLocalSearchParams();
  const { user } = useAuth();
  const handleBack = () => {
    router.replace((user?.role === 'admin' ? '/(admin)/leads' : '/(tabs)/leads') as any);
  };
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleBack();
      return true;
    });
    return () => sub.remove();
  }, [user]);
  const [lead, setLead] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [remarkOpen, setRemarkOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [reminderOpen, setReminderOpen] = useState(false);
  const [remarksList, setRemarksList] = useState<any[]>([]);

  const fetchRemarks = async () => {
    try {
      const res = await apiClient.get('/remarks', {
        params: { relatedEntityType: 'account', relatedEntityId: id },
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
      await apiClient.put(`/leads/${id}`, { [key]: val });
      setLead((prev: any) => ({ ...prev, [key]: val }));
    } catch {
      Alert.alert('Error', 'Failed to update field');
    }
  };

  useEffect(() => {
    const fetchLead = async () => {
      try {
        const response = await apiClient.get(`/leads/${id}`);
        if (response.data?.success) {
          setLead(response.data.data);
        }
      } catch (error) {
        console.error('Error fetching lead details:', error);
      } finally {
        setIsLoading(false);
      }
    };
    if (id) fetchLead();
  }, [id]);

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#33447D" />
      </View>
    );
  }

  if (!lead) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>Lead not found.</Text>
      </View>
    );
  }

  return (
    <RootBottomNav>
      <AppHeader title="Account Details" showBack onBack={handleBack} />
      <ScrollView style={[styles.container, { backgroundColor: colors.background }]} contentContainerStyle={{ padding: 10, paddingBottom: 110 }}>
        <DetailHeader
          title={lead.accountName || lead.customerName || lead.name || lead.title || 'Account Details'}
          subtitle={lead.projectName ? `Project: ${lead.projectName}` : undefined}
          status={lead.accountStatus || lead.status || 'New'}
          owner={lead.accountOwner || lead.ownerUserId}
          meta={lead.state}
        />
        <PipelineProgress
          title="ACCOUNT PIPELINE"
          currentStage={lead.stage || lead.accountStatus || lead.status}
          owner={lead.accountOwner || lead.ownerUserId}
          updatedAt={lead.updatedAt}
        />
        <QuickActions
          actions={[
            { key: 'email', label: 'Email', icon: 'mail', onPress: () => lead.email && Linking.openURL(`mailto:${lead.email}`) },
            { key: 'call', label: 'Call', icon: 'phone', onPress: () => (lead.phone || lead.contactMobile) && Linking.openURL(`tel:${lead.phone || lead.contactMobile}`) },
            { key: 'remark', label: 'Remark', icon: 'message-square', onPress: () => setRemarkOpen(true) },
            { key: 'reminder', label: 'Reminder', icon: 'bell', onPress: () => setReminderOpen(true) },
            { key: 'status', label: 'Status', icon: 'check-circle', onPress: () => setStatusOpen(true) },
            { key: 'doc', label: 'Document', icon: 'file-text', onPress: () => router.push(`/accounts/documents/add/${id}`) },
            { key: 'po', label: 'Convert PO', icon: 'repeat', onPress: () => {} },
          ]}
        />
        <ReminderBadge relatedEntityType="account" relatedEntityId={String(id || '')} />
        <ExpandableSection title="Contact & Address" defaultExpanded>
          <EditableFieldRow label="Contact Person" fieldKey="contactPerson" value={lead.contactPerson} onSave={handleUpdateField} />
          <EditableFieldRow label="Phone" fieldKey="phone" value={lead.phone || lead.contactMobile} onSave={handleUpdateField} />
          <EditableFieldRow label="Email" fieldKey="email" value={lead.email} onSave={handleUpdateField} />
          <EditableFieldRow label="Address" fieldKey="address" value={lead.address} onSave={handleUpdateField} />
          <EditableFieldRow label="State" fieldKey="state" value={lead.state} onSave={handleUpdateField} />
        </ExpandableSection>
        <ExpandableSection title="Customer & Project Information" defaultExpanded={false}>
          <View style={styles.row}><Text style={styles.label}>Customer Name</Text><Text style={styles.value}>{lead.customerName || '-'}</Text></View>
          <View style={styles.row}><Text style={styles.label}>Industry Type</Text><Text style={styles.value}>{lead.industryType || '-'}</Text></View>
          <View style={styles.row}><Text style={styles.label}>Category</Text><Text style={styles.value}>{lead.accountCategory || '-'}</Text></View>
          <View style={styles.row}><Text style={styles.label}>Description</Text><Text style={styles.value}>{lead.description || '-'}</Text></View>
        </ExpandableSection>
        <ExpandableSection title="Additional Information" defaultExpanded={false}>
          <View style={styles.row}><Text style={styles.label}>Project Location</Text><Text style={styles.value}>{lead.projectLocation || '-'}</Text></View>
          <View style={styles.row}><Text style={styles.label}>Consultant Name</Text><Text style={styles.value}>{lead.consultantName || '-'}</Text></View>
          <View style={styles.row}><Text style={styles.label}>PMC Name</Text><Text style={styles.value}>{lead.pmcName || '-'}</Text></View>
          <View style={styles.row}><Text style={styles.label}>Architect Name</Text><Text style={styles.value}>{lead.architectName || '-'}</Text></View>
          <View style={styles.row}><Text style={styles.label}>Alternate Phone</Text><Text style={styles.value}>{lead.alternatePhone || '-'}</Text></View>
          <View style={styles.row}><Text style={styles.label}>Alternate Email</Text><Text style={styles.value}>{lead.alternateEmail || '-'}</Text></View>
        </ExpandableSection>
        <ExpandableSection title="Activity & Updates" defaultExpanded={false}>
          <ActivityUpdates items={[...remarksList, ...(lead.activities || []).map((a: any) => ({ ...a, type: 'system' as const }))]} />
        </ExpandableSection>
      </ScrollView>
      <RemarkBottomSheet
        visible={remarkOpen}
        entityType="account"
        entityId={String(id || '')}
        recordName={lead.accountName || lead.customerName || lead.name || 'Account'}
        onClose={() => setRemarkOpen(false)}
        onSaved={fetchRemarks}
      />
      <ChangeStatusModal
        visible={statusOpen}
        entityType="account"
        entityId={String(id || '')}
        recordName={lead.accountName || lead.customerName || lead.name || 'Account'}
        currentStatus={lead.accountStatus || lead.status || lead.stage}
        onClose={() => setStatusOpen(false)}
        onUpdated={(fields) => setLead((prev: any) => ({ ...prev, ...fields }))}
      />
      <AddReminderModal
        visible={reminderOpen}
        entityType="account"
        entityId={String(id || '')}
        recordName={lead.accountName || lead.customerName || lead.name || 'Account'}
        onClose={() => setReminderOpen(false)}
      />
    </RootBottomNav>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f7fa',
    padding: 16,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    backgroundColor: '#ffffff',
    padding: 20,
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#2d3748',
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    paddingBottom: 8,
  },
  row: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  label: {
    width: 90,
    fontSize: 16,
    fontWeight: '600',
    color: '#4a5568',
  },
  value: {
    flex: 1,
    fontSize: 16,
    color: '#2d3748',
  },
  errorText: {
    fontSize: 16,
    color: '#e53e3e',
  }
});
