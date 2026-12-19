export interface RevisionLineItem {
  serialNo: string;
  description: string;
  quantity: number | string;
  unit: string;
  rate: number | string;
  amount: number | string;
}

export interface RevisionDetailsData {
  revisionCode: string;
  quotationNumber: string;
  quotationDate: string;
  validUntilDate: string;
  module: string;
  customerName: string;
  contactPerson: string;
  email: string;
  gstin: string;
  address: string;
  accountOwner: string;
  projectName: string;
  customerRefNo: string;
  customerRefDate: string;
  currency: string;
  items: RevisionLineItem[];
  subtotal: number | string;
  totalProductTax: number | string;
  grandTotal: number | string;
  status: string;
  deliveryTerms: string;
  paymentTerms: string;
  warranty: string;
  remarks: string;
  notes: string;
  createdBy: string;
  updatedBy: string;
}
