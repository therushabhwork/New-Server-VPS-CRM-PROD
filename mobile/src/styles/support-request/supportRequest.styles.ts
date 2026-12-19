import { StyleSheet } from 'react-native';

export const SR_COLORS = {
  primaryRed: '#C8102E',
  darkRed: '#A30D25',
  lightRed: '#FCEBED',
  screenBg: '#F6F7F9',
  cardBg: '#FFFFFF',
  adminMsgBg: '#FFFFFF',
  userMsgBg: '#FCEBED',
  textPrimary: '#202124',
  textSecondary: '#777777',
  border: '#E8E8E8',
  openStatus: '#16834A',
};

export const srStyles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: SR_COLORS.screenBg,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
  },
});
