import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SR_COLORS } from '../../styles/support-request/supportRequest.styles';
import { MessageAvatar } from './MessageAvatar';

interface MessageBubbleProps {
  senderName: string;
  avatar?: string;
  message: string;
  timestamp: string;
  isOwnMessage: boolean;
}

export const MessageBubble = React.memo(function MessageBubble({
  senderName,
  avatar,
  message,
  timestamp,
  isOwnMessage,
}: MessageBubbleProps) {
  return (
    <View style={[styles.row, isOwnMessage ? styles.rowRight : styles.rowLeft]}>
      <View style={[styles.bubble, isOwnMessage ? styles.ownBubble : styles.otherBubble]}>
        <View style={styles.header}>
          <MessageAvatar name={senderName} avatar={avatar} isOwn={isOwnMessage} />
          <Text style={styles.senderName} numberOfLines={1}>
            {senderName}
          </Text>
        </View>
        <Text style={styles.message}>{message}</Text>
        <Text style={[styles.time, isOwnMessage && styles.timeRight]}>{timestamp}</Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  row: {
    marginBottom: 10,
    flexDirection: 'row',
  },
  rowLeft: {
    justifyContent: 'flex-start',
  },
  rowRight: {
    justifyContent: 'flex-end',
  },
  bubble: {
    minWidth: '72%',
    maxWidth: '90%',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: SR_COLORS.border,
  },
  otherBubble: {
    backgroundColor: SR_COLORS.adminMsgBg,
    borderLeftWidth: 3,
    borderLeftColor: SR_COLORS.primaryRed,
  },
  ownBubble: {
    backgroundColor: SR_COLORS.userMsgBg,
    borderColor: '#F5C2C9',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  senderName: {
    fontSize: 12,
    fontWeight: '700',
    color: SR_COLORS.textPrimary,
    flexShrink: 1,
  },
  message: {
    fontSize: 13.5,
    color: SR_COLORS.textPrimary,
    lineHeight: 19,
  },
  time: {
    fontSize: 10.5,
    color: SR_COLORS.textSecondary,
    marginTop: 5,
  },
  timeRight: {
    textAlign: 'right',
  },
});
