import React from 'react';
import {
  View,
  Text,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import { DocumentHeader } from '../../../../src/components/documents/DocumentHeader';
import { RevisionSectionCard } from '../../../../src/components/quotation-revisions/RevisionSectionCard';
import { RevisionLineItems } from '../../../../src/components/quotation-revisions/RevisionLineItems';
import { useRevisionDetails } from '../../../../src/hooks/quotation-revisions/useRevisionDetails';
import { ApproveButton } from '../../../../src/components/quotation-approval/ApproveButton';
import { ApprovalConfirmDialog } from '../../../../src/components/quotation-approval/ApprovalConfirmDialog';
import { ApprovedStatusCard } from '../../../../src/components/quotation-approval/ApprovedStatusCard';
import { useQuotationApproval } from '../../../../src/hooks/quotation-approval/useQuotationApproval';

export default function RevisionDetailsScreen() {
  const { id, revisionCode } = useLocalSearchParams<{ id: string; revisionCode: string }>();
  const quotationId = String(id || '');
  const code = decodeURIComponent(String(revisionCode || ''));

  const { data, isLoading, error, refresh } = useRevisionDetails(quotationId, code);
  const {
    confirmVisible,
    isApproving,
    openConfirm,
    closeConfirm,
    confirmApprove,
  } = useQuotationApproval({
    quotationId,
    revisionCode: code,
    onApproved: refresh,
  });

  const isApproved = String(data?.status || '').toLowerCase() === 'approved';
  const isRejected = String(data?.status || '').toLowerCase() === 'rejected';

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <DocumentHeader title={`Revision ${code}`} onBack={() => router.back()} />

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#C8102E" />
        </View>
      ) : error || !data ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error || 'Revision details not found.'}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={refresh}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={true}>
          {/* 1. Revision Information */}
          <RevisionSectionCard
            title="Revision Information"
            rows={[
              { label: 'Revision Code', value: data.revisionCode },
              { label: 'Quotation Number', value: data.quotationNumber },
              { label: 'Quotation Date', value: data.quotationDate },
              { label: 'Valid Until', value: data.validUntilDate },
              { label: 'Module', value: data.module },
            ]}
          />

          {/* 2. Customer Information */}
          <RevisionSectionCard
            title="Customer Information"
            rows={[
              { label: 'Customer Name', value: data.customerName },
              { label: 'Contact Person', value: data.contactPerson },
              { label: 'Email', value: data.email },
              { label: 'GSTIN', value: data.gstin },
              { label: 'Address', value: data.address },
            ]}
          />

          {/* 3. Sales & Project Information */}
          <RevisionSectionCard
            title="Sales & Project Information"
            rows={[
              { label: 'Account Owner', value: data.accountOwner },
              { label: 'Project Name', value: data.projectName },
              { label: 'Customer Ref No', value: data.customerRefNo },
              { label: 'Customer Ref Date', value: data.customerRefDate },
              { label: 'Currency', value: data.currency },
            ]}
          />

          {/* 4. Quotation Line Items */}
          <RevisionLineItems items={data.items} currency={data.currency} />

          {/* 5. Commercial Information */}
          <RevisionSectionCard
            title="Commercial Information"
            rows={[
              { label: 'Subtotal', value: `${data.currency} ${data.subtotal}` },
              { label: 'Product Tax', value: `${data.currency} ${data.totalProductTax}` },
              { label: 'Grand Total', value: `${data.currency} ${data.grandTotal}`, highlight: true },
              { label: 'Currency', value: data.currency },
              { label: 'Status', value: data.status },
            ]}
          />

          {/* 6. Commercial Terms & Conditions */}
          <RevisionSectionCard
            title="Commercial Terms & Conditions"
            rows={[
              { label: 'Delivery', value: data.deliveryTerms },
              { label: 'Payment', value: data.paymentTerms },
              { label: 'Warranty', value: data.warranty },
              ...(data.remarks ? [{ label: 'Remarks', value: data.remarks }] : []),
              ...(data.notes ? [{ label: 'Notes', value: data.notes }] : []),
            ]}
          />

          {/* 7. User Information */}
          <RevisionSectionCard
            title="User Information"
            rows={[
              { label: 'Created By', value: data.createdBy },
              { label: 'Updated By', value: data.updatedBy },
            ]}
          />

          {isApproved ? (
            <ApprovedStatusCard />
          ) : !isRejected ? (
            <ApproveButton
              isApproving={isApproving}
              isApproved={isApproved}
              onPress={openConfirm}
            />
          ) : null}

          <ApprovalConfirmDialog
            visible={confirmVisible}
            quotationNumber={data.quotationNumber}
            revisionCode={data.revisionCode}
            isApproving={isApproving}
            onConfirm={confirmApprove}
            onCancel={closeConfirm}
          />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F7F7F8' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  content: { padding: 16, paddingBottom: 32 },
  errorText: { fontSize: 14, color: '#C8102E', textAlign: 'center', marginBottom: 12 },
  retryBtn: {
    backgroundColor: '#C8102E',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
  },
  retryText: { color: '#FFFFFF', fontWeight: '600' },
});
