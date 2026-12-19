import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme/colors';

const STAGES = [
  { key: 'new', label: 'New' },
  { key: 'follow_up', label: 'Follow Up' },
  { key: 'technical_offer', label: 'Technical\nOffer' },
  { key: 'priority_1', label: 'Priority 1' },
  { key: 'commercial_offer', label: 'Commercial\nOffer' },
  { key: 'priority_2', label: 'Priority 2' },
  { key: 'quotation_sent', label: 'Quotation\nSent' },
  { key: 'quote_revision', label: 'Quote\nRevision' },
  { key: 'order_received', label: 'Order\nReceived' },
  { key: 'convert_to_po', label: 'Convert\nTo PO' },
  { key: 'converted', label: 'Converted' },
  { key: 'closed', label: 'Closed' },
  { key: 'order_lost', label: 'Order Lost' },
  { key: 'rejected', label: 'Rejected' },
];

interface PipelineProgressProps {
  currentStage?: string;
  title?: string;
  owner?: string;
  updatedAt?: string;
}

export function PipelineProgress({
  currentStage,
  title = 'PIPELINE',
  owner,
  updatedAt,
}: PipelineProgressProps) {
  const normalized = (currentStage || 'new').toLowerCase().replace(/[\s-]+/g, '_');
  const poIdx = STAGES.findIndex((s) => s.key === 'convert_to_po');
  const visibleStages =
    normalized === 'convert_to_po' && poIdx >= 0
      ? STAGES.slice(0, poIdx + 1)
      : STAGES;
  const activeIdx = Math.max(
    0,
    STAGES.findIndex((s) => normalized === s.key || normalized.includes(s.key))
  );
  const currentLabel = currentStage
    ? currentStage.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    : STAGES[activeIdx]?.label.replace('\n', ' ') || 'New';

  return (
    <View style={styles.card}>
      <Text style={styles.heading}>{title}</Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.trackRow}
      >
        {visibleStages.map((stage, idx) => {
          const isDone = idx < activeIdx;
          const isCurrent = idx === activeIdx;
          return (
            <React.Fragment key={stage.key}>
              <View style={styles.nodeCol}>
                <View
                  style={[
                    styles.dot,
                    isDone && styles.dotDone,
                    isCurrent && styles.dotCurrent,
                  ]}
                >
                  {(isCurrent || isDone) && (
                    <Text style={styles.check}>✓</Text>
                  )}
                </View>
                <Text
                  style={[
                    styles.stageLabel,
                    (isCurrent || isDone) && styles.stageLabelActive,
                  ]}
                >
                  {stage.label}
                </Text>
              </View>
              {idx < STAGES.length - 1 && (
                <View style={[styles.line, idx < activeIdx && styles.lineActive]} />
              )}
            </React.Fragment>
          );
        })}
      </ScrollView>

      <View style={styles.currentBar}>
        <View style={styles.currentPill}>
          <Text style={styles.currentPillText}>CURRENT</Text>
        </View>
        <Text style={styles.currentValue}>{currentLabel}</Text>
        {owner ? <Text style={styles.currentMeta}>· {owner}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 12,
  },
  heading: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
    letterSpacing: 0.3,
    marginBottom: 12,
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  nodeCol: {
    alignItems: 'center',
    width: 62,
  },
  dot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  dotDone: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  dotCurrent: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  check: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  line: {
    width: 24,
    height: 2,
    backgroundColor: colors.border,
    marginTop: 10,
  },
  lineActive: {
    backgroundColor: colors.primary,
  },
  stageLabel: {
    fontSize: 10,
    color: colors.textMuted,
    textAlign: 'center',
  },
  stageLabelActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  currentBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryVeryLight,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
  },
  currentPill: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  currentPillText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  currentValue: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  currentMeta: {
    fontSize: 11,
    color: colors.textSecondary,
  },
});
