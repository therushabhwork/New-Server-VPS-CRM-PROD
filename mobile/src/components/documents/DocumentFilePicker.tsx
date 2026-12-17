import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors } from '../../theme/colors';

interface DocumentFilePickerProps {
  label: string;
  required?: boolean;
  onPress: () => void;
  error?: string;
  helperText?: string;
}

export function DocumentFilePicker({
  label,
  required,
  onPress,
  error,
  helperText = 'PDF, Office docs, images, CSV, TXT, ZIP (max 25 MB)',
}: DocumentFilePickerProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>
        {label}
        {required ? <Text style={styles.req}> *</Text> : null}
      </Text>
      <TouchableOpacity
        style={[styles.dropzone, error ? styles.dropzoneError : null]}
        onPress={onPress}
        activeOpacity={0.7}
      >
        <View style={styles.iconCircle}>
          <Feather name="upload-cloud" size={20} color={colors.primary} />
        </View>
        <Text style={styles.primaryText}>Tap to choose a file</Text>
        <Text style={styles.helperText}>{helperText}</Text>
      </TouchableOpacity>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '600', color: colors.textPrimary, marginBottom: 6 },
  req: { color: colors.primary },
  dropzone: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    borderRadius: 10,
    paddingVertical: 18,
    paddingHorizontal: 14,
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  dropzoneError: { borderColor: colors.primary },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  primaryText: { fontSize: 14, fontWeight: '600', color: colors.primary },
  helperText: { fontSize: 12, color: colors.textSecondary, marginTop: 4, textAlign: 'center' },
  errorText: { fontSize: 12, color: colors.primary, marginTop: 4 },
});
