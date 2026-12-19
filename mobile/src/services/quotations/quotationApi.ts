import apiClient from '../../api/client';
import { QuotationRevisionSummary } from '../../types/quotations/quotation.types';
import { mapQuotationToRevisionSummary } from '../../utils/quotations/quotationMapper';

export async function fetchQuotationRevisionSummary(
  quotationId: string
): Promise<QuotationRevisionSummary> {
  const res = await apiClient.get(`/quotations/${quotationId}`);
  const raw = res.data?.data || res.data;
  return mapQuotationToRevisionSummary(raw);
}

export function getRevisionAttachmentViewUrl(
  quotationId: string,
  revisionCode: string
): string {
  const base = String(apiClient.defaults.baseURL || '').replace(/\/$/, '');
  return `${base}/quotations/${quotationId}/revisions/${encodeURIComponent(
    revisionCode
  )}/attachment/view`;
}
