# Bulk Claim List (Angular 18)

Drop these three files into your existing claims Angular app, next to `claim-list`:

- `src/app/bulk-claim-list/bulk-claim-list.component.ts`
- `src/app/bulk-claim-list/bulk-claim-list.component.html`
- `src/app/bulk-claim-list/bulk-claim-list.component.scss`

## Wire into your app (same as ClaimList)

1. Declare `BulkClaimListComponent` in the same module as `ClaimListComponent`.
2. Add a route, for example:

```ts
{ path: 'home/BulkClaimList', component: BulkClaimListComponent }
```

3. Add this method to `ClaimsServiceService` (same pattern as your other claim APIs):

```ts
getBulkClaimDetails(userId: string) {
  return this.http.get(`${this.apiUrl}/GetBulkClaimDetails/${userId}`);
}
```

Adjust the URL prefix to match your existing `apiUrl`.

The screen loads **all** rows from `GET GetBulkClaimDetails/{userId}` once. Search, date, status filter, sort, pagination, and Excel export run in the frontend only.
