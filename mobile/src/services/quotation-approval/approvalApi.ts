import apiClient from '../../api/client';
import { ApprovalPayload } from '../../types/quotation-approval/approval.types';

export async function approveQuotationApi(
  quotationId: string,
  payload: ApprovalPayload = {}
) {
  const res = await apiClient.post(`/quotations/${quotationId}/approve`, payload);
  return res.data;
}
