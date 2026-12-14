import React from 'react';
import { useAuth } from '../src/context/AuthContext';
import { RootBottomNav } from '../src/components/navigation/RootBottomNav';
import AdminSupportScreen from './(admin)/support';
import UserSupportScreen from './(tabs)/support';

export default function AllSupportPage() {
  const { user } = useAuth();
  return (
    <RootBottomNav>
      {user?.role === 'admin' ? <AdminSupportScreen /> : <UserSupportScreen />}
    </RootBottomNav>
  );
}
