import { SupportReply, TimelineItem } from '../../types/support-request/supportRequest.types';

export function getStatusBadgeColors(status?: string): { color: string; bg: string; dot: string } {
  const s = (status || 'open').toLowerCase();
  if (s === 'closed' || s === 'resolved') {
    return { color: '#16834A', bg: '#ECFDF3', dot: '#16834A' };
  }
  if (s === 'in progress' || s === 'pending') {
    return { color: '#C8102E', bg: '#FCEBED', dot: '#C8102E' };
  }
  if (s === 'escalated') {
    return { color: '#A30D25', bg: '#FCEBED', dot: '#A30D25' };
  }
  return { color: '#16834A', bg: '#ECFDF3', dot: '#16834A' };
}

export function isOwnReply(
  reply: SupportReply,
  currentUser: { id?: string | number; _id?: string; email?: string } | null | undefined
): boolean {
  if (!currentUser) return false;
  const replyUid = String(reply.userId || reply.user_id || reply.senderId || '');
  const currentUid = String(currentUser.id || currentUser._id || '');
  if (replyUid && currentUid && replyUid === currentUid) return true;

  const replyEmail = (reply.userEmail || reply.email || '').toLowerCase();
  const currentEmail = (currentUser.email || '').toLowerCase();
  return Boolean(replyEmail && currentEmail && replyEmail === currentEmail);
}

export function buildTimeline(
  replies: SupportReply[],
  currentUser: { id?: string | number; _id?: string; email?: string; name?: string } | null | undefined
): TimelineItem[] {
  const sorted = [...replies].sort((a, b) => {
    const tA = new Date(a.createdAt || a.created_at || 0).getTime();
    const tB = new Date(b.createdAt || b.created_at || 0).getTime();
    return tA - tB;
  });

  const items: TimelineItem[] = [];
  let lastDateKey = '';

  for (let i = 0; i < sorted.length; i++) {
    const r = sorted[i];
    const rawDate = r.createdAt || r.created_at;
    const d = rawDate ? new Date(rawDate) : new Date();
    const dateKey = d.toDateString();

    if (dateKey !== lastDateKey) {
      lastDateKey = dateKey;
      items.push({
        type: 'date',
        id: `date-${dateKey}-${i}`,
        label: d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }),
      });
    }

    const own = isOwnReply(r, currentUser);
    const anyR = r as any;
    const senderName =
      anyR.createdUserName ||
      r.userName ||
      r.user_name ||
      r.senderName ||
      anyR.sender?.name ||
      anyR.user?.name ||
      anyR.createdByName ||
      anyR.addedByName ||
      anyR.authorName ||
      anyR.createdBy ||
      anyR.created_by ||
      r.userEmail ||
      r.email ||
      (own ? currentUser?.name || 'You' : 'Support');

    items.push({
      type: 'message',
      id: String(r._id || r.id || `msg-${i}-${rawDate || ''}`),
      senderName,
      avatar: r.avatar || r.profileImage,
      message: r.message || r.content || '',
      timestamp: d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      isOwnMessage: own,
    });
  }

  return items;
}
