using ClaimsApi.Models;

namespace ClaimsApi.Data;

/// <summary>
/// Demo rows used when PostgreSQL is not configured, so the list screen can run locally.
/// </summary>
public static class BulkClaimSeed
{
    public static IReadOnlyList<BulkClaimDetail> Records { get; } = Build();

    private static IReadOnlyList<BulkClaimDetail> Build()
    {
        var today = DateTime.UtcNow.Date;
        string[] statuses =
        [
            "Claim Notified",
            "Claim Registered",
            "Surveyor Assigned",
            "Claim Under Process",
            "Claim Approved",
            "Claim Rejected",
            "Claim Closed",
            "Claim Cancelled"
        ];

        string[] cities = ["Mumbai", "Chennai", "Bengaluru", "Hyderabad", "Pune", "Delhi", "Kolkata", "Ahmedabad"];
        string[] states = ["Maharashtra", "Tamil Nadu", "Karnataka", "Telangana", "Maharashtra", "Delhi", "West Bengal", "Gujarat"];
        string[] names = ["Mobis India Ltd.", "Kobis India Ltd.", "Apex Logistics", "Northwind Traders", "Contoso Marine", "Fabrikam Transit", "Wide World Importers", "Litware Shipping"];
        string[] products = ["Marine Cargo", "Motor OD", "Fire", "MOP", "GPA"];

        var list = new List<BulkClaimDetail>(24);
        for (var i = 1; i <= 24; i++)
        {
            var status = statuses[(i - 1) % statuses.Length];
            var cityIdx = (i - 1) % cities.Length;
            var loss = today.AddDays(-40 + i * 1.5);
            var intimated = loss.AddDays(1 + (i % 4));

            list.Add(new BulkClaimDetail
            {
                Id = i,
                ClaimId = $"C{3656292774902300 + i}",
                ClaimStatus = status,
                PolicyNumber = $"POL{10000000 + i:D8}00",
                IntimationDate = intimated,
                LossDate = loss,
                LossTime = $"{8 + (i % 10):00}:{(i * 7) % 60:00}",
                NatureOfLoss = i % 2 == 0 ? "Transit damage" : "Accident during unloading",
                CallerName = names[(i - 1) % names.Length],
                ConsigneeName = names[(i) % names.Length],
                ContactNumber = $"987650{i:D4}",
                InvoiceNumber = $"INV-2026-{i:D4}",
                LossLocation = $"{cities[cityIdx]} Port Warehouse {i}",
                LossCity = cities[cityIdx],
                LossState = states[cityIdx],
                LossPincode = $"{400000 + i}",
                NotifiedBy = i % 3 == 0 ? "Broker" : "Insured",
                ClaimAmount = 25000 + i * 1750,
                Remarks = "Uploaded via bulk Excel",
                NolCode = $"NOL-{i:D3}",
                TransitInceptionDate = loss.AddDays(-12),
                DetailsOfLoss = "Goods damaged during transit. Inspection pending.",
                AccidentalDetails = i % 2 == 0 ? "Vehicle collision on NH-48" : "Handling damage at godown",
                ContactDetailsDriver = $"Driver {i}",
                ContactPersonEmail = $"claims.user{i}@example.com",
                CallerType = i % 2 == 0 ? "Insured" : "Broker",
                AgentBrokerName = i % 2 == 0 ? "ABC Brokers" : "XYZ Agency",
                AgentBrokerEmail = "broker@example.com",
                AgentBrokerContactno = "022-40001234",
                CoverName = products[(i - 1) % products.Length],
                LocationId = $"LOC-{100 + i}",
                AlternativeCustomerContactno = $"912340{i:D4}",
                ProcessingStatus = status.Contains("Cancelled") || status.Contains("Rejected") ? "Failed" : "Processed",
                ProcessingRemarks = "Row parsed from Excel upload",
                FileName = i <= 12 ? "BulkClaims_Aug.xlsx" : "BulkClaims_Jul.xlsx",
                ExcelRowNumber = i,
                UserId = i <= 20 ? "1" : "2",
                RoleId = 2,
                CreatedDate = intimated,
                CreatedBy = "bulk-upload",
                UpdatedDate = intimated.AddHours(2),
                UpdatedBy = "system"
            });
        }

        return list;
    }
}
