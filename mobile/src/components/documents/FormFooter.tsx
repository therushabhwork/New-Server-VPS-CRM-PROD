import React from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { colors } from '../../theme/colors';

interface FormFooterProps {
  onCancel: () => void;
  onSubmit: () => void;
  submitLabel: string;
  secondarySubmitLabel?: string;
  onSecondarySubmit?: () => void;
  isSubmitting?: boolean;
}

export function FormFooter({
  onCancel,
  onSubmit,
  submitLabel,
  secondarySubmitLabel,
  onSecondarySubmit,
  isSubmitting = false,
}: FormFooterProps) {
  return (
    <View style={styles.footer}>
      <TouchableOpacity
        style={styles.cancelBtn}
        onPress={onCancel}
        disabled={isSubmitting}
      >
        <Text style={styles.cancelText}>Cancel</Text>
      </TouchableOpacity>

      {secondarySubmitLabel && onSecondarySubmit ? (
        <TouchableOpacity
          style={[styles.secondaryBtn, isSubmitting && styles.disabled]}
          onPress={onSecondarySubmit}
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Text style={styles.secondaryText} numberOfLines={1}>{secondarySubmitLabel}</Text>
          )}
        </TouchableOpacity>
      ) : null}

      <TouchableOpacity
        style={[styles.submitBtn, isSubmitting && styles.disabled]}
        onPress={onSubmit}
        disabled={isSubmitting}
      >
        {isSubmitting ? (
          <ActivityIndicator size="small" color={colors.white} />
        ) : (
          <Text style={styles.submitText} numberOfLines={1}>{submitLabel}</Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    backgroundColor: colors.white,
  },
  cancelBtn: {
    paddingHorizontal: 14,
    height: 44,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelText: { fontSize: 14, fontWeight: '600', color: colors.textSecondary },
  secondaryBtn: {
    flex: 1.2,
    height: 44,
    borderRadius: 8,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  secondaryText: { fontSize: 13, fontWeight: '700', color: colors.white },
  submitBtn: {
    flex: 1,
    height: 44,
    borderRadius: 8,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  submitText: { fontSize: 14, fontWeight: '700', color: colors.white },
  disabled: { opacity: 0.6 },
});
