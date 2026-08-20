using ClaimsApi.Data;
using ClaimsApi.Models;
using Dapper;
using Npgsql;

namespace ClaimsApi.Services;

public class BulkClaimService : IBulkClaimService
{
    private const string SelectSql = """
        SELECT id, claim_id, claim_status, policy_number, intimation_date, loss_date,
               loss_time, nature_of_loss, caller_name, consignee_name, contact_number,
               invoice_number, loss_location, loss_city, loss_state, loss_pincode,
               notified_by, claim_amount, remarks, nol_code, transit_inception_date,
               details_of_loss, accidental_details, contact_details_driver,
               contact_person_email, caller_type, agent_broker_name, agent_broker_email,
               agent_broker_contactno, cover_name, location_id,
               alternative_customer_contactno, processing_status, processing_remarks,
               file_name, excel_row_number, user_id, role_id, created_date, created_by,
               updated_date, updated_by
        FROM public.bulk_claim_details
        WHERE user_id::text = @UserId
        ORDER BY created_date DESC NULLS LAST, id DESC
        """;

    private readonly IConfiguration _configuration;
    private readonly ILogger<BulkClaimService> _logger;

    public BulkClaimService(IConfiguration configuration, ILogger<BulkClaimService> logger)
    {
        _configuration = configuration;
        _logger = logger;
        DefaultTypeMap.MatchNamesWithUnderscores = true;
    }

    public async Task<IReadOnlyList<BulkClaimDetail>> GetBulkClaimDetails(string userId)
    {
        var connectionString = _configuration.GetConnectionString("Postgres");

        if (!string.IsNullOrWhiteSpace(connectionString))
        {
            try
            {
                await using var connection = new NpgsqlConnection(connectionString);
                var rows = await connection.QueryAsync<BulkClaimDetail>(SelectSql, new { UserId = userId });
                return rows.AsList();
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "GetBulkClaimDetails database query failed for user {UserId}. Falling back to seed data.", userId);
            }
        }
        else
        {
            _logger.LogWarning("Postgres connection string is empty. Returning seed bulk claim data.");
        }

        return BulkClaimSeed.Records
            .Where(x => string.Equals(x.UserId, userId, StringComparison.OrdinalIgnoreCase))
            .OrderByDescending(x => x.CreatedDate)
            .ThenByDescending(x => x.Id)
            .ToList();
    }
}
