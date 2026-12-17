import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import { colors } from '../../../../src/theme/colors';
import { DocumentHeader } from '../../../../src/components/documents/DocumentHeader';
import { EntityInfoCard } from '../../../../src/components/documents/EntityInfoCard';
import { FormInput } from '../../../../src/components/documents/FormInput';
import { FormDropdown } from '../../../../src/components/documents/FormDropdown';
import { FormDatePicker } from '../../../../src/components/documents/FormDatePicker';
import { FormTextArea } from '../../../../src/components/documents/FormTextArea';
import { DocumentFilePicker } from '../../../../src/components/documents/DocumentFilePicker';
import { SelectedFileCard } from '../../../../src/components/documents/SelectedFileCard';
import { FormFooter } from '../../../../src/components/documents/FormFooter';
import { pickDocumentFile, PickedDocument } from '../../../../src/utils/documents/filePicker';
import {
  CURRENCY_OPTIONS,
  QUOTATION_STATUS_OPTIONS,
  fetchDealSummary,
  submitDealQuotation,
  validateDealQuotationForm,
} from '../../../../src/features/deal-quotations/dealQuotationService';

const todayStr = () => new Date().toISOString().slice(0, 10);

export default function UploadDealQuotationScreen() {
  const { dealId } = useLocalSearchParams<{ dealId: string }>();
  const resolvedId = String(dealId || '');

  const [dealInfo, setDealInfo] = useState<any>(null);
  const [quoteNumber, setQuoteNumber] = useState('');
  const [quotationDate, setQuotationDate] = useState(todayStr());
  const [currency, setCurrency] = useState('INR');
  const [totalAmount, setTotalAmount] = useState('');
  const [totalProductTax, setTotalProductTax] = useState('');
  const [quotationStatus, setQuotationStatus] = useState('Open');
  const [validUntilDate, setValidUntilDate] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [address, setAddress] = useState('');
  const [remarks, setRemarks] = useState('');
  const [file, setFile] = useState<PickedDocument | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!resolvedId) return;
    let active = true;
    fetchDealSummary(resolvedId)
      .then((deal) => {
        if (!active || !deal) return;
        setDealInfo(deal);
        setContactPerson(deal.contactName || deal.customerName || '');
        setAddress(deal.address || deal.location || '');
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [resolvedId]);

  const handlePickFile = async () => {
    try {
      const picked = await pickDocumentFile();
      if (picked) {
        setFile(picked);
        setErrors((prev) => ({ ...prev, file: '' }));
      }
    } catch (err: any) {
      Alert.alert('File Picker Error', err?.message || 'Unable to select file.');
    }
  };

  const handleSubmit = async (notifyCustomer: boolean) => {
    if (isSubmitting) return;
    const formState = {
      quoteNumber,
      quotationDate,
      currency,
      totalAmount,
      totalProductTax,
      quotationStatus,
      validUntilDate,
      contactPerson,
      address,
      remarks,
      file,
    };

    const validationErrors = validateDealQuotationForm(formState);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      await submitDealQuotation(resolvedId, dealInfo, formState, notifyCustomer);
      Alert.alert(
        'Success',
        notifyCustomer
          ? 'Quotation saved and customer notified.'
          : 'Quotation saved successfully.',
        [{ text: 'OK', onPress: () => router.back() }]
      );
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Failed to save quotation. Please try again.';
      Alert.alert('Upload Failed', msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <DocumentHeader
        title="Upload Deal Quotation"
        subtitle={`Deal #${dealInfo?.dealNumber || dealInfo?.dealNo || resolvedId}`}
        onBack={() => router.back()}
      />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* A. Deal Information */}
          <EntityInfoCard
            title="Deal Information"
            rows={[
              { label: 'Deal Name', value: dealInfo?.dealName || dealInfo?.name || '—' },
              { label: 'Deal Number', value: String(dealInfo?.dealNumber || dealInfo?.dealNo || resolvedId) },
              { label: 'Contact', value: dealInfo?.contactName || dealInfo?.customerName || '—' },
              { label: 'Company', value: dealInfo?.companyName || '—' },
            ]}
          />

          {/* B. Quotation Details */}
          <Text style={styles.sectionHeading}>Quotation Details</Text>
          <View style={styles.gridRow}>
            <View style={styles.gridCol}>
              <FormInput
                label="Quote Number"
                required
                value={quoteNumber}
                onChangeText={(v) => {
                  setQuoteNumber(v);
                  setErrors((p) => ({ ...p, quoteNumber: '' }));
                }}
                placeholder="Enter quote number"
                error={errors.quoteNumber}
              />
            </View>
            <View style={styles.gridCol}>
              <FormDatePicker
                label="Quotation Date"
                required
                value={quotationDate}
                onChange={(v) => {
                  setQuotationDate(v);
                  setErrors((p) => ({ ...p, quotationDate: '' }));
                }}
                error={errors.quotationDate}
              />
            </View>
          </View>

          <View style={styles.gridRow}>
            <View style={styles.gridCol}>
              <FormDropdown
                label="Currency"
                value={currency}
                options={CURRENCY_OPTIONS}
                onChange={setCurrency}
              />
            </View>
            <View style={styles.gridCol}>
              <FormInput
                label="Total Amount"
                required
                keyboardType="decimal-pad"
                value={totalAmount}
                onChangeText={(v) => {
                  setTotalAmount(v);
                  setErrors((p) => ({ ...p, totalAmount: '' }));
                }}
                placeholder="₹ Enter amount"
                error={errors.totalAmount}
              />
            </View>
          </View>

          <View style={styles.gridRow}>
            <View style={styles.gridCol}>
              <FormInput
                label="Total Product Tax"
                keyboardType="decimal-pad"
                value={totalProductTax}
                onChangeText={(v) => {
                  setTotalProductTax(v);
                  setErrors((p) => ({ ...p, totalProductTax: '' }));
                }}
                placeholder="₹ Enter tax amount"
                error={errors.totalProductTax}
              />
            </View>
            <View style={styles.gridCol}>
              <FormDropdown
                label="Quotation Status"
                required
                value={quotationStatus}
                options={QUOTATION_STATUS_OPTIONS}
                onChange={(v) => {
                  setQuotationStatus(v);
                  setErrors((p) => ({ ...p, quotationStatus: '' }));
                }}
                error={errors.quotationStatus}
              />
            </View>
          </View>

          <View style={styles.gridRow}>
            <View style={styles.gridCol}>
              <FormDatePicker
                label="Valid Until Date"
                value={validUntilDate}
                onChange={setValidUntilDate}
              />
            </View>
            <View style={styles.gridCol} />
          </View>

          {/* C. Contact Information */}
          <Text style={styles.sectionHeading}>Contact Information</Text>
          <FormInput
            label="Contact Person"
            value={contactPerson}
            onChangeText={setContactPerson}
            placeholder="Contact person name"
          />
          <FormTextArea
            label="Address"
            value={address}
            onChangeText={setAddress}
            placeholder="Enter address..."
          />

          {/* D. Additional Information */}
          <Text style={styles.sectionHeading}>Additional Information</Text>
          <FormTextArea
            label="Remarks"
            value={remarks}
            onChangeText={setRemarks}
            placeholder="Add quotation remarks..."
          />

          <Text style={styles.sectionHeading}>Quotation Document</Text>
          <DocumentFilePicker
            label="Upload Quotation"
            required
            onPress={handlePickFile}
            error={errors.file}
          />
          {file ? (
            <SelectedFileCard file={file} onRemove={() => setFile(null)} />
          ) : null}
        </ScrollView>

        <FormFooter
          onCancel={() => router.back()}
          onSubmit={() => handleSubmit(false)}
          submitLabel="Save Quotation"
          secondarySubmitLabel="Save & Notify Customer"
          onSecondarySubmit={() => handleSubmit(true)}
          isSubmitting={isSubmitting}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.white },
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 24 },
  gridRow: {
    flexDirection: 'row',
    gap: 12,
  },
  gridCol: {
    flex: 1,
  },
  sectionHeading: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginTop: 8,
    marginBottom: 12,
  },
});
