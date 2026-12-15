import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import apiClient from '../../api/client';
import { colors } from '../../theme/colors';
import { BottomSheet } from '../details/BottomSheet';
import { SelectField } from '../accounts/SelectField';

const STATUS_OPTIONS = [
  { label: 'New', value: 'new' },
  { label: 'Follow Up', value: 'follow_up' },
  { label: 'Technical Offer', value: 'technical_offer' },
  { label: 'Priority 1', value: 'priority_1' },
  { label: 'Commercial Offer', value: 'commercial_offer' },
  { label: 'Priority 2', value: 'priority_2' },
  { label: 'Quotation Sent', value: 'quotation_sent' },
  { label: 'Quote Revision', value: 'quote_revision' },
  { label: 'Order Received', value: 'order_received' },
  { label: 'Convert To PO', value: 'convert_to_po' },
  { label: 'Order Lost', value: 'order_lost' },
  { label: 'Converted', value: 'converted' },
  { label: 'Rejected', value: 'rejected' },
  { label: 'Contacted', value: 'contacted' },
  { label: 'Closed', value: 'closed' },
];

interface ChangeStatusModalProps {
  visible: boolean;
  entityType: 'account' | 'deal';
  entityId: string;
  recordName: string;
  currentStatus?: string;
  onClose: () => void;
  onUpdated: (updatedFields: Record<string, any>) => void;
}

export function ChangeStatusModal({
  visible,
  entityType,
  entityId,
  recordName,
  currentStatus,
  onClose,
  onUpdated,
}: ChangeStatusModalProps) {
  const [status, setStatus] = useState(currentStatus || 'new');
  const [poValue, setPoValue] = useState('');
  const [jobNo, setJobNo] = useState('');
  const [reasonForLost, setReasonForLost] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setStatus(currentStatus || 'new');
      setPoValue('');
      setJobNo('');
      setReasonForLost('');
      setNotes('');
    }
  }, [visible, currentStatus]);

  const needsPoFields = ['order_received', 'convert_to_po', 'converted'].includes(status);
  const needsLostReason = ['order_lost', 'rejected'].includes(status);

  const handleSave = async () => {
    if (!status) {
      Alert.alert('Validation', 'Please select a status.');
      return;
    }
    if (needsLostReason && !reasonForLost.trim()) {
      Alert.alert('Validation', 'Please enter a reason.');
      return;
    }
    try {
      setSaving(true);
      const endpoint = entityType === 'account' ? `/leads/${entityId}` : `/deals/${entityId}`;
      const payload: Record<string, any> =
        entityType === 'account'
          ? { accountStatus: status, status, stage: status }
          : { status, stage: status };

      if (needsPoFields) {
        if (poValue.trim()) payload.poValue = Number(poValue) || poValue.trim();
        if (jobNo.trim()) payload.jobNo = jobNo.trim();
      }
      if (needsLostReason && reasonForLost.trim()) {
        payload.reasonForLost = reasonForLost.trim();
      }
      if (notes.trim()) {
        payload.statusNotes = notes.trim();
      }

      await apiClient.put(endpoint, payload);
      onUpdated(payload);
      onClose();
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.message || 'Failed to update status.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet visible={visible} title="Change Status" onClose={onClose}>
      <Text style={styles.label}>RECORD</Text>
      <View style={styles.recordBox}>
        <Text style={styles.recordName} numberOfLines={1}>
          {recordName || '-'}
        </Text>
      </View>

      <SelectField
        label="Select Status"
        required
        value={status}
        options={STATUS_OPTIONS}
        onChange={setStatus}
      />

      {needsPoFields && (
        <View style={styles.conditionalBox}>
          <Text style={styles.label}>PO VALUE</Text>
          <TextInput
            style={styles.input}
            keyboardType="numeric"
            placeholder="Enter PO value"
            placeholderTextColor={colors.textMuted}
            value={poValue}
            onChangeText={setPoValue}
          />
          <Text style={[styles.label, { marginTop: 8 }]}>JOB NO</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter Job No"
            placeholderTextColor={colors.textMuted}
            value={jobNo}
            onChangeText={setJobNo}
          />
        </View>
      )}

      {needsLostReason && (
        <View style={styles.conditionalBox}>
          <Text style={styles.label}>REASON *</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter reason..."
            placeholderTextColor={colors.textMuted}
            value={reasonForLost}
            onChangeText={setReasonForLost}
          />
        </View>
      )}

      <Text style={styles.label}>STATUS NOTES</Text>
      <TextInput
        style={[styles.input, { minHeight: 70, textAlignVertical: 'top', marginBottom: 14 }]}
        placeholder="Optional status notes..."
        placeholderTextColor={colors.textMuted}
        multiline
        value={notes}
        onChangeText={setNotes}
      />

      <TouchableOpacity
        style={[styles.saveBtn, saving && { opacity: 0.7 }]}
        onPress={handleSave}
        disabled={saving}
      >
        {saving ? (
          <ActivityIndicator color="#FFFFFF" size="small" />
        ) : (
          <Text style={styles.saveText}>Save Status</Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
        <Text style={styles.cancelText}>Close</Text>
      </TouchableOpacity>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
    marginBottom: 6,
    letterSpacing: 0.4,
  },
  recordBox: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  recordName: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  statusList: {
    maxHeight: 160,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    marginBottom: 12,
    backgroundColor: colors.card,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  statusRowActive: {
    backgroundColor: colors.primaryLight,
  },
  statusText: {
    fontSize: 13,
    color: colors.textPrimary,
    fontWeight: '500',
  },
  statusTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  check: {
    color: colors.primary,
    fontWeight: '700',
  },
  conditionalBox: {
    marginBottom: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: colors.textPrimary,
    backgroundColor: colors.card,
  },
  saveBtn: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 8,
  },
  saveText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  cancelBtn: {
    paddingVertical: 10,
    alignItems: 'center',
  },
  cancelText: {
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
});
