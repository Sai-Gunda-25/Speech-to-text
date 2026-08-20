namespace ClaimsApi.Models;

/// <summary>
/// Row from public.bulk_claim_details. Serialized as snake_case to match the table.
/// </summary>
public class BulkClaimDetail
{
    public long Id { get; set; }
    public string? ClaimId { get; set; }
    public string? ClaimStatus { get; set; }
    public string? PolicyNumber { get; set; }
    public DateTime? IntimationDate { get; set; }
    public DateTime? LossDate { get; set; }
    public string? LossTime { get; set; }
    public string? NatureOfLoss { get; set; }
    public string? CallerName { get; set; }
    public string? ConsigneeName { get; set; }
    public string? ContactNumber { get; set; }
    public string? InvoiceNumber { get; set; }
    public string? LossLocation { get; set; }
    public string? LossCity { get; set; }
    public string? LossState { get; set; }
    public string? LossPincode { get; set; }
    public string? NotifiedBy { get; set; }
    public decimal? ClaimAmount { get; set; }
    public string? Remarks { get; set; }
    public string? NolCode { get; set; }
    public DateTime? TransitInceptionDate { get; set; }
    public string? DetailsOfLoss { get; set; }
    public string? AccidentalDetails { get; set; }
    public string? ContactDetailsDriver { get; set; }
    public string? ContactPersonEmail { get; set; }
    public string? CallerType { get; set; }
    public string? AgentBrokerName { get; set; }
    public string? AgentBrokerEmail { get; set; }
    public string? AgentBrokerContactno { get; set; }
    public string? CoverName { get; set; }
    public string? LocationId { get; set; }
    public string? AlternativeCustomerContactno { get; set; }
    public string? ProcessingStatus { get; set; }
    public string? ProcessingRemarks { get; set; }
    public string? FileName { get; set; }
    public int? ExcelRowNumber { get; set; }
    public string? UserId { get; set; }
    public int? RoleId { get; set; }
    public DateTime? CreatedDate { get; set; }
    public string? CreatedBy { get; set; }
    public DateTime? UpdatedDate { get; set; }
    public string? UpdatedBy { get; set; }
}
