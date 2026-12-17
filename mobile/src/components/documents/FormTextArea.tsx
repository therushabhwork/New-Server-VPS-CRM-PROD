import React from 'react';
import { View, Text, TextInput, StyleSheet, TextInputProps } from 'react-native';
import { colors } from '../../theme/colors';

interface FormTextAreaProps extends TextInputProps {
  label: string;
  required?: boolean;
  error?: string;
}

export function FormTextArea({ label, required, error, style, ...rest }: FormTextAreaProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>
        {label}
        {required ? <Text style={styles.req}> *</Text> : null}
      </Text>
      <TextInput
        multiline
        textAlignVertical="top"
        style={[styles.textarea, error ? styles.inputError : null, style]}
        placeholderTextColor={colors.textLight}
        {...rest}
      />
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '600', color: colors.textPrimary, marginBottom: 6 },
  req: { color: colors.primary },
  textarea: {
    minHeight: 88,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.textPrimary,
    backgroundColor: colors.white,
  },
  inputError: { borderColor: colors.primary },
  errorText: { fontSize: 12, color: colors.primary, marginTop: 4 },
});
