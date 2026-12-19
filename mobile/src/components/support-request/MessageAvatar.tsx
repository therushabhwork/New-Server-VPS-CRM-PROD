import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { SR_COLORS } from '../../styles/support-request/supportRequest.styles';

export const MessageAvatar = React.memo(function MessageAvatar({
  name,
  avatar,
  isOwn,
}: {
  name: string;
  avatar?: string;
  isOwn?: boolean;
}) {
  if (avatar) {
    return <Image source={{ uri: avatar }} style={styles.img} />;
  }
  const initial = (name || 'U').trim().charAt(0).toUpperCase();
  return (
    <View style={[styles.circle, isOwn ? styles.ownCircle : styles.otherCircle]}>
      <Text style={[styles.initial, isOwn ? styles.ownText : styles.otherText]}>{initial}</Text>
    </View>
  );
});

const styles = StyleSheet.create({
  img: {
    width: 22,
    height: 22,
    borderRadius: 11,
  },
  circle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ownCircle: {
    backgroundColor: SR_COLORS.primaryRed,
  },
  otherCircle: {
    backgroundColor: SR_COLORS.lightRed,
  },
  initial: {
    fontSize: 11,
    fontWeight: '700',
  },
  ownText: {
    color: '#FFFFFF',
  },
  otherText: {
    color: SR_COLORS.primaryRed,
  },
});
