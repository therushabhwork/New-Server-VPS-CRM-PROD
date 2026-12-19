import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import apiClient from '../../src/api/client';
import { useAuth } from '../../src/context/AuthContext';
import { RootBottomNav } from '../../src/components/navigation/RootBottomNav';
import { AppHeader } from '../../src/components/ui/AppHeader';
import { TicketSummaryCard } from '../../src/components/support-request/TicketSummaryCard';
import { ConversationHeader } from '../../src/components/support-request/ConversationHeader';
import { DateSeparator } from '../../src/components/support-request/DateSeparator';
import { MessageBubble } from '../../src/components/support-request/MessageBubble';
import { MessageComposer } from '../../src/components/support-request/MessageComposer';
import { SR_COLORS, srStyles } from '../../src/styles/support-request/supportRequest.styles';
import { SupportReply, SupportTicket, TimelineItem } from '../../src/types/support-request/supportRequest.types';
import { buildTimeline } from '../../src/utils/support-request/supportRequest.utils';

export default function SupportDetailScreen() {
  return (
    <RootBottomNav>
      <SupportDetailContent />
    </RootBottomNav>
  );
}

function SupportDetailContent() {
  const { id } = useLocalSearchParams();
  const { user } = useAuth();
  const [ticket, setTicket] = useState<SupportTicket | null>(null);
  const [replies, setReplies] = useState<SupportReply[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [replyText, setReplyText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', () => setIsKeyboardVisible(true));
    const hideSub = Keyboard.addListener('keyboardDidHide', () => setIsKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const fetchData = useCallback(async () => {
    if (!id) {
      setIsLoading(false);
      return;
    }
    const targetId = Array.isArray(id) ? id[0] : String(id);
    try {
      let foundTicket: SupportTicket | null = null;
      try {
        const ticketRes = await apiClient.get(`/support-requests/${targetId}`);
        if (ticketRes.data?.success && ticketRes.data?.data) {
          foundTicket = ticketRes.data.data;
        }
      } catch {
        // Fallback to list endpoint if direct lookup fails (e.g., srNumber/legacyId)
      }

      if (!foundTicket) {
        const listRes = await apiClient.get('/support-requests');
        const list = listRes.data?.data || [];
        foundTicket =
          list.find((item: any) => {
            const data = item?.data && typeof item.data === 'object' ? item.data : {};
            return (
              String(item?._id || '') === targetId ||
              String(item?.id || '') === targetId ||
              String(item?.srNumber || data?.srNumber || '') === targetId ||
              String(item?.legacyId || data?.id || '') === targetId
            );
          }) || null;
      }

      if (foundTicket) {
        setTicket(foundTicket);
        const resolvedId = foundTicket._id || foundTicket.id || targetId;
        try {
          const repliesRes = await apiClient.get(`/support-requests/${resolvedId}/replies`);
          if (repliesRes.data?.success) {
            setReplies(repliesRes.data.data || []);
          }
        } catch {
          // Replies may be empty or unavailable
        }
      }
    } catch (error) {
      console.error('Error fetching ticket details:', error);
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleReply = useCallback(async () => {
    const trimmed = replyText.trim();
    if (!trimmed || isSubmitting) return;

    const resolvedId = ticket?._id || ticket?.id || (Array.isArray(id) ? id[0] : String(id));
    setIsSubmitting(true);
    try {
      const res = await apiClient.post(`/support-requests/${resolvedId}/reply`, {
        message: trimmed,
      });
      if (res.data?.success) {
        setReplyText('');
        await fetchData();
      } else {
        Alert.alert('Error', res.data?.message || 'Failed to send reply.');
      }
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.message || 'Failed to send reply.');
    } finally {
      setIsSubmitting(false);
    }
  }, [replyText, isSubmitting, ticket, id, fetchData]);

  const timeline = useMemo(() => buildTimeline(replies, user), [replies, user]);

  const renderItem = useCallback(({ item }: { item: TimelineItem }) => {
    if (item.type === 'date') {
      return <DateSeparator label={item.label} />;
    }
    return (
      <MessageBubble
        senderName={item.senderName}
        avatar={item.avatar}
        message={item.message}
        timestamp={item.timestamp}
        isOwnMessage={item.isOwnMessage}
      />
    );
  }, []);

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={SR_COLORS.primaryRed} />
      </View>
    );
  }

  if (!ticket) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>Ticket not found.</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={srStyles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
    >
      <AppHeader title="Support Request" showBack />
      <View style={[styles.body, { paddingBottom: isKeyboardVisible ? 8 : 120 }]}>
        <TicketSummaryCard ticket={ticket} />
        <View style={styles.messagesCard}>
          <ConversationHeader count={replies.length} />
          <FlatList
            data={timeline}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            showsVerticalScrollIndicator={true}
            contentContainerStyle={styles.messagesList}
            ListEmptyComponent={<Text style={styles.emptyText}>No messages yet.</Text>}
          />
          <MessageComposer
            value={replyText}
            onChangeText={setReplyText}
            onSend={handleReply}
            isSending={isSubmitting}
          />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
    paddingHorizontal: 0,
    paddingTop: 0,
    paddingBottom: 120,
  },
  messagesCard: {
    flex: 1,
    backgroundColor: SR_COLORS.cardBg,
    borderRadius: 0,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: SR_COLORS.border,
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 0,
  },
  messagesList: {
    paddingTop: 4,
    paddingBottom: 12,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: SR_COLORS.screenBg,
  },
  errorText: {
    fontSize: 15,
    color: SR_COLORS.primaryRed,
  },
  emptyText: {
    textAlign: 'center',
    color: SR_COLORS.textSecondary,
    fontStyle: 'italic',
    marginTop: 16,
  },
});
