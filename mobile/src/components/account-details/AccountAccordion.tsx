import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { FontAwesome5 } from '@expo/vector-icons';

export interface AccordionField {
  label: string;
  value: string;
}

export interface AccordionSection {
  key: string;
  title: string;
  fields: AccordionField[];
}

interface AccountAccordionProps {
  sections: AccordionSection[];
}

export function AccountAccordion({ sections }: AccountAccordionProps) {
  const [expandedKey, setExpandedKey] = useState<string | null>(sections[0]?.key || null);

  const toggle = (key: string) => {
    setExpandedKey((prev) => (prev === key ? null : key));
  };

  return (
    <View style={styles.card}>
      <Text style={styles.heading}>ACCOUNT OVERVIEW</Text>
      {sections.map((sec, idx) => {
        const isOpen = expandedKey === sec.key;
        return (
          <View
            key={sec.key}
            style={[styles.sectionWrap, idx === sections.length - 1 && styles.lastSection]}
          >
            <TouchableOpacity
              style={styles.headerRow}
              onPress={() => toggle(sec.key)}
              activeOpacity={0.7}
            >
              <Text style={styles.sectionTitle}>{sec.title}</Text>
              <FontAwesome5
                name={isOpen ? 'chevron-up' : 'chevron-down'}
                size={13}
                color="#777777"
              />
            </TouchableOpacity>

            {isOpen ? (
              <View style={styles.body}>
                {sec.fields.map((f, fIdx) => (
                  <View key={`${f.label}-${fIdx}`} style={styles.fieldRow}>
                    <Text style={styles.fieldLabel}>{f.label}</Text>
                    <Text style={styles.fieldValue}>{f.value || '—'}</Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8E8E8',
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 12,
  },
  heading: {
    fontSize: 12,
    fontWeight: '700',
    color: '#C8102E',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  sectionWrap: {
    borderBottomWidth: 1,
    borderBottomColor: '#E8E8E8',
  },
  lastSection: {
    borderBottomWidth: 0,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#202124',
  },
  body: {
    paddingBottom: 10,
    gap: 8,
  },
  fieldRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  fieldLabel: {
    fontSize: 12,
    color: '#777777',
    flex: 1,
  },
  fieldValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#202124',
    flex: 1.4,
    textAlign: 'right',
  },
});
