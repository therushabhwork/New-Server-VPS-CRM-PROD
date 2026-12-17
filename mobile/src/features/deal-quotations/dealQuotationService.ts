import apiClient from '../../api/client';
import { PickedDocument } from '../../utils/documents/filePicker';
import { validateDocumentFile } from '../../utils/documents/fileValidation';
import { uploadEntityAttachment } from '../../utils/documents/uploadHelper';
import { DropdownOption } from '../../components/documents/FormDropdown';

export const CURRENCY_OPTIONS: DropdownOption[] = [
  { label: 'INR (₹)', value: 'INR' },
  { label: 'USD ($)', value: 'USD' },
  { label: 'EUR (€)', value: 'EUR' },
  { label: 'GBP (£)', value: 'GBP' },
];

export const QUOTATION_STATUS_OPTIONS: DropdownOption[] = [
  { label: 'Open', value: 'Open' },
  { label: 'Draft', value: 'Draft' },
  { label: 'Sent', value: 'Sent' },
  { label: 'Revised', value: 'Revised' },
  { label: 'Approved', value: 'Approved' },
  { label: 'Rejected', value: 'Rejected' },
];

export interface DealQuotationFormState {
  quoteNumber: string;
  quotationDate: string;
  currency: string;
  totalAmount: string;
  totalProductTax: string;
  quotationStatus: string;
  validUntilDate: string;
  contactPerson: string;
  address: string;
  remarks: string;
  file: PickedDocument | null;
}

export function validateDealQuotationForm(
  form: DealQuotationFormState
): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.quoteNumber.trim()) errors.quoteNumber = 'Quote Number is required.';
  if (!form.quotationDate.trim()) errors.quotationDate = 'Quotation Date is required.';
  if (!form.totalAmount.trim() || Number.isNaN(Number(form.totalAmount)) || Number(form.totalAmount) <= 0) {
    errors.totalAmount = 'Enter a valid Total Amount.';
  }
  if (form.totalProductTax.trim() && Number.isNaN(Number(form.totalProductTax))) {
    errors.totalProductTax = 'Enter a valid numeric tax amount.';
  }
  if (!form.quotationStatus.trim()) errors.quotationStatus = 'Quotation Status is required.';

  const fileError = validateDocumentFile(form.file);
  if (fileError) errors.file = fileError;

  return errors;
}

export async function fetchDealSummary(dealId: string) {
  const res = await apiClient.get(`/deals/${dealId}`);
  return res.data?.data || res.data || null;
}

export async function submitDealQuotation(
  dealId: string,
  dealInfo: any,
  form: DealQuotationFormState,
  notifyCustomer: boolean
) {
  if (!form.file) {
    throw new Error('Quotation file is required.');
  }

  // 1. Upload the quotation file to attachments (linked to deal)
  const attachmentRes = await uploadEntityAttachment({
    file: form.file,
    entityType: 'deal',
    entityId: dealId,
  });

  // 2. Create quotation record linked to the deal
  const payload = {
    dealId: Number(dealId) || dealId,
    module: 'deal',
    quoteNumber: form.quoteNumber.trim(),
    quotationDate: form.quotationDate,
    currency: form.currency || 'INR',
    totalAmount: Number(form.totalAmount),
    totalProductTax: form.totalProductTax ? Number(form.totalProductTax) : 0,
    status: form.quotationStatus,
    validUntilDate: form.validUntilDate || undefined,
    contactPerson: form.contactPerson.trim(),
    address: form.address.trim(),
    remarks: form.remarks.trim(),
    customerName: dealInfo?.contactName || dealInfo?.customerName || '',
    companyName: dealInfo?.companyName || '',
    attachmentId: attachmentRes?.data?.id || attachmentRes?.data?._id,
    fileName: form.file.name,
    notifyCustomer,
  };

  const quotationRes = await apiClient.post('/quotations', payload);
  return quotationRes.data;
}
