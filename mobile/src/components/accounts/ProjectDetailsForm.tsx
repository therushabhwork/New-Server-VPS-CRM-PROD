import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import apiClient from '../../api/client';
import { FormField } from './FormField';
import { SelectField } from './SelectField';
import { DateField } from './DateField';

const formatDateLocal = (date: Date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

interface ProjectDetailsFormProps {
  projectDetails: Record<string, string>;
  onChange: (key: string, value: string) => void;
  activeOwners: { label: string; value: string }[];
}

export function ProjectDetailsForm({
  projectDetails,
  onChange,
  activeOwners,
}: ProjectDetailsFormProps) {
  const [dealTypeOptions, setDealTypeOptions] = useState<{ label: string; value: string }[]>([]);
  const [productCategoryOptions, setProductCategoryOptions] = useState<{ label: string; value: string }[]>([]);
  const [quotationStatusOptions, setQuotationStatusOptions] = useState<{ label: string; value: string }[]>([]);
  const [orderStatusOptions, setOrderStatusOptions] = useState<{ label: string; value: string }[]>([]);

  useEffect(() => {
    const toOpts = (arr: any[]) =>
      Array.isArray(arr)
        ? arr
            .map((v) => (typeof v === 'string' ? { label: v, value: v } : { label: v?.label || v?.name || String(v), value: v?.value || v?.name || String(v) }))
            .filter((o) => o.value)
        : [];

    apiClient
      .get('/settings')
      .then((res) => {
        const s = res.data?.data || res.data || {};
        if (s.dealTypes) setDealTypeOptions(toOpts(s.dealTypes));
        if (s.productCategories) setProductCategoryOptions(toOpts(s.productCategories));
        if (s.quotationStatuses) setQuotationStatusOptions(toOpts(s.quotationStatuses));
        if (s.orderStatuses) setOrderStatusOptions(toOpts(s.orderStatuses));
      })
      .catch(() => {});
  }, []);

  return (
    <View>
      <DateField
        label="Deal Date"
        value={projectDetails.dealDate || ''}
        onChange={(d) => onChange('dealDate', formatDateLocal(d))}
      />
      <FormField
        label="Project Name"
        value={projectDetails.projectName || ''}
        onChangeText={(v) => onChange('projectName', v)}
      />
      <FormField
        label="Description"
        multiline
        value={projectDetails.description || ''}
        onChangeText={(v) => onChange('description', v)}
      />
      <FormField
        label="PO Value"
        keyboardType="numeric"
        value={projectDetails.poValue || ''}
        onChangeText={(v) => onChange('poValue', v)}
      />
      <FormField
        label="Deal Value"
        keyboardType="numeric"
        value={projectDetails.dealValue || ''}
        onChangeText={(v) => onChange('dealValue', v)}
      />
      <FormField
        label="Consultant/AR Name"
        value={projectDetails.consultantName || ''}
        onChangeText={(v) => onChange('consultantName', v)}
      />
      <FormField
        label="Customer Ref. No."
        value={projectDetails.customerRefNo || ''}
        onChangeText={(v) => onChange('customerRefNo', v)}
      />
      <SelectField
        label="Status Of Customer as per Quotation Given"
        value={projectDetails.statusQuotationGiven || ''}
        options={quotationStatusOptions}
        onChange={(v) => onChange('statusQuotationGiven', v)}
      />
      <SelectField
        label="Deal Type"
        value={projectDetails.dealType || ''}
        options={dealTypeOptions}
        onChange={(v) => onChange('dealType', v)}
      />
      <SelectField
        label="Deal Owner"
        required
        value={projectDetails.dealOwner || ''}
        options={activeOwners}
        onChange={(v) => onChange('dealOwner', v)}
      />
      <FormField
        label="PMC Name"
        value={projectDetails.pmcName || ''}
        onChangeText={(v) => onChange('pmcName', v)}
      />
      <FormField
        label="Address"
        multiline
        value={projectDetails.address || ''}
        onChangeText={(v) => onChange('address', v)}
      />
      <FormField
        label="City"
        value={projectDetails.city || ''}
        onChangeText={(v) => onChange('city', v)}
      />
      <DateField
        label="Expected Closure Date"
        value={projectDetails.expectedClosureDate || ''}
        onChange={(d) => onChange('expectedClosureDate', formatDateLocal(d))}
      />
      <FormField
        label="Probability (%)"
        keyboardType="numeric"
        value={projectDetails.probability || ''}
        onChangeText={(v) => onChange('probability', v)}
      />
      <SelectField
        label="Product Category"
        value={projectDetails.productCategory || ''}
        options={productCategoryOptions}
        onChange={(v) => onChange('productCategory', v)}
      />
      <DateField
        label="Customer Ref. Date"
        value={projectDetails.customerRefDate || ''}
        onChange={(d) => onChange('customerRefDate', formatDateLocal(d))}
      />
      <FormField
        label="GSTIN"
        value={projectDetails.gstin || ''}
        onChangeText={(v) => onChange('gstin', v)}
      />
      <FormField
        label="Job No"
        value={projectDetails.jobNo || ''}
        onChangeText={(v) => onChange('jobNo', v)}
      />
      <SelectField
        label="Status Of Customer as per Order Received"
        value={projectDetails.statusOrderReceived || ''}
        options={orderStatusOptions}
        onChange={(v) => onChange('statusOrderReceived', v)}
      />
    </View>
  );
}
