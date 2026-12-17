import { EntityReminder, ReminderVisualState } from '../types/reminder.types';

export function formatReminderDate(dateStr?: string): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

export function formatReminderTime12h(timeStr?: string): string {
  if (!timeStr) return '';
  const clean = String(timeStr).trim();
  if (/am|pm/i.test(clean)) return clean.toUpperCase();
  const [hStr, mStr = '00'] = clean.split(':');
  const h = Number(hStr);
  if (Number.isNaN(h)) return clean;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, '0')}:${mStr.slice(0, 2)} ${suffix}`;
}

export function getReminderVisualState(reminder: EntityReminder | null): ReminderVisualState {
  if (!reminder) return 'empty';
  if (reminder.isCompleted || reminder.status.toLowerCase() === 'completed') {
    return 'completed';
  }
  if (!reminder.reminderDate) return 'upcoming';

  const target = new Date(reminder.reminderDate);
  if (Number.isNaN(target.getTime())) return 'upcoming';

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const targetStart = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime();

  if (targetStart < todayStart) return 'overdue';
  if (targetStart === todayStart) return 'today';
  return 'upcoming';
}
