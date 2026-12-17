import apiClient from '../../../api/client';
import { EntityReminder, RelatedEntityType } from '../types/reminder.types';

function normalizeReminder(raw: any, entityType: RelatedEntityType, entityId: string): EntityReminder {
  const status = String(raw.status || 'pending');
  const reminderDate = String(raw.reminderDate || raw.dueDate || raw.remindAt || '');
  return {
    id: String(raw.id || raw._id || ''),
    title: String(raw.title || raw.reminderNote || raw.note || 'Follow-up'),
    remindAt: String(raw.remindAt || reminderDate || new Date().toISOString()),
    reminderDate,
    reminderTime: String(raw.reminderTime || ''),
    reminderMode: raw.reminderMode ? String(raw.reminderMode) : undefined,
    reminderNote: raw.reminderNote || raw.note ? String(raw.reminderNote || raw.note) : undefined,
    ownerName: String(
      raw.ownerName || raw.assignedToName || raw.createdByName || raw.userName || 'Owner'
    ),
    status,
    isCompleted: Boolean(raw.isCompleted) || status.toLowerCase() === 'completed',
    relatedEntityType: entityType,
    relatedEntityId: entityId,
  };
}

export async function fetchEntityReminder(
  entityType: RelatedEntityType,
  entityId: string
): Promise<EntityReminder | null> {
  const res = await apiClient.get('/reminders', {
    params: { relatedEntityType: entityType, relatedEntityId: entityId },
  });
  const list: any[] = res.data?.data || (Array.isArray(res.data) ? res.data : []);
  const matching = list.filter(
    (r) =>
      String(r.relatedEntityId || '') === String(entityId) &&
      (!r.relatedEntityType ||
        String(r.relatedEntityType).toLowerCase() === entityType ||
        (entityType === 'account' && String(r.relatedEntityType).toLowerCase() === 'lead'))
  );

  if (matching.length === 0) return null;

  // Prefer active (non-completed) reminder first, then most recent/upcoming
  const active = matching.find(
    (r) => !r.isCompleted && String(r.status || '').toLowerCase() !== 'completed'
  );
  return normalizeReminder(active || matching[0], entityType, entityId);
}

export async function completeEntityReminder(reminder: EntityReminder): Promise<void> {
  await apiClient.put(`/reminders/${reminder.id}`, {
    title: reminder.title,
    remindAt: reminder.remindAt,
    status: 'completed',
    isCompleted: true,
  });
}
