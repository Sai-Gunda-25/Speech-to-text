"use client";

import type { BulkClaim } from "@/types/bulk-claim";
import { formatAmount, formatDisplayDate } from "@/lib/bulk-claims";

interface ClaimDetailsModalProps {
  claim: BulkClaim | null;
  onClose: () => void;
}

const FIELDS: Array<{ label: string; key: keyof BulkClaim; kind?: "date" | "amount" }> = [
  { label: "Claim ID", key: "claim_id" },
  { label: "Policy Number", key: "policy_number" },
  { label: "Status", key: "claim_status" },
  { label: "Processing Status", key: "processing_status" },
  { label: "Claimant Name", key: "caller_name" },
  { label: "Consignee Name", key: "consignee_name" },
  { label: "Intimation Date", key: "intimation_date", kind: "date" },
  { label: "Loss Date", key: "loss_date", kind: "date" },
  { label: "Loss Time", key: "loss_time" },
  { label: "Claim Amount", key: "claim_amount", kind: "amount" },
  { label: "Nature of Loss", key: "nature_of_loss" },
  { label: "Details of Loss", key: "details_of_loss" },
  { label: "City", key: "loss_city" },
  { label: "State", key: "loss_state" },
  { label: "Pincode", key: "loss_pincode" },
  { label: "Location", key: "loss_location" },
  { label: "Cover Name", key: "cover_name" },
  { label: "Invoice Number", key: "invoice_number" },
  { label: "Contact Number", key: "contact_number" },
  { label: "Email", key: "contact_person_email" },
  { label: "Agent / Broker", key: "agent_broker_name" },
  { label: "File Name", key: "file_name" },
  { label: "Excel Row", key: "excel_row_number" },
  { label: "Remarks", key: "remarks" },
];

function displayValue(claim: BulkClaim, field: (typeof FIELDS)[number]): string {
  const value = claim[field.key];
  if (field.kind === "date") return formatDisplayDate(String(value ?? ""));
  if (field.kind === "amount") return formatAmount(typeof value === "number" ? value : Number(value));
  if (value == null || value === "") return "—";
  return String(value);
}

export default function ClaimDetailsModal({ claim, onClose }: ClaimDetailsModalProps) {
  if (!claim) return null;

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="modal-dialog details-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="claimDetailsHeading"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-content brad-0">
          <div className="modal-header details-header">
            <h6 className="FilterHeading" id="claimDetailsHeading">
              Claim Details
            </h6>
            <button type="button" className="btn-close" onClick={onClose} aria-label="Close" />
          </div>
          <div className="details-grid">
            {FIELDS.map((field) => (
              <div key={field.key} className="details-item">
                <span className="details-label">{field.label}</span>
                <span className="details-value">{displayValue(claim, field)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
