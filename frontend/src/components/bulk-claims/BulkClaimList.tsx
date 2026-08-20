"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { BulkClaim, BulkClaimFilters } from "@/types/bulk-claim";
import { EMPTY_FILTERS } from "@/types/bulk-claim";
import {
  applyBulkClaimFilters,
  buildExportRows,
  formatAmount,
  formatDisplayDate,
  hasActiveFilters,
  paginate,
  sortBulkClaims,
  todayIso,
} from "@/lib/bulk-claims";
import FilterModal from "./FilterModal";
import ClaimDetailsModal from "./ClaimDetailsModal";

const PAGE_SIZE = 10;
const API_BASE = process.env.NEXT_PUBLIC_CLAIMS_API_URL || "http://localhost:5288";

type SortColumn = keyof BulkClaim | "";

interface FilterDraft {
  activeStatuses: string[];
  intimationFrom: string;
  intimationTo: string;
  lossFrom: string;
  lossTo: string;
  city: string;
  state: string;
  claimantName: string;
}

const EMPTY_DRAFT: FilterDraft = {
  activeStatuses: [],
  intimationFrom: "",
  intimationTo: "",
  lossFrom: "",
  lossTo: "",
  city: "",
  state: "",
  claimantName: "",
};

function getUserId(): string {
  if (typeof window === "undefined") return "1";
  return localStorage.getItem("user_id") || "1";
}

