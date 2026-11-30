# Synthetic Capital Ridge Construction | as of 2026-12-01T08:00:00-05:00 | revision 1
Fictional local demo; no actual customer/supplier facts. Current fixture lookup takes precedence.

{
  "suppliers": [
    {
      "id": "V-01",
      "name": "Capital Roofing Supply (demo)",
      "isFictionalSupplier": true
    },
    {
      "id": "V-02",
      "name": "Gulf Materials (demo)",
      "isFictionalSupplier": true
    },
    {
      "id": "V-03",
      "name": "Pine Belt Building Supply (demo)",
      "isFictionalSupplier": true
    }
  ],
  "delayScenario": {
    "id": "SC-01",
    "projectId": "P-03",
    "orderId": "O-03",
    "scheduleId": "S-03",
    "crewId": "C-03",
    "affectedWorkers": 5,
    "affectedHoursPerWorker": 8,
    "loadedRateCents": 4500,
    "potentialIdleCostCents": 180000,
    "existingOrderCents": 425000,
    "alternativeQuoteId": "Q-01",
    "alternativePremiumCents": 23000,
    "netPotentialAvoidedCostCents": 157000,
    "assumptions": [
      "Original order can be cancelled with no fee",
      "Replacement is specification compliant and available before installation",
      "All five workers would otherwise be idle for eight hours",
      "No additional freight or rental changes",
      "No other schedule constraints change"
    ],
    "baselineEacCents": 15000000,
    "delayNoMitigationEacCents": 15180000,
    "replacementEacCents": 15023000,
    "baselineProfitCents": 3000000,
    "delayProfitCents": 2820000,
    "replacementProfitCents": 2977000,
    "recommendation": "Verify stock, specification, delivery, cancellation terms and owner authorization before proposing supplier change."
  }
}
