export interface SupportTicket {
  id?: string;
  _id?: string;
  srNumber?: string;
  ticketNo?: string;
  subject?: string;
  title?: string;
  status?: string;
  description?: string;
  customerName?: string;
}

export interface SupportReply {
  id?: string;
  _id?: string;
  userId?: string;
  user_id?: string;
  senderId?: string;
  userEmail?: string;
  email?: string;
  userName?: string;
  user_name?: string;
  senderName?: string;
  avatar?: string;
  profileImage?: string;
  message?: string;
  content?: string;
  createdAt?: string;
  created_at?: string;
}

export type TimelineItem =
  | { type: 'date'; id: string; label: string }
  | {
      type: 'message';
      id: string;
      senderName: string;
      avatar?: string;
      message: string;
      timestamp: string;
      isOwnMessage: boolean;
    };