export default function BulkClaimList() {
  const [allClaims, setAllClaims] = useState<BulkClaim[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState<BulkClaimFilters>(EMPTY_FILTERS);
  const [searchInput, setSearchInput] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [sortColumn, setSortColumn] = useState<SortColumn>("");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [filterOpen, setFilterOpen] = useState(false);
  const [draft, setDraft] = useState<FilterDraft>(EMPTY_DRAFT);
  const [previousDraft, setPreviousDraft] = useState<FilterDraft>(EMPTY_DRAFT);
  const [detailsClaim, setDetailsClaim] = useState<BulkClaim | null>(null);
  const [toast, setToast] = useState("");
  const [errors, setErrors] = useState({
    atleastOneField: false,
    fieldLimit: false,
    intimationFrom: false,
    intimationTo: false,
    lossFrom: false,
    lossTo: false,
  });

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 3000);
  }, []);

  const loadClaims = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const userId = getUserId();
      const response = await fetch(
        `${API_BASE}/api/ClaimManagement/GetBulkClaimDetails/${encodeURIComponent(userId)}`
      );
      if (!response.ok) {
        throw new Error(`API returned ${response.status}`);
      }
      const data = (await response.json()) as BulkClaim[];
      setAllClaims(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(
        err instanceof Error
          ? `Unable to load claims. Start the ASP.NET API on ${API_BASE}. ${err.message}`
          : "Unable to load claims."
      );
      setAllClaims([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadClaims();
  }, [loadClaims]);

  const filtered = useMemo(
    () => applyBulkClaimFilters(allClaims, filters),
    [allClaims, filters]
  );

  const sorted = useMemo(
    () => sortBulkClaims(filtered, sortColumn, sortDirection),
    [filtered, sortColumn, sortDirection]
  );

  const totalCount = sorted.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pageRows = paginate(sorted, safePage, PAGE_SIZE);
  const noClaims = !loading && totalCount === 0;
  const filterApplied = hasActiveFilters(filters);

  const rangeStart = totalCount === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(safePage * PAGE_SIZE, totalCount);

  function applySearch() {
    setFilters((prev) => ({ ...prev, searchTerm: searchInput }));
    setCurrentPage(1);
  }

  function clearSearch() {
    setSearchInput("");
    setFilters((prev) => ({ ...prev, searchTerm: "" }));
    setCurrentPage(1);
  }

  function onDateChange(value: string) {
    setFilters((prev) => ({ ...prev, selectedDate: value }));
    setCurrentPage(1);
  }

  function sort(column: keyof BulkClaim) {
    if (sortColumn === column) {
      setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortColumn(column);
      setSortDirection("asc");
    }
  }

  function SortIcon({ column }: { column: keyof BulkClaim }) {
    if (sortColumn !== column) return null;
    return <i className={sortDirection === "asc" ? "fas fa-arrow-up ms-1" : "fas fa-arrow-down ms-1"} />;
  }

  function openFilter() {
    const nextDraft: FilterDraft = {
      activeStatuses: [...filters.activeStatuses],
      intimationFrom: filters.intimationFrom,
      intimationTo: filters.intimationTo,
      lossFrom: filters.lossFrom,
      lossTo: filters.lossTo,
      city: filters.city,
      state: filters.state,
      claimantName: filters.claimantName,
    };
    setDraft(nextDraft);
    setPreviousDraft(nextDraft);
    setErrors({
      atleastOneField: false,
      fieldLimit: false,
      intimationFrom: false,
      intimationTo: false,
      lossFrom: false,
      lossTo: false,
    });
    setFilterOpen(true);
  }

  function validateDraft(current: FilterDraft, allowEmpty: boolean) {
    const next = {
      atleastOneField: false,
      fieldLimit: false,
      intimationFrom: false,
      intimationTo: false,
      lossFrom: false,
      lossTo: false,
    };

    const anyFilled =
      current.activeStatuses.length > 0 ||
      Boolean(current.intimationFrom) ||
      Boolean(current.intimationTo) ||
      Boolean(current.lossFrom) ||
      Boolean(current.lossTo) ||
      Boolean(current.city) ||
      Boolean(current.state) ||
      Boolean(current.claimantName);

    if (!anyFilled && !allowEmpty) next.atleastOneField = true;
    if ((current.city && current.city.length < 3) || (current.state && current.state.length < 3)) {
      next.fieldLimit = true;
    }
    if (current.intimationFrom && !current.intimationTo) next.intimationTo = true;
    if (!current.intimationFrom && current.intimationTo) next.intimationFrom = true;
    if (current.lossFrom && !current.lossTo) next.lossTo = true;
    if (!current.lossFrom && current.lossTo) next.lossFrom = true;
    if (current.intimationFrom && current.intimationTo && current.intimationTo < current.intimationFrom) {
      next.intimationTo = true;
    }
    if (current.lossFrom && current.lossTo && current.lossTo < current.lossFrom) {
      next.lossTo = true;
    }

    setErrors(next);
    return !Object.values(next).some(Boolean);
  }

  function onApplyFilter() {
    const allowEmpty = filterApplied;
    if (!validateDraft(draft, allowEmpty)) return;

    setFilters((prev) => ({
      ...prev,
      activeStatuses: [...draft.activeStatuses],
      intimationFrom: draft.intimationFrom,
      intimationTo: draft.intimationTo,
      lossFrom: draft.lossFrom,
      lossTo: draft.lossTo,
      city: draft.city,
      state: draft.state,
      claimantName: draft.claimantName,
    }));
    setCurrentPage(1);
    setFilterOpen(false);
    showToast("Filter Applied successfully");
  }

  function onClearFilter() {
    setPreviousDraft(draft);
    setDraft(EMPTY_DRAFT);
    setErrors({
      atleastOneField: false,
      fieldLimit: false,
      intimationFrom: false,
      intimationTo: false,
      lossFrom: false,
      lossTo: false,
    });
  }

  function onCancelFilter() {
    setDraft(previousDraft);
    setFilterOpen(false);
  }

  async function onExport() {
    if (sorted.length === 0) {
      showToast("No data available to export");
      return;
    }

    const XLSX = await import("xlsx");
    const ws = XLSX.utils.json_to_sheet(buildExportRows(sorted));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Claims");
    XLSX.writeFile(wb, "ClaimsReport.xlsx");
    showToast("Data Exported successfully.");
  }

  const statusLabel =
    filters.activeStatuses.length === 1
      ? filters.activeStatuses[0]
      : filters.activeStatuses.length > 1
        ? `${filters.activeStatuses.length} statuses`
        : "";

  return (
    <div className="container clamListContainer">
      {toast && <div className="toast-banner">{toast}</div>}

      <div className="claimsecomddiv">
        <div className="claimIntimation">
          <Link href="/" className="ClaimListTag" aria-label="Back to home">
            <i className="fas fa-chevron-left" />
          </Link>
          <span> Bulk Claim List </span>
          <p className="claim-list">
            <Link href="/" className="db-text">
              Home
            </Link>{" "}
            / Bulk Claim List
          </p>
        </div>
      </div>

      <div className="card card-shadow mt-1">
        <div className="upper-body">
          <div className="page-count">
            Showing
            <span className="badge">{rangeStart}</span>
            –
            <span className="badge">{rangeEnd}</span>
            from
            <span className="badge highlight">{totalCount}</span>
            Claims
          </div>

          <div className="top-actions">
            <div className="search-wrap">
              <button className="search-icon-btn" onClick={applySearch} type="button" aria-label="Search">
                <i className="fas fa-search" />
              </button>
              <input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                name="searchTerm"
                type="search"
                className="form-control"
                placeholder="Search using Claim Id"
                onKeyDown={(e) => {
                  if (e.key === "Enter") applySearch();
                }}
              />
              {searchInput ? (
                <button className="clear-btn" onClick={clearSearch} type="button" aria-label="Clear search">
                  <i className="fas fa-times" />
                </button>
              ) : null}
            </div>

            <div className="filter-wrap">
              <div className="date-wrap mr-10">
                <input
                  className="date-input"
                  value={filters.selectedDate}
                  onChange={(e) => onDateChange(e.target.value)}
                  type="date"
                  name="selectDate"
                  max={todayIso()}
                  aria-label="Filter by date"
                />
              </div>
              <div className="btn-group">
                <button
                  className={`act-btn ${filterApplied ? "active-filter" : ""}`}
                  title="Filter"
                  aria-label="Filter claims"
                  type="button"
                  onClick={openFilter}
                >
                  <img width={18} src="/assets/icons/filter.svg" alt="Filter" />
                </button>
                <button
                  className="act-btn"
                  onClick={() => void onExport()}
                  title="Export"
                  aria-label="Export claims"
                  type="button"
                >
                  <img width={18} src="/assets/icons/arrow-bar-up.svg" alt="Export" className="downward-arrow" />
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="lowerBody">
          {statusLabel ? (
            <div className="status-chip">
              {statusLabel}
              <span
                className="close-icon"
                onClick={() => {
                  setFilters((prev) => ({ ...prev, activeStatuses: [] }));
                  setCurrentPage(1);
                }}
              >
                ✕
              </span>
            </div>
          ) : null}
        </div>

        <div className="container table-container">
          <div className="table-wrapper">
            {loading ? <div className="loading-row">Loading claims…</div> : null}
            {error ? <div className="error-banner">{error}</div> : null}

            <table className="table card-table">
              <thead className="table-secondary">
                <tr>
                  <th className="cursorPointer" onClick={() => sort("claim_id")}>
                    CLAIM ID <SortIcon column="claim_id" />
                  </th>
                  <th className="cursorPointer" onClick={() => sort("policy_number")}>
                    POLICY NUMBER <SortIcon column="policy_number" />
                  </th>
                  <th className="cursorPointer" onClick={() => sort("loss_date")}>
                    LOSS DATE <SortIcon column="loss_date" />
                  </th>
                  <th className="cursorPointer" onClick={() => sort("intimation_date")}>
                    INTIMATION DATE <SortIcon column="intimation_date" />
                  </th>
                  <th className="cursorPointer" onClick={() => sort("claim_amount")}>
                    CLAIM AMOUNT <SortIcon column="claim_amount" />
                  </th>
                  <th className="cursorPointer" onClick={() => sort("cover_name")}>
                    PRODUCT <SortIcon column="cover_name" />
                  </th>
                  <th className="cursorPointer" onClick={() => sort("claim_status")}>
                    STATUS <SortIcon column="claim_status" />
                  </th>
                  <th>ACTION</th>
                </tr>
              </thead>
              <tbody>
                {noClaims ? (
                  <tr>
                    <td colSpan={8} className="text-center no-policies">
                      No claim found
                    </td>
                  </tr>
                ) : (
                  pageRows.map((record) => (
                    <tr key={record.id}>
                      <td className="policy-number align-center">
                        <div className="card-table__mobile-title">CLAIM ID</div>
                        <div>{record.claim_id}</div>
                      </td>
                      <td>
                        <div className="card-table__mobile-title">POLICY NUMBER</div>
                        <span className="pol_num_txt">{record.policy_number}</span>
                      </td>
                      <td>
                        <div className="card-table__mobile-title">LOSS DATE</div>
                        <div>{formatDisplayDate(record.loss_date)}</div>
                      </td>
                      <td>
                        <div className="card-table__mobile-title">INTIMATION DATE</div>
                        <div>{formatDisplayDate(record.intimation_date)}</div>
                      </td>
                      <td>
                        <div className="card-table__mobile-title">CLAIM AMOUNT</div>
                        <div>{formatAmount(record.claim_amount)}</div>
                      </td>
                      <td>
                        <div className="card-table__mobile-title">PRODUCT</div>
                        <div className="product_name">{record.cover_name}</div>
                      </td>
                      <td className="policy-number align-center">
                        <div className="card-table__mobile-title">STATUS</div>
                        <div
                          className="progressStatus cursorPointer"
                          onClick={() => setDetailsClaim(record)}
                        >
                          <small>{record.claim_status}</small>
                        </div>
                      </td>
                      <td>
                        <div className="card-table__mobile-title">ACTION</div>
                        <div className="action-wrapper-eye">
                          <div className="dropdown-icon-set exportclass">
                            <i
                              className="fas fa-eye eye-icon"
                              role="button"
                              tabIndex={0}
                              aria-label={`View claim ${record.claim_id}`}
                              onClick={() => setDetailsClaim(record)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") setDetailsClaim(record);
                              }}
                            />
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            {!noClaims && totalCount > 0 ? (
              <nav className="navPagination">
                <ul className="pagination">
                  <li className={safePage === 1 ? "disabled" : ""}>
                    <button className="page-link" type="button" disabled={safePage === 1} onClick={() => setCurrentPage(1)}>
                      ««
                    </button>
                  </li>
                  <li className={safePage === 1 ? "disabled" : ""}>
                    <button
                      className="page-link"
                      type="button"
                      disabled={safePage === 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    >
                      Previous «
                    </button>
                  </li>
                  {safePage > 1 ? (
                    <li className="page-item">
                      <button className="page-link" type="button" onClick={() => setCurrentPage(safePage - 1)}>
                        {safePage - 1}
                      </button>
                    </li>
                  ) : null}
                  <li className="page-item active">
                    <button className="page-link" type="button">
                      {safePage}
                    </button>
                  </li>
                  {safePage < totalPages ? (
                    <li className="page-item">
                      <button className="page-link" type="button" onClick={() => setCurrentPage(safePage + 1)}>
                        {safePage + 1}
                      </button>
                    </li>
                  ) : null}
                  <li className={safePage === totalPages ? "disabled" : ""}>
                    <button
                      className="page-link"
                      type="button"
                      disabled={safePage === totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    >
                      » Next
                    </button>
                  </li>
                  <li className={safePage === totalPages ? "disabled" : ""}>
                    <button
                      className="page-link"
                      type="button"
                      disabled={safePage === totalPages}
                      onClick={() => setCurrentPage(totalPages)}
                    >
                      »»
                    </button>
                  </li>
                </ul>
              </nav>
            ) : null}
          </div>
        </div>
      </div>

      <FilterModal
        open={filterOpen}
        draft={draft}
        errors={errors}
        onClose={onCancelFilter}
        onClear={onClearFilter}
        onApply={onApplyFilter}
        onChange={(patch) => setDraft((prev) => ({ ...prev, ...patch }))}
        toggleStatus={(status) =>
          setDraft((prev) => ({
            ...prev,
            activeStatuses: prev.activeStatuses.includes(status)
              ? prev.activeStatuses.filter((s) => s !== status)
              : [...prev.activeStatuses, status],
          }))
        }
      />

      <ClaimDetailsModal claim={detailsClaim} onClose={() => setDetailsClaim(null)} />
    </div>
  );
}
