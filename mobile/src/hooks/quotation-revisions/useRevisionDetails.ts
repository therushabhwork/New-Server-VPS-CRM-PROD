import { useCallback, useEffect, useState } from 'react';
import apiClient from '../../api/client';
import { RevisionDetailsData } from '../../types/quotation-revisions/revision.types';
import { mapRevisionDetails } from '../../utils/quotation-revisions/revisionMapper';

export function useRevisionDetails(quotationId: string, revisionCode: string) {
  const [data, setData] = useState<RevisionDetailsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!quotationId || !revisionCode) {
      setIsLoading(false);
      return;
    }
    try {
      setIsLoading(true);
      setError(null);
      const res = await apiClient.get(`/quotations/${quotationId}`);
      const raw = res.data?.data || res.data;
      setData(mapRevisionDetails(raw, revisionCode));
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Failed to load revision details.');
    } finally {
      setIsLoading(false);
    }
  }, [quotationId, revisionCode]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { data, isLoading, error, refresh };
}
