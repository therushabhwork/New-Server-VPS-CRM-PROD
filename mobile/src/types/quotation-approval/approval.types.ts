export interface ApprovalPayload {
  revisionCode?: string;
}

export interface ApprovedInfo {
  status: string;
  approvedBy?: string;
  approvedAt?: string;
}
