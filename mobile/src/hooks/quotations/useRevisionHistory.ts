import { useCallback, useEffect, useState } from 'react';
import { QuotationRevisionSummary } from '../../types/quotations/quotation.types';
import { fetchQuotationRevisionSummary } from '../../services/quotations/quotationApi';

export function useRevisionHistory(quotationId: string) {
  const [summary, setSummary] = useState<QuotationRevisionSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!quotationId) {
      setIsLoading(false);
      return;
    }
    try {
      setIsLoading(true);
      setError(null);
      const data = await fetchQuotationRevisionSummary(quotationId);
      setSummary(data);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Failed to load revision history.');
    } finally {
      setIsLoading(false);
    }
  }, [quotationId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { summary, isLoading, error, refresh };
}
