import React from 'react';
import { View, StyleSheet } from 'react-native';
import { FontAwesome5 } from '@expo/vector-icons';

export function AccountProfileIcon() {
  return (
    <View style={styles.circle}>
      <FontAwesome5 name="user" size={20} color="#C8102E" />
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FCE8EB',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
