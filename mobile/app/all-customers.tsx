import React from 'react';
import { useAuth } from '../src/context/AuthContext';
import { RootBottomNav } from '../src/components/navigation/RootBottomNav';
import AdminCustomersScreen from './(admin)/customers';
import UserCustomersScreen from './(tabs)/customers';

export default function AllCustomersPage() {
  const { user } = useAuth();
  return (
    <RootBottomNav>
      {user?.role === 'admin' ? <AdminCustomersScreen /> : <UserCustomersScreen />}
    </RootBottomNav>
  );
}
