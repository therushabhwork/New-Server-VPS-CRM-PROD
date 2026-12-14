import React from 'react';
import { useAuth } from '../src/context/AuthContext';
import { RootBottomNav } from '../src/components/navigation/RootBottomNav';
import AdminQuotationsScreen from './(admin)/quotations';
import UserQuotationsScreen from './(tabs)/quotations';

export default function AllQuotationsPage() {
  const { user } = useAuth();
  return (
    <RootBottomNav>
      {user?.role === 'admin' ? <AdminQuotationsScreen /> : <UserQuotationsScreen />}
    </RootBottomNav>
  );
}
