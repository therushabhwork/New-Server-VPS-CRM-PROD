import { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import { approveQuotationApi } from '../../services/quotation-approval/approvalApi';

interface UseQuotationApprovalOptions {
  quotationId: string;
  revisionCode?: string;
  onApproved?: () => void | Promise<void>;
}

export function useQuotationApproval({
  quotationId,
  revisionCode,
  onApproved,
}: UseQuotationApprovalOptions) {
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [isApproving, setIsApproving] = useState(false);

  const openConfirm = useCallback(() => {
    if (!isApproving) setConfirmVisible(true);
  }, [isApproving]);

  const closeConfirm = useCallback(() => {
    if (!isApproving) setConfirmVisible(false);
  }, [isApproving]);

  const confirmApprove = useCallback(async () => {
    if (!quotationId || isApproving) return;
    setIsApproving(true);
    try {
      await approveQuotationApi(
        quotationId,
        revisionCode ? { revisionCode } : {}
      );
      setConfirmVisible(false);
      if (onApproved) {
        await onApproved();
      }
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Unable to approve quotation. Please try again.';
      Alert.alert('Approval Failed', msg);
    } finally {
      setIsApproving(false);
    }
  }, [quotationId, revisionCode, isApproving, onApproved]);

  return {
    confirmVisible,
    isApproving,
    openConfirm,
    closeConfirm,
    confirmApprove,
  };
}
