import React from 'react';
import { useAuth } from '../../src/context/AuthContext';
import { RootBottomNav } from '../../src/components/navigation/RootBottomNav';
import AdminQuotationDetails from '../(admin)/quotation-details/[id]';
import UserQuotationDetails from '../(tabs)/quotation-details/[id]';

export default function QuotationDetailsPage() {
  const { user } = useAuth();
  return (
    <RootBottomNav>
      {user?.role === 'admin' ? <AdminQuotationDetails /> : <UserQuotationDetails />}
    </RootBottomNav>
  );
}
