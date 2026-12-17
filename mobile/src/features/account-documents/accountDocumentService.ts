import apiClient from '../../api/client';
import { PickedDocument } from '../../utils/documents/filePicker';
import { validateDocumentFile } from '../../utils/documents/fileValidation';
import { uploadEntityAttachment } from '../../utils/documents/uploadHelper';
import { DropdownOption } from '../../components/documents/FormDropdown';

export const ACCOUNT_DOCUMENT_TYPES: DropdownOption[] = [
  { label: 'Company Profile', value: 'Company Profile' },
  { label: 'GST / Tax Certificate', value: 'GST / Tax Certificate' },
  { label: 'KYC / Registration', value: 'KYC / Registration' },
  { label: 'Technical Specification', value: 'Technical Specification' },
  { label: 'Purchase Order / Contract', value: 'Purchase Order / Contract' },
  { label: 'Other Document', value: 'Other Document' },
];

export interface AccountDocumentFormState {
  documentType: string;
  note: string;
  file: PickedDocument | null;
}

export function validateAccountDocumentForm(
  form: AccountDocumentFormState
): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.documentType.trim()) {
    errors.documentType = 'Document Type is required.';
  }
  const fileError = validateDocumentFile(form.file);
  if (fileError) {
    errors.file = fileError;
  }
  return errors;
}

export async function fetchAccountSummary(accountId: string) {
  const res = await apiClient.get(`/leads/${accountId}`);
  return res.data?.data || res.data || null;
}

export async function submitAccountDocument(
  accountId: string,
  form: AccountDocumentFormState
) {
  if (!form.file) {
    throw new Error('File is required.');
  }
  return uploadEntityAttachment({
    file: form.file,
    entityType: 'lead',
    entityId: accountId,
  });
}
