import React from 'react';
import { useAuth } from '../src/context/AuthContext';
import { RootBottomNav } from '../src/components/navigation/RootBottomNav';
import AdminGroupAccountsScreen from './(admin)/group-accounts';
import UserGroupAccountsScreen from './(tabs)/group-accounts';

export default function MySearchAccountsPage() {
  const { user } = useAuth();
  return (
    <RootBottomNav>
      {user?.role === 'admin' ? <AdminGroupAccountsScreen /> : <UserGroupAccountsScreen />}
    </RootBottomNav>
  );
}
