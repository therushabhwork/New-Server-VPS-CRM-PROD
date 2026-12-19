import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { Feather } from '@expo/vector-icons';

interface ApprovalConfirmDialogProps {
  visible: boolean;
  quotationNumber: string;
  revisionCode?: string;
  isApproving: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ApprovalConfirmDialog({
  visible,
  quotationNumber,
  revisionCode,
  isApproving,
  onConfirm,
  onCancel,
}: ApprovalConfirmDialogProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.overlay}>
        <View style={styles.dialog}>
          <View style={styles.iconCircle}>
            <Feather name="check" size={24} color="#C8102E" />
          </View>
          <Text style={styles.title}>Approve Quotation?</Text>
          <Text style={styles.subtitle}>
            Are you sure you want to approve this quotation{revisionCode ? ' revision' : ''}?
          </Text>

          <View style={styles.metaBox}>
            <Text style={styles.metaText}>Quotation: {quotationNumber || '—'}</Text>
            {revisionCode ? (
              <Text style={styles.metaText}>Revision: {revisionCode}</Text>
            ) : null}
          </View>

          <TouchableOpacity
            style={[styles.approveBtn, isApproving && styles.disabled]}
            onPress={onConfirm}
            disabled={isApproving}
          >
            {isApproving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.approveText}>APPROVE</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.cancelBtn}
            onPress={onCancel}
            disabled={isApproving}
          >
            <Text style={styles.cancelText}>CANCEL</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  dialog: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 20,
    alignItems: 'center',
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FDECEC',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: { fontSize: 17, fontWeight: '700', color: '#202124', marginBottom: 6 },
  subtitle: { fontSize: 13, color: '#737373', textAlign: 'center', marginBottom: 14 },
  metaBox: {
    width: '100%',
    backgroundColor: '#F7F7F8',
    borderRadius: 8,
    padding: 10,
    marginBottom: 16,
    gap: 4,
  },
  metaText: { fontSize: 13, fontWeight: '600', color: '#202124' },
  approveBtn: {
    width: '100%',
    height: 44,
    borderRadius: 8,
    backgroundColor: '#C8102E',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  approveText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  cancelBtn: {
    width: '100%',
    height: 44,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E6E6E6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelText: { color: '#737373', fontSize: 14, fontWeight: '600' },
  disabled: { opacity: 0.65 },
});
