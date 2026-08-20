export interface BulkClaim {
  id: number;
  claim_id: string | null;
  claim_status: string | null;
  policy_number: string | null;
  intimation_date: string | null;
  loss_date: string | null;
  loss_time: string | null;
  nature_of_loss: string | null;
  caller_name: string | null;
  consignee_name: string | null;
  contact_number: string | null;
  invoice_number: string | null;
  loss_location: string | null;
  loss_city: string | null;
  loss_state: string | null;
  loss_pincode: string | null;
  notified_by: string | null;
  claim_amount: number | null;
  remarks: string | null;
  nol_code: string | null;
  transit_inception_date: string | null;
  details_of_loss: string | null;
  accidental_details: string | null;
  contact_details_driver: string | null;
  contact_person_email: string | null;
  caller_type: string | null;
  agent_broker_name: string | null;
  agent_broker_email: string | null;
  agent_broker_contactno: string | null;
  cover_name: string | null;
  location_id: string | null;
  alternative_customer_contactno: string | null;
  processing_status: string | null;
  processing_remarks: string | null;
  file_name: string | null;
  excel_row_number: number | null;
  user_id: string | null;
  role_id: number | null;
  created_date: string | null;
  created_by: string | null;
  updated_date: string | null;
  updated_by: string | null;
}

export const CLAIM_STATUSES = [
  "Claim Notified",
  "Claim Registered",
  "Surveyor Assigned",
  "Claim Under Process",
  "Claim Approved",
  "Claim Rejected",
  "Claim Closed",
  "Claim Cancelled",
] as const;

export type ClaimStatus = (typeof CLAIM_STATUSES)[number];

export interface BulkClaimFilters {
  searchTerm: string;
  selectedDate: string;
  activeStatuses: string[];
  intimationFrom: string;
  intimationTo: string;
  lossFrom: string;
  lossTo: string;
  city: string;
  state: string;
  claimantName: string;
}

export const EMPTY_FILTERS: BulkClaimFilters = {
  searchTerm: "",
  selectedDate: "",
  activeStatuses: [],
  intimationFrom: "",
  intimationTo: "",
  lossFrom: "",
  lossTo: "",
  city: "",
  state: "",
  claimantName: "",
};

export type SortDirection = "asc" | "desc";
