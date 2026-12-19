import React from 'react';
import { LayoutAnimation, Platform, StyleSheet, Text, TouchableOpacity, UIManager, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { colors } from '../../theme/colors';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export function RootBottomNav({ children }: { children?: React.ReactNode }) {
  const { user } = useAuth();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const prefix = user?.role === 'admin' ? '/(admin)' : '/(tabs)';
  const isThreeButtonNav = Platform.OS === 'android' && insets.bottom >= 30;
  const safeBottom = isThreeButtonNav
    ? Math.max(insets.bottom - 14, 10)
    : Math.max(insets.bottom, Platform.OS === 'ios' ? 24 : 10);

  const tabs = [
    { key: 'dashboard', label: 'Home', icon: 'home', route: `${prefix}/dashboard`, match: ['dashboard'] },
    { key: 'leads', label: 'Accounts', icon: 'user', route: `${prefix}/leads`, match: ['leads', 'lead'] },
    { key: 'deals', label: 'Deals', icon: 'briefcase', route: `${prefix}/deals`, match: ['deals', 'deal'] },
    { key: 'more', label: 'More', icon: 'menu', route: `${prefix}/more`, match: ['more'] },
  ];

  const bar = (
    <View style={[styles.outerWrap, { paddingBottom: safeBottom }]}>
      <View style={styles.rowWrap}>
        <View style={styles.capsule}>
          {tabs.map((t) => {
            const isActive = t.match.some((m) => pathname?.includes(`/${m}`));
            return (
              <TouchableOpacity
                key={t.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
                accessibilityLabel={t.label}
                style={[styles.tab, isActive && styles.tabActive]}
                onPress={() => {
                  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                  router.replace(t.route as any);
                }}
              >
                <Feather
                  name={t.icon as any}
                  size={20}
                  color={isActive ? colors.primary : colors.textSecondary}
                />
                {isActive && <Text style={styles.label}>{t.label}</Text>}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </View>
  );

  if (!children) return bar;

  return (
    <View style={styles.root}>
      <View style={styles.content}>{children}</View>
      {bar}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flex: 1,
  },
  outerWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 24,
    paddingHorizontal: 16,
    paddingTop: 0,
    backgroundColor: 'transparent',
  },
  rowWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  capsule: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: colors.card,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 8,
    paddingVertical: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  fab: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  tab: {
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  tabActive: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 16,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
});
