import React from 'react';
import { ActivityIndicator, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { SR_COLORS } from '../../styles/support-request/supportRequest.styles';

interface MessageComposerProps {
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  isSending: boolean;
}

export const MessageComposer = React.memo(function MessageComposer({
  value,
  onChangeText,
  onSend,
  isSending,
}: MessageComposerProps) {
  const canSend = Boolean(value.trim()) && !isSending;

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.input}
        placeholder="Type your reply..."
        placeholderTextColor={SR_COLORS.textSecondary}
        value={value}
        onChangeText={onChangeText}
        multiline
        editable={!isSending}
      />
      <TouchableOpacity
        style={[styles.sendBtn, !canSend && styles.sendBtnDisabled]}
        onPress={onSend}
        disabled={!canSend}
        activeOpacity={0.75}
      >
        {isSending ? (
          <ActivityIndicator size="small" color="#FFFFFF" />
        ) : (
          <Feather name="send" size={16} color="#FFFFFF" />
        )}
      </TouchableOpacity>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: SR_COLORS.cardBg,
    borderTopWidth: 1,
    borderTopColor: SR_COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 0,
    gap: 8,
  },
  input: {
    flex: 1,
    minHeight: 38,
    maxHeight: 96,
    backgroundColor: SR_COLORS.screenBg,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: SR_COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontSize: 13.5,
    color: SR_COLORS.textPrimary,
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: SR_COLORS.primaryRed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    opacity: 0.45,
  },
});
