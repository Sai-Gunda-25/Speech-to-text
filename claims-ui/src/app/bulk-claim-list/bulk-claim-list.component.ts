import { DatePipe } from '@angular/common';
import { Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import * as XLSX from 'xlsx';
import { ClaimsServiceService } from 'src/app/Services/claims-service.service';

export class bulk_claim_details {
  id?: number;
  claim_id?: string | null;
  claim_status?: string | null;
  policy_number: string = '';
  intimation_date?: string | Date | null;
  loss_date?: string | Date | null;
  loss_time?: string | null;
  nature_of_loss?: string | null;
  caller_name?: string | null;
  consignee_name?: string | null;
  contact_number?: string | null;
  invoice_number?: string | null;
  loss_location?: string | null;
  loss_city?: string | null;
  loss_state?: string | null;
  loss_pincode?: number | null;
  notified_by?: string | null;
  claim_amount?: string | null;
  remarks?: string | null;
  nol_code?: number | null;
  transit_inception_date?: string | Date | null;
  details_of_loss?: string | null;
  accidental_details?: string | null;
  contact_details_driver?: string | null;
  contact_person_email?: string | null;
  caller_type?: string | null;
  agent_broker_name?: string | null;
  agent_broker_email?: string | null;
  agent_broker_contactno?: number | null;
  cover_name?: string | null;
  location_id?: string | null;
  alternative_customer_contactno?: number | null;
  processing_status?: string | null;
  processing_remarks?: string | null;
  file_name?: string | null;
  excel_row_number?: number | null;
  user_id?: number | null;
  role_id?: number | null;
  created_date?: string | Date | null;
  created_by?: string | null;
  updated_date?: string | Date | null;
  updated_by?: string | null;
}

@Component({
  selector: 'app-bulk-claim-list',
  templateUrl: './bulk-claim-list.component.html',
  styleUrls: ['./bulk-claim-list.component.scss']
})
export class BulkClaimListComponent implements OnInit {
  @ViewChild('closeModalBtn') closeModalBtn!: ElementRef<HTMLButtonElement>;

  allClaimsData: bulk_claim_details[] = [];
  filterBaseData: bulk_claim_details[] = [];
  UserSearchData: bulk_claim_details[] = [];
  selectedClaim: bulk_claim_details | null = null;

  searchTerm = '';
  selectedDate = '';
  policyIssueDateFrom = '';
  policyIssueDateTo = '';
  expiryDateFrom = '';
  expiryDateTo = '';
  locationCity = '';
  locationState = '';
  claimaintName = '';
  activeFilters: Set<string> = new Set();
  activeFilterbuttons: string[] = [];

  currentPage = 1;
  pageSize = 10;
  totalPages = 0;
  totalCount = 0;
  sortColumn = '';
  sortDirection: 'asc' | 'desc' = 'asc';
  small: any;

  isFilterApplied = false;
  isFiltered = false;
  isClearClicked = false;
  noclaimFound = false;
  noPagination = false;
  loading = false;
  filterModalOpen = false;

  atleastOneField = false;
  fieldLimit = false;
  intimationDatetoerror = false;
  intimationDatefromerror = false;
  lossDatetoerror = false;
  lossDatefromerror = false;

  previousFilterState: any = null;
  today: string = new Date().toISOString().split('T')[0];
  roleid = 0;
  rolename: any = null;

  constructor(
    private router: Router,
    private claimsService: ClaimsServiceService,
    private datePipe: DatePipe,
    private toastr: ToastrService
  ) {}

  ngOnInit(): void {
    const rolePermissionsStr = localStorage.getItem('rolePermissions');
    if (rolePermissionsStr) {
      const rolePermission = JSON.parse(rolePermissionsStr);
      this.roleid = rolePermission[0].roleid;
      this.rolename = rolePermission[0].rolename;
    }
    this.getAllBulkClaimData();
  }

  getAllBulkClaimData(): void {
    const userId = localStorage.getItem('user_id') || '';
    this.loading = true;
    this.claimsService.getBulkClaimDetails(userId).subscribe({
      next: (res: bulk_claim_details[]) => {
        this.allClaimsData = res || [];
        this.isFiltered = false;
        this.currentPage = 1;
        this.updatePageData();
        this.loading = false;
      },
      error: () => {
        this.allClaimsData = [];
        this.updatePageData();
        this.loading = false;
        this.toastr.error('Unable to load bulk claims.');
      }
    });
  }

  hasPermission(screenId: string, action: string): boolean {
    const permissions = JSON.parse(localStorage.getItem('rolePermissions') || '[]');
    const screen = permissions.find((x: any) => x.screenid === parseInt(screenId, 10));
    if (!screen) {
      return false;
    }
    return screen[action] === true;
  }

  toggleFilter(filter: string): void {
    if (this.activeFilters.has(filter)) {
      this.activeFilters.delete(filter);
    } else {
      this.activeFilters.add(filter);
    }
    this.currentPage = 1;
  }

  isActive(filter: string): boolean {
    return this.activeFilters.has(filter);
  }

  getActiveFilters(): string[] {
    return Array.from(this.activeFilters);
  }

  checkActiveFilters(): void {
    this.activeFilterbuttons = this.getActiveFilters();
  }

  searchClaim(): void {
    this.applyAllFilters();
  }

  clearSearch(): void {
    this.searchTerm = '';
    this.applyAllFilters();
  }

  searchByDate(): void {
    this.applyAllFilters();
  }

  onApplyFilter(): void {
    this.isClearClicked = false;
    this.atleastOneField = false;
    if (this.formValid()) {
      this.applyAllFilters(true);
      this.closeModalBtn?.nativeElement?.click();
      this.filterModalOpen = false;
    }
  }

  formValid(): boolean {
    this.atleastOneField = false;
    this.checkActiveFilters();
    this.intimationDatetoerror = false;
    this.intimationDatefromerror = false;
    this.lossDatetoerror = false;
    this.lossDatefromerror = false;
    this.fieldLimit = false;
    this.noclaimFound = false;
    this.noPagination = false;

    if (
      this.activeFilterbuttons.length < 1 &&
      this.policyIssueDateFrom === '' &&
      this.policyIssueDateTo === '' &&
      this.expiryDateFrom === '' &&
      this.expiryDateTo === '' &&
      this.locationCity === '' &&
      this.locationState === '' &&
      this.claimaintName === ''
    ) {
      if (!this.isFilterApplied && !this.isClearClicked) {
        this.atleastOneField = true;
      }
    }

    if (
      (this.locationCity && this.locationCity.length < 3) ||
      (this.locationState && this.locationState.length < 3)
    ) {
      this.fieldLimit = true;
    }

    this.checkDateValidations();

    return (
      !this.atleastOneField &&
      !this.fieldLimit &&
      !this.intimationDatetoerror &&
      !this.intimationDatefromerror &&
      !this.lossDatetoerror &&
      !this.lossDatefromerror
    );
  }

  checkDateValidations(): void {
    if (this.policyIssueDateFrom && this.policyIssueDateTo && this.policyIssueDateTo < this.policyIssueDateFrom) {
      this.intimationDatetoerror = true;
    }
    if (this.expiryDateFrom && this.expiryDateTo && this.expiryDateTo < this.expiryDateFrom) {
      this.lossDatetoerror = true;
    }
    if (!this.policyIssueDateFrom && this.policyIssueDateTo) {
      this.intimationDatefromerror = true;
    }
    if (this.policyIssueDateFrom && !this.policyIssueDateTo) {
      this.intimationDatetoerror = true;
    }
    if (!this.expiryDateFrom && this.expiryDateTo) {
      this.lossDatefromerror = true;
    }
    if (this.expiryDateFrom && !this.expiryDateTo) {
      this.lossDatetoerror = true;
    }
  }

  clearFilter(): void {
    this.isClearClicked = true;
    this.previousFilterState = {
      policyIssueDateFrom: this.policyIssueDateFrom,
      policyIssueDateTo: this.policyIssueDateTo,
      expiryDateFrom: this.expiryDateFrom,
      expiryDateTo: this.expiryDateTo,
      locationCity: this.locationCity,
      locationState: this.locationState,
      claimaintName: this.claimaintName,
      activeFilters: [...this.activeFilters],
      isfilterApplied: false
    };
    this.activeFilterbuttons = [];
    this.activeFilters.clear();
    this.policyIssueDateFrom = '';
    this.policyIssueDateTo = '';
    this.expiryDateFrom = '';
    this.expiryDateTo = '';
    this.claimaintName = '';
    this.locationCity = '';
    this.locationState = '';
    this.atleastOneField = false;
    this.fieldLimit = false;
    this.intimationDatetoerror = false;
    this.intimationDatefromerror = false;
    this.lossDatetoerror = false;
    this.lossDatefromerror = false;
    this.isFiltered = false;
    this.noclaimFound = false;
    this.noPagination = false;
  }

  resetFilter(): void {
    if (this.isFilterApplied && this.previousFilterState) {
      this.isClearClicked = true;
      this.policyIssueDateFrom = this.previousFilterState.policyIssueDateFrom || this.policyIssueDateFrom;
      this.policyIssueDateTo = this.previousFilterState.policyIssueDateTo || this.policyIssueDateTo;
      this.expiryDateFrom = this.previousFilterState.expiryDateFrom || this.expiryDateFrom;
      this.expiryDateTo = this.previousFilterState.expiryDateTo || this.expiryDateTo;
      this.locationCity = this.previousFilterState.locationCity || this.locationCity;
      this.locationState = this.previousFilterState.locationState || this.locationState;
      this.claimaintName = this.previousFilterState.claimaintName || this.claimaintName;
      this.activeFilters = this.previousFilterState.activeFilters
        ? new Set(this.previousFilterState.activeFilters)
        : this.activeFilters;
    }
    this.filterModalOpen = false;
    this.closeModalBtn?.nativeElement?.click();
  }

  applyAllFilters(showToast: boolean = false): void {
    let data = [...this.allClaimsData];
    const search = this.searchTerm?.trim().toLowerCase();

    if (search) {
      data = data.filter((x) =>
        (x.claim_id || '').toLowerCase().includes(search) ||
        (x.policy_number || '').toLowerCase().includes(search) ||
        (x.caller_name || '').toLowerCase().includes(search)
      );
    }

    if (this.selectedDate) {
      data = data.filter((x) => this.toDateOnly(x.intimation_date) === this.selectedDate);
    }

    const statuses = [...this.activeFilters].map((f) => f.toLowerCase());
    if (statuses.length > 0) {
      data = data.filter((x) =>
        statuses.includes((x.claim_status || x.processing_status || '').toLowerCase())
      );
    }

    if (this.policyIssueDateFrom || this.policyIssueDateTo) {
      const from = this.policyIssueDateFrom ? new Date(this.policyIssueDateFrom) : null;
      const to = this.policyIssueDateTo ? new Date(this.policyIssueDateTo) : null;
      if (to) {
        to.setHours(23, 59, 59, 999);
      }
      data = data.filter((x) => {
        const d = this.toDate(x.intimation_date);
        if (!d) {
          return false;
        }
        if (from && d < from) {
          return false;
        }
        if (to && d > to) {
          return false;
        }
        return true;
      });
    }

    if (this.expiryDateFrom || this.expiryDateTo) {
      const from = this.expiryDateFrom ? new Date(this.expiryDateFrom) : null;
      const to = this.expiryDateTo ? new Date(this.expiryDateTo) : null;
      if (to) {
        to.setHours(23, 59, 59, 999);
      }
      data = data.filter((x) => {
        const d = this.toDate(x.loss_date);
        if (!d) {
          return false;
        }
        if (from && d < from) {
          return false;
        }
        if (to && d > to) {
          return false;
        }
        return true;
      });
    }

    if (this.locationCity?.trim()) {
      const city = this.locationCity.toLowerCase();
      data = data.filter((x) => (x.loss_city || '').toLowerCase().includes(city));
    }
    if (this.locationState?.trim()) {
      const state = this.locationState.toLowerCase();
      data = data.filter((x) => (x.loss_state || '').toLowerCase().includes(state));
    }
    if (this.claimaintName?.trim()) {
      const name = this.claimaintName.toLowerCase();
      data = data.filter((x) => (x.caller_name || '').toLowerCase().includes(name));
    }

    const anyFilterActive =
      !!search ||
      !!this.selectedDate ||
      this.activeFilters.size > 0 ||
      !!this.policyIssueDateFrom ||
      !!this.policyIssueDateTo ||
      !!this.expiryDateFrom ||
      !!this.expiryDateTo ||
      !!this.locationCity ||
      !!this.locationState ||
      !!this.claimaintName;

    this.filterBaseData = data;
    this.isFiltered = anyFilterActive;
    this.isFilterApplied = anyFilterActive;
    this.currentPage = 1;
    this.totalCount = data.length;
    this.totalPages = Math.ceil(this.totalCount / this.pageSize);
    this.updatePageData();
    this.noclaimFound = data.length === 0;
    this.noPagination = data.length === 0;

    if (showToast) {
      this.toastr.success('Filter Applied successfully', '', { timeOut: 3000 });
    }
  }

  updatePageData(): void {
    const data = this.isFiltered ? this.filterBaseData : this.allClaimsData;
    const start = (this.currentPage - 1) * this.pageSize;
    const end = start + this.pageSize;
    this.UserSearchData = data.slice(start, end);
    this.totalCount = data.length;
    this.totalPages = Math.ceil(this.totalCount / this.pageSize);
    this.noclaimFound = data.length === 0;
    this.noPagination = data.length === 0;
  }

  goToPage(page: number): void {
    this.currentPage = page;
    this.updatePageData();
  }

  firstPage(): void {
    this.currentPage = 1;
    this.updatePageData();
  }

  lastPage(): void {
    this.currentPage = this.totalPages;
    this.updatePageData();
  }

  nextPage(): void {
    if (this.currentPage < this.totalPages) {
      this.currentPage++;
      this.updatePageData();
    }
  }

  previousPage(): void {
    if (this.currentPage > 1) {
      this.currentPage--;
      this.updatePageData();
    }
  }

  sort(column: string): void {
    if (this.sortColumn === column) {
      this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortColumn = column;
      this.sortDirection = 'asc';
    }
    this.sortData();
  }

  sortData(): void {
    const source = this.isFiltered ? this.filterBaseData : this.allClaimsData;
    source.sort((a: any, b: any) => {
      let valA = a[this.sortColumn];
      let valB = b[this.sortColumn];
      if (typeof valA === 'string') {
        valA = valA.toLowerCase();
      }
      if (typeof valB === 'string') {
        valB = valB.toLowerCase();
      }
      if (valA > valB) {
        return this.sortDirection === 'asc' ? 1 : -1;
      }
      if (valA < valB) {
        return this.sortDirection === 'asc' ? -1 : 1;
      }
      return 0;
    });
    this.updatePageData();
  }

  onExport(): void {
    const dataToExport = this.isFiltered ? this.filterBaseData : this.allClaimsData;
    if (!dataToExport || dataToExport.length === 0) {
      this.toastr.warning('No data available to export');
      return;
    }

    const exportData = dataToExport.map((claim) => ({
      'Claim ID': claim.claim_id || '',
      'Claim Status': claim.claim_status || '',
      'Policy Number': claim.policy_number || '',
      'Claimant Name': claim.caller_name || '',
      'Consignee Name': claim.consignee_name || '',
      'Intimation Date': this.datePipe.transform(claim.intimation_date, 'dd-MMM-yyyy') || '',
      'Loss Date': this.datePipe.transform(claim.loss_date, 'dd-MMM-yyyy') || '',
      'Claim Amount': claim.claim_amount || '',
      'Nature of Loss': claim.nature_of_loss || '',
      City: claim.loss_city || '',
      State: claim.loss_state || '',
      Pincode: claim.loss_pincode ?? '',
      Product: claim.cover_name || '',
      'Processing Status': claim.processing_status || '',
      'File Name': claim.file_name || '',
      'Excel Row': claim.excel_row_number ?? ''
    }));

    const ws: XLSX.WorkSheet = XLSX.utils.json_to_sheet(exportData);
    const wb: XLSX.WorkBook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Claims');
    XLSX.writeFile(wb, 'BulkClaimsReport.xlsx');
    this.toastr.success('Data Exported successfully.');
  }

  openClaimDetails(record: bulk_claim_details): void {
    this.selectedClaim = record;
  }

  closeDetails(): void {
    this.selectedClaim = null;
  }

  navigateToMyClaims(): void {
    const isFigmaDashboard = localStorage.getItem('isFigmaDasboard');
    if (isFigmaDashboard === 'true') {
      this.router.navigate(['/home/MyDashboard']);
    } else {
      this.router.navigate(['/home/MyclaimsDashboard']);
    }
  }

  onFromDateChange(): void {
    if (this.policyIssueDateTo && this.policyIssueDateTo < this.policyIssueDateFrom) {
      this.policyIssueDateTo = '';
    }
  }

  onLossFromDateChange(): void {
    if (this.expiryDateTo && this.expiryDateTo < this.expiryDateFrom) {
      this.expiryDateTo = '';
    }
  }

  validateFromDate(): void {
    if (this.policyIssueDateFrom > this.today) {
      this.policyIssueDateFrom = this.today;
    }
    this.onFromDateChange();
  }

  validateToDate(): void {
    if (this.policyIssueDateTo > this.today) {
      this.policyIssueDateTo = this.today;
    }
    if (this.policyIssueDateFrom && this.policyIssueDateTo < this.policyIssueDateFrom) {
      this.policyIssueDateTo = '';
    }
  }

  getToDateMax(): string {
    return this.today;
  }

  getToLossDateMax(): string {
    return this.today;
  }

  cleanAlphabets(event: any): string {
    let value = event.target.value;
    value = value.replace(/[^a-zA-Z ]/g, '');
    event.target.value = value;
    return value;
  }

  private toDateOnly(value: string | Date | null | undefined): string | null {
    if (!value) {
      return null;
    }
    if (value instanceof Date) {
      return value.toISOString().split('T')[0];
    }
    return String(value).split('T')[0];
  }

  private toDate(value: string | Date | null | undefined): Date | null {
    const day = this.toDateOnly(value);
    if (!day) {
      return null;
    }
    const parsed = new Date(day);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
}
