export type RelatedEntityType = 'account' | 'deal';

export type ReminderVisualState =
  | 'upcoming'
  | 'today'
  | 'overdue'
  | 'completed'
  | 'empty';

export interface EntityReminder {
  id: string;
  title: string;
  remindAt: string;
  reminderDate: string;
  reminderTime: string;
  reminderMode?: string;
  reminderNote?: string;
  ownerName: string;
  status: string;
  isCompleted: boolean;
  relatedEntityType: RelatedEntityType;
  relatedEntityId: string;
}
