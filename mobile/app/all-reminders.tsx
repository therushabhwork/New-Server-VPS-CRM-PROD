import React from 'react';
import { useAuth } from '../src/context/AuthContext';
import { RootBottomNav } from '../src/components/navigation/RootBottomNav';
import AdminRemindersScreen from './(admin)/reminders';
import UserRemindersScreen from './(tabs)/reminders';

export default function AllRemindersPage() {
  const { user } = useAuth();
  return (
    <RootBottomNav>
      {user?.role === 'admin' ? <AdminRemindersScreen /> : <UserRemindersScreen />}
    </RootBottomNav>
  );
}
