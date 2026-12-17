import React from 'react';
import { useAuth } from '../../src/context/AuthContext';
import { RootBottomNav } from '../../src/components/navigation/RootBottomNav';
import AdminReminderDetails from '../(admin)/reminder-details/[id]';
import UserReminderDetails from '../(tabs)/reminder-details/[id]';

export default function ReminderDetailsPage() {
  const { user } = useAuth();
  return (
    <RootBottomNav>
      {user?.role === 'admin' ? <AdminReminderDetails /> : <UserReminderDetails />}
    </RootBottomNav>
  );
}
