import {
  RevisionDetailsData,
  RevisionLineItem,
} from '../../types/quotation-revisions/revision.types';

function resolveUser(u: any): string {
  if (!u) return '—';
  if (typeof u === 'string') return u;
  return u.name || u.fullName || u.username || u.email || '—';
}

function fmtDate(val: any): string {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString('en-GB');
}

function mapLineItems(rawItems: any): RevisionLineItem[] {
  if (!Array.isArray(rawItems)) return [];
  return rawItems.map((it, idx) => ({
    serialNo: String(idx + 1).padStart(2, '0'),
    description: String(it.description || it.productName || it.itemName || it.name || '—'),
    quantity: it.quantity ?? it.qty ?? 0,
    unit: String(it.unit || it.uom || 'Nos'),
    rate: it.rate ?? it.unitPrice ?? it.price ?? 0,
    amount: it.amount ?? it.total ?? 0,
  }));
}

export function mapRevisionDetails(rawQuotation: any, revisionCode: string): RevisionDetailsData | null {
  if (!rawQuotation) return null;

  const revisions: any[] = Array.isArray(rawQuotation.revisions) ? rawQuotation.revisions : [];
  const rev =
    revisions.find((r) => String(r.revisionCode || '') === revisionCode) ||
    (revisions.length === 0 && (rawQuotation.revisionCode || 'R0') === revisionCode
      ? rawQuotation
      : null);

  if (!rev) return null;

  const modRaw = String(
    rev.module || rev.entityType || rawQuotation.module || rawQuotation.entityType || ''
  ).toLowerCase();
  const moduleLabel = modRaw === 'deal' ? 'DEAL' : 'ACCOUNT';

  return {
    revisionCode: String(rev.revisionCode || revisionCode),
    quotationNumber: String(
      rev.quotationNumber || rev.quoteNumber || rawQuotation.quotationNumber || rawQuotation.quotationNo || '—'
    ),
    quotationDate: fmtDate(rev.quotationDate || rev.date || rev.createdAt),
    validUntilDate: fmtDate(rev.validUntilDate || rev.validUntil),
    module: moduleLabel,
    customerName: String(rev.customerName || rev.companyName || rawQuotation.customerName || rawQuotation.companyName || '—'),
    contactPerson: String(rev.contactPerson || rev.contactName || '—'),
    email: String(rev.email || rev.contactEmail || '—'),
    gstin: String(rev.gstin || '—'),
    address: String(rev.address || '—'),
    accountOwner: resolveUser(rev.ownerName || rev.accountOwner || rev.owner),
    projectName: String(rev.projectName || '—'),
    customerRefNo: String(rev.customerReferenceNumber || rev.customerRefNo || '—'),
    customerRefDate: fmtDate(rev.customerReferenceDate || rev.customerRefDate),
    currency: String(rev.currency || rawQuotation.currency || 'INR'),
    items: mapLineItems(rev.items || rev.lineItems || rev.products),
    subtotal: rev.subtotal ?? rev.subTotal ?? rev.totalAmount ?? rev.amount ?? 0,
    totalProductTax: rev.totalProductTax ?? rev.taxAmount ?? 0,
    grandTotal: rev.grandTotal ?? rev.totalAmount ?? rev.amount ?? 0,
    status: String(rev.status || rawQuotation.status || 'Open'),
    deliveryTerms: String(rev.deliveryTerms || rev.delivery || '—'),
    paymentTerms: String(rev.paymentTerms || rev.payment || '—'),
    warranty: String(rev.warranty || '—'),
    remarks: String(rev.remarks || ''),
    notes: String(rev.notes || ''),
    createdBy: resolveUser(rev.createdBy || rev.createdByName),
    updatedBy: resolveUser(rev.updatedBy || rev.updatedByName || rev.createdBy || rev.createdByName),
  };
}
