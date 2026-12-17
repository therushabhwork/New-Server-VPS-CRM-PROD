import React, { useEffect, useState } from 'react';
import {
  View,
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
import { FormDropdown } from '../../../../src/components/documents/FormDropdown';
import { FormTextArea } from '../../../../src/components/documents/FormTextArea';
import { DocumentFilePicker } from '../../../../src/components/documents/DocumentFilePicker';
import { SelectedFileCard } from '../../../../src/components/documents/SelectedFileCard';
import { FormFooter } from '../../../../src/components/documents/FormFooter';
import { pickDocumentFile, PickedDocument } from '../../../../src/utils/documents/filePicker';
import {
  ACCOUNT_DOCUMENT_TYPES,
  fetchAccountSummary,
  submitAccountDocument,
  validateAccountDocumentForm,
} from '../../../../src/features/account-documents/accountDocumentService';

export default function AddAccountDocumentScreen() {
  const { accountId } = useLocalSearchParams<{ accountId: string }>();
  const resolvedId = String(accountId || '');

  const [accountName, setAccountName] = useState('Loading...');
  const [accountNo, setAccountNo] = useState(resolvedId);
  const [documentType, setDocumentType] = useState('');
  const [note, setNote] = useState('');
  const [file, setFile] = useState<PickedDocument | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!resolvedId) return;
    let active = true;
    fetchAccountSummary(resolvedId)
      .then((acc) => {
        if (!active || !acc) return;
        setAccountName(acc.accountName || acc.companyName || acc.name || 'Account');
        setAccountNo(String(acc.accountNo || acc.accountNumber || acc.id || resolvedId));
      })
      .catch(() => {
        if (active) setAccountName('Account');
      });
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

  const handleSubmit = async () => {
    if (isSubmitting) return;
    const validationErrors = validateAccountDocumentForm({ documentType, note, file });
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      await submitAccountDocument(resolvedId, { documentType, note, file });
      Alert.alert('Success', 'Document uploaded successfully.', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Failed to upload document. Please try again.';
      Alert.alert('Upload Failed', msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <DocumentHeader
        title="Add Account Document"
        subtitle={`Account #${accountNo}`}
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
          <EntityInfoCard
            title="Account Information"
            rows={[
              { label: 'Account Name', value: accountName },
              { label: 'Account ID', value: accountNo },
            ]}
          />

          <FormDropdown
            label="Document Type"
            required
            value={documentType}
            options={ACCOUNT_DOCUMENT_TYPES}
            onChange={(val) => {
              setDocumentType(val);
              setErrors((prev) => ({ ...prev, documentType: '' }));
            }}
            placeholder="Select document type..."
            error={errors.documentType}
          />

          {file ? (
            <SelectedFileCard file={file} onRemove={() => setFile(null)} />
          ) : (
            <DocumentFilePicker
              label="Document File"
              required
              onPress={handlePickFile}
              error={errors.file}
            />
          )}

          <FormTextArea
            label="Document Note (Optional)"
            value={note}
            onChangeText={setNote}
            placeholder="Add any notes about this document..."
          />
        </ScrollView>

        <FormFooter
          onCancel={() => router.back()}
          onSubmit={handleSubmit}
          submitLabel="Save Document"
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
});
