# Claims API (ASP.NET Core)

Bulk claim details API used by the **Bulk Claim List** screen.

Filtering, pagination, sorting, and Excel export all happen in the frontend.
This API only returns the full dataset for a user.

## Endpoint

```
GET /api/ClaimManagement/GetBulkClaimDetails/{userId}
```

Reads from PostgreSQL:

```sql
SELECT id, claim_id, claim_status, policy_number, intimation_date, loss_date, ...
FROM public.bulk_claim_details
WHERE user_id::text = @UserId
```

If `ConnectionStrings:Postgres` is empty (or the query fails), seed data is returned so the UI can run locally. Seed user id is `1`.

## Run

```bash
cd claims-api
dotnet restore
dotnet run
```

Swagger: [http://localhost:5288/swagger](http://localhost:5288/swagger)

## Production database

Set the connection string:

```json
"ConnectionStrings": {
  "Postgres": "Host=localhost;Port=5432;Database=claims;Username=postgres;Password=***"
}
```

Or environment variable:

```bash
export ConnectionStrings__Postgres="Host=...;Database=...;Username=...;Password=..."
```
