import type { BulkClaim, BulkClaimFilters, SortDirection } from "@/types/bulk-claim";

function dateOnly(value: string | null | undefined): string | null {
  if (!value) return null;
  return value.split("T")[0];
}

function toDate(value: string | null | undefined): Date | null {
  const day = dateOnly(value);
  if (!day) return null;
  const parsed = new Date(day);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function hasActiveFilters(filters: BulkClaimFilters): boolean {
  return Boolean(
    filters.searchTerm.trim() ||
      filters.selectedDate ||
      filters.activeStatuses.length ||
      filters.intimationFrom ||
      filters.intimationTo ||
      filters.lossFrom ||
      filters.lossTo ||
      filters.city.trim() ||
      filters.state.trim() ||
      filters.claimantName.trim()
  );
}

export function applyBulkClaimFilters(
  data: BulkClaim[],
  filters: BulkClaimFilters
): BulkClaim[] {
  let result = [...data];
  const search = filters.searchTerm.trim().toLowerCase();

  if (search) {
    result = result.filter((row) => {
      const haystack = [
        row.claim_id,
        row.policy_number,
        row.caller_name,
        row.consignee_name,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(search);
    });
  }

  if (filters.selectedDate) {
    result = result.filter(
      (row) => dateOnly(row.intimation_date) === filters.selectedDate
    );
  }

  if (filters.activeStatuses.length > 0) {
    const statuses = filters.activeStatuses.map((s) => s.toLowerCase());
    result = result.filter((row) =>
      statuses.includes((row.claim_status || "").toLowerCase())
    );
  }

  if (filters.intimationFrom || filters.intimationTo) {
    const from = filters.intimationFrom ? new Date(filters.intimationFrom) : null;
    const to = filters.intimationTo ? new Date(filters.intimationTo) : null;
    if (to) to.setHours(23, 59, 59, 999);

    result = result.filter((row) => {
      const d = toDate(row.intimation_date);
      if (!d) return false;
      if (from && d < from) return false;
      if (to && d > to) return false;
      return true;
    });
  }

  if (filters.lossFrom || filters.lossTo) {
    const from = filters.lossFrom ? new Date(filters.lossFrom) : null;
    const to = filters.lossTo ? new Date(filters.lossTo) : null;
    if (to) to.setHours(23, 59, 59, 999);

    result = result.filter((row) => {
      const d = toDate(row.loss_date);
      if (!d) return false;
      if (from && d < from) return false;
      if (to && d > to) return false;
      return true;
    });
  }

  if (filters.city.trim()) {
    const city = filters.city.trim().toLowerCase();
    result = result.filter((row) =>
      (row.loss_city || "").toLowerCase().includes(city)
    );
  }

  if (filters.state.trim()) {
    const state = filters.state.trim().toLowerCase();
    result = result.filter((row) =>
      (row.loss_state || "").toLowerCase().includes(state)
    );
  }

  if (filters.claimantName.trim()) {
    const name = filters.claimantName.trim().toLowerCase();
    result = result.filter(
      (row) =>
        (row.caller_name || "").toLowerCase().includes(name) ||
        (row.consignee_name || "").toLowerCase().includes(name)
    );
  }

  return result;
}

export function sortBulkClaims(
  data: BulkClaim[],
  column: keyof BulkClaim | "",
  direction: SortDirection
): BulkClaim[] {
  if (!column) return data;

  const sorted = [...data].sort((a, b) => {
    const rawA = a[column];
    const rawB = b[column];

    if (rawA == null && rawB == null) return 0;
    if (rawA == null) return 1;
    if (rawB == null) return -1;

    if (typeof rawA === "number" && typeof rawB === "number") {
      return rawA - rawB;
    }

    const valA = String(rawA).toLowerCase();
    const valB = String(rawB).toLowerCase();
    if (valA > valB) return 1;
    if (valA < valB) return -1;
    return 0;
  });

  return direction === "desc" ? sorted.reverse() : sorted;
}

export function paginate<T>(data: T[], page: number, pageSize: number): T[] {
  const start = (page - 1) * pageSize;
  return data.slice(start, start + pageSize);
}

export function formatDisplayDate(value: string | null | undefined): string {
  const day = dateOnly(value);
  if (!day) return "—";
  const parsed = new Date(day);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatAmount(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "—";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

export function lettersOnly(value: string): string {
  return value.replace(/[^a-zA-Z ]/g, "");
}

export function todayIso(): string {
  return new Date().toISOString().split("T")[0];
}

export function buildExportRows(data: BulkClaim[]) {
  return data.map((claim) => ({
    "Claim ID": claim.claim_id || "",
    "Claim Status": claim.claim_status || "",
    "Policy Number": claim.policy_number || "",
    "Claimant Name": claim.caller_name || "",
    "Consignee Name": claim.consignee_name || "",
    "Intimation Date": claim.intimation_date
      ? formatDisplayDate(claim.intimation_date)
      : "",
    "Loss Date": claim.loss_date ? formatDisplayDate(claim.loss_date) : "",
    "Claim Amount": claim.claim_amount ?? "",
    "Nature of Loss": claim.nature_of_loss || "",
    City: claim.loss_city || "",
    State: claim.loss_state || "",
    Pincode: claim.loss_pincode || "",
    "Cover Name": claim.cover_name || "",
    "Processing Status": claim.processing_status || "",
    "File Name": claim.file_name || "",
    "Excel Row": claim.excel_row_number ?? "",
  }));
}
