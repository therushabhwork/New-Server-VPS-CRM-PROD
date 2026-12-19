export type QuotationTabType = 'accounts' | 'deals';

export interface QuotationRevisionItem {
  revisionCode: string;
  quotationNumber: string;
  quotationDate: string;
  createdAt?: string;
  amount: number | string;
  currency: string;
  status: string;
  createdBy: string;
  updatedBy: string;
  ownerName?: string;
  remarks?: string;
  notes?: string;
  fileName?: string;
  hasAttachment: boolean;
}

export interface QuotationRevisionSummary {
  quotationId: string;
  companyName: string;
  baseQuotationNumber: string;
  currentRevision: string;
  totalRevisions: number;
  entityContext: 'Account' | 'Deal';
  revisions: QuotationRevisionItem[];
}
