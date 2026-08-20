"use client";

import { CLAIM_STATUSES } from "@/types/bulk-claim";
import { lettersOnly, todayIso } from "@/lib/bulk-claims";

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

interface FilterModalProps {
  open: boolean;
  draft: FilterDraft;
  errors: {
    atleastOneField: boolean;
    fieldLimit: boolean;
    intimationFrom: boolean;
    intimationTo: boolean;
    lossFrom: boolean;
    lossTo: boolean;
  };
  onClose: () => void;
  onClear: () => void;
  onApply: () => void;
  onChange: (patch: Partial<FilterDraft>) => void;
  toggleStatus: (status: string) => void;
}

export default function FilterModal({
  open,
  draft,
  errors,
  onClose,
  onClear,
  onApply,
  onChange,
  toggleStatus,
}: FilterModalProps) {
  if (!open) return null;

  const maxDate = todayIso();

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="filterHeading"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-content brad-0">
          <div className="modal-header">
            <h6 className="FilterHeading" id="filterHeading">
              Filter
            </h6>
          </div>

          <div className="filterModalBody">
            <label className="labelClaimStatus">Claim Status</label>
            <div className="filter-container">
              {CLAIM_STATUSES.slice(0, 4).map((status) => (
                <button
                  key={status}
                  type="button"
                  className={`filter ${draft.activeStatuses.includes(status) ? "active-filter" : "inactive-filter"}`}
                  onClick={() => toggleStatus(status)}
                >
                  {status}
                </button>
              ))}
            </div>
            <div className="filter-container">
              {CLAIM_STATUSES.slice(4).map((status) => (
                <button
                  key={status}
                  type="button"
                  className={`filter ${draft.activeStatuses.includes(status) ? "active-filter" : "inactive-filter"}`}
                  onClick={() => toggleStatus(status)}
                >
                  {status}
                </button>
              ))}
            </div>

            <div className="filterRowModal">
              <div className="text-field-popup">
                <label className="labelSourceType" htmlFor="policyIssueDateFrom">
                  Intimation Date From
                </label>
                <input
                  id="policyIssueDateFrom"
                  className="form-control"
                  type="date"
                  max={maxDate}
                  value={draft.intimationFrom}
                  onChange={(e) => onChange({ intimationFrom: e.target.value, intimationTo: draft.intimationTo && draft.intimationTo < e.target.value ? "" : draft.intimationTo })}
                />
              </div>
              <div className="text-field-popup">
                <label className="labelSourceType" htmlFor="policyIssueDateTo">
                  Intimation Date To
                </label>
                <input
                  id="policyIssueDateTo"
                  className="form-control"
                  type="date"
                  min={draft.intimationFrom || undefined}
                  max={maxDate}
                  value={draft.intimationTo}
                  onChange={(e) => onChange({ intimationTo: e.target.value })}
                />
              </div>
              <div className="text-field-popup">
                <label className="labelSourceType" htmlFor="expiryDateFrom">
                  Loss Date From
                </label>
                <input
                  id="expiryDateFrom"
                  className="form-control"
                  type="date"
                  max={maxDate}
                  value={draft.lossFrom}
                  onChange={(e) => onChange({ lossFrom: e.target.value, lossTo: draft.lossTo && draft.lossTo < e.target.value ? "" : draft.lossTo })}
                />
              </div>
              <div className="text-field-popup">
                <label className="labelSourceType" htmlFor="expiryDateTo">
                  Loss Date To
                </label>
                <input
                  id="expiryDateTo"
                  className="form-control"
                  type="date"
                  min={draft.lossFrom || undefined}
                  max={maxDate}
                  value={draft.lossTo}
                  onChange={(e) => onChange({ lossTo: e.target.value })}
                />
              </div>
              <div className="text-field-popup">
                <label className="labelSourceType" htmlFor="locationCity">
                  City
                </label>
                <input
                  id="locationCity"
                  className="form-control filterTextPopup"
                  type="text"
                  placeholder="Please Enter City"
                  value={draft.city}
                  onChange={(e) => onChange({ city: lettersOnly(e.target.value) })}
                />
              </div>
              <div className="text-field-popup">
                <label className="labelSourceType" htmlFor="locationState">
                  State
                </label>
                <input
                  id="locationState"
                  className="form-control filterTextPopup"
                  type="text"
                  placeholder="Please Enter State"
                  value={draft.state}
                  onChange={(e) => onChange({ state: lettersOnly(e.target.value) })}
                />
              </div>
              <div className="text-field-popup">
                <label className="labelSourceType" htmlFor="claimaintName">
                  Claimaint Name
                </label>
                <input
                  id="claimaintName"
                  className="form-control filterTextPopup"
                  type="text"
                  placeholder="Please Enter Claimaint Name"
                  value={draft.claimantName}
                  onChange={(e) => onChange({ claimantName: lettersOnly(e.target.value) })}
                />
              </div>
            </div>

            {errors.atleastOneField && (
              <div className="filterMessages">
                <small className="alterMsgforExcel">Atleast One field required</small>
              </div>
            )}
            {errors.fieldLimit && (
              <div className="filterMessages">
                <small className="alterMsgforExcel">Input atleast 3 characters</small>
              </div>
            )}
            {errors.intimationTo && (
              <div className="filterMessages">
                <small className="alterMsgforExcel">Please Select Intimation Date To</small>
              </div>
            )}
            {errors.intimationFrom && (
              <div className="filterMessages">
                <small className="alterMsgforExcel">Please Select Intimation Date From</small>
              </div>
            )}
            {errors.lossTo && (
              <div className="filterMessages">
                <small className="alterMsgforExcel">Please Select Loss Date To</small>
              </div>
            )}
            {errors.lossFrom && (
              <div className="filterMessages">
                <small className="alterMsgforExcel">Please Select Loss Date From</small>
              </div>
            )}
          </div>

          <div className="modal-footer filterModalFooter">
            <div className="filterButtons">
              <button type="button" className="cancel-button" onClick={onClear}>
                Clear
              </button>
              <div className="filterButtons">
                <button type="button" className="cancel-button" onClick={onClose}>
                  Cancel
                </button>
                <button type="button" className="submit-button" onClick={onApply}>
                  Apply Filter
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
