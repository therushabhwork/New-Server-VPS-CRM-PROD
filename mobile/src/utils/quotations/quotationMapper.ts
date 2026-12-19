import {
  QuotationRevisionItem,
  QuotationRevisionSummary,
  QuotationTabType,
} from '../../types/quotations/quotation.types';

function resolveUserName(userField: any, fallback = '—'): string {
  if (!userField) return fallback;
  if (typeof userField === 'string') return userField;
  return (
    userField.name ||
    userField.fullName ||
    userField.username ||
    userField.email ||
    fallback
  );
}

export function isAccountQuotation(item: any): boolean {
  const mod = String(item?.module || item?.entityType || '').toLowerCase();
  if (mod === 'deal') return false;
  if (mod === 'account' || mod === 'lead') return true;
  if (item?.dealId && !item?.accountId && !item?.leadId) return false;
  return Boolean(item?.accountId || item?.leadId || !item?.dealId);
}

export function isDealQuotation(item: any): boolean {
  const mod = String(item?.module || item?.entityType || '').toLowerCase();
  if (mod === 'deal') return true;
  if (mod === 'account' || mod === 'lead') return false;
  return Boolean(item?.dealId);
}

export function filterQuotationsByTab(items: any[], tab: QuotationTabType): any[] {
  return tab === 'accounts'
    ? items.filter(isAccountQuotation)
    : items.filter(isDealQuotation);
}

export function mapQuotationToRevisionSummary(raw: any): QuotationRevisionSummary {
  const quotationId = String(raw?.id || raw?._id || '');
  const baseNo = String(
    raw?.baseQuotationNumber || raw?.quotationNumber || raw?.quotationNo || quotationId
  ).replace(/-R\d+$/i, '');

  const rawRevisions: any[] = Array.isArray(raw?.revisions) ? raw.revisions : [];

  const revisions: QuotationRevisionItem[] =
    rawRevisions.length > 0
      ? rawRevisions.map((rev, idx) => ({
          revisionCode: String(rev.revisionCode || `R${idx}`),
          quotationNumber: String(
            rev.quotationNumber || rev.quoteNumber || `${baseNo}-${rev.revisionCode || `R${idx}`}`
          ),
          quotationDate: String(rev.quotationDate || rev.date || rev.createdAt || ''),
          createdAt: rev.createdAt ? String(rev.createdAt) : undefined,
          amount: rev.totalAmount ?? rev.amount ?? 0,
          currency: String(rev.currency || raw?.currency || 'INR'),
          status: String(rev.status || raw?.status || 'Open'),
          createdBy: resolveUserName(rev.createdBy || rev.createdByName, '—'),
          updatedBy: resolveUserName(
            rev.updatedBy || rev.updatedByName || rev.createdBy || rev.createdByName,
            '—'
          ),
          ownerName: rev.ownerName ? resolveUserName(rev.ownerName, '') : undefined,
          remarks: rev.remarks ? String(rev.remarks) : undefined,
          notes: rev.notes ? String(rev.notes) : undefined,
          fileName: rev.fileName ? String(rev.fileName) : undefined,
          hasAttachment: Boolean(rev.attachmentId || rev.fileName || rev.storagePath),
        }))
      : [
          {
            revisionCode: String(raw?.revisionCode || 'R0'),
            quotationNumber: String(raw?.quotationNumber || raw?.quotationNo || baseNo),
            quotationDate: String(raw?.quotationDate || raw?.createdAt || ''),
            createdAt: raw?.createdAt ? String(raw.createdAt) : undefined,
            amount: raw?.totalAmount ?? raw?.amount ?? 0,
            currency: String(raw?.currency || 'INR'),
            status: String(raw?.status || 'Open'),
            createdBy: resolveUserName(raw?.createdBy || raw?.createdByName || raw?.ownerName, '—'),
            updatedBy: resolveUserName(
              raw?.updatedBy || raw?.updatedByName || raw?.createdBy || raw?.ownerName,
              '—'
            ),
            ownerName: raw?.ownerName ? resolveUserName(raw.ownerName, '') : undefined,
            remarks: raw?.remarks ? String(raw.remarks) : undefined,
            notes: raw?.notes ? String(raw.notes) : undefined,
            fileName: raw?.fileName ? String(raw.fileName) : undefined,
            hasAttachment: Boolean(raw?.attachmentId || raw?.fileName),
          },
        ];

  return {
    quotationId,
    companyName: String(raw?.companyName || raw?.customerName || 'Quotation'),
    baseQuotationNumber: baseNo,
    currentRevision:
      revisions[revisions.length - 1]?.revisionCode || String(raw?.revisionCode || 'R0'),
    totalRevisions: revisions.length,
    entityContext: isDealQuotation(raw) ? 'Deal' : 'Account',
    revisions,
  };
}
