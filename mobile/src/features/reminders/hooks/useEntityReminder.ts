import { useCallback, useEffect, useState } from 'react';
import { EntityReminder, RelatedEntityType } from '../types/reminder.types';
import { completeEntityReminder, fetchEntityReminder } from '../services/reminderService';

export function useEntityReminder(
  relatedEntityType: RelatedEntityType,
  relatedEntityId: string
) {
  const [reminder, setReminder] = useState<EntityReminder | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCompleting, setIsCompleting] = useState(false);

  const refresh = useCallback(async () => {
    if (!relatedEntityId) {
      setIsLoading(false);
      return;
    }
    try {
      setIsLoading(true);
      const item = await fetchEntityReminder(relatedEntityType, relatedEntityId);
      setReminder(item);
    } catch {
      // Fail silently on badge fetch so detail screen remains unaffected
    } finally {
      setIsLoading(false);
    }
  }, [relatedEntityType, relatedEntityId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const markComplete = useCallback(async () => {
    if (!reminder?.id || isCompleting) return;
    setIsCompleting(true);
    try {
      await completeEntityReminder(reminder);
      setReminder((prev) =>
        prev ? { ...prev, status: 'completed', isCompleted: true } : prev
      );
    } finally {
      setIsCompleting(false);
    }
  }, [reminder, isCompleting]);

  return { reminder, isLoading, isCompleting, refresh, markComplete };
}
