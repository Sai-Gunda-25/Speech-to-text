using ClaimsApi.Models;

namespace ClaimsApi.Services;

public interface IBulkClaimService
{
    Task<IReadOnlyList<BulkClaimDetail>> GetBulkClaimDetails(string userId);
}
