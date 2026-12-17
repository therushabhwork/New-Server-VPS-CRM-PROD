import React from 'react';
import { useAuth } from '../src/context/AuthContext';
import AdminNewSupportScreen from './(admin)/support/new';
import UserNewSupportScreen from './(tabs)/support/new';

export default function AddSupportPage() {
  const { user } = useAuth();
  return user?.role === 'admin' ? <AdminNewSupportScreen /> : <UserNewSupportScreen />;
}
