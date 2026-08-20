using ClaimsApi.Services;
using Microsoft.AspNetCore.Mvc;

namespace ClaimsApi.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ClaimManagementController : ControllerBase
{
    private readonly IBulkClaimService _claimManagementTransformation;
    private readonly ILogger<ClaimManagementController> _logger;

    public ClaimManagementController(
        IBulkClaimService claimManagementTransformation,
        ILogger<ClaimManagementController> logger)
    {
        _claimManagementTransformation = claimManagementTransformation;
        _logger = logger;
    }

    /// <summary>
    /// Returns every bulk claim row for the given user.
    /// Filtering, sorting, pagination, and export are handled by the frontend.
    /// </summary>
    [HttpGet("GetBulkClaimDetails/{userId}")]
    public async Task<IActionResult> GetBulkClaimDetails(string userId)
    {
        try
        {
            var bulkclaimDetails = await _claimManagementTransformation.GetBulkClaimDetails(userId);
            return Ok(bulkclaimDetails);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "GetBulkClaimDetails failed.");
            throw;
        }
    }
}
