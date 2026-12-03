# Demo Capital Ridge Construction | as of 2026-12-01T08:00:00-05:00 | revision 1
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
    "loadedRateUsd": "$45",
    "potentialIdleCostCents": 180000,
    "potentialIdleCostUsd": "$1,800",
    "existingOrderCents": 425000,
    "existingOrderUsd": "$4,250",
    "alternativeQuoteId": "Q-01",
    "alternativePremiumCents": 23000,
    "alternativePremiumUsd": "$230",
    "netPotentialAvoidedCostCents": 157000,
    "netPotentialAvoidedCostUsd": "$1,570",
    "assumptions": [
      "Original order can be cancelled with no fee",
      "The other supplier has the right material and can deliver before installation",
      "Otherwise all five workers get paid to wait for eight hours",
      "No additional freight or rental changes",
      "No other schedule constraints change"
    ],
    "baselineEacCents": 15000000,
    "baselineEacUsd": "$150,000",
    "delayNoMitigationEacCents": 15180000,
    "delayNoMitigationEacUsd": "$151,800",
    "replacementEacCents": 15023000,
    "replacementEacUsd": "$150,230",
    "baselineProfitCents": 3000000,
    "baselineProfitUsd": "$30,000",
    "delayProfitCents": 2820000,
    "delayProfitUsd": "$28,200",
    "replacementProfitCents": 2977000,
    "replacementProfitUsd": "$29,770",
    "recommendation": "Confirm stock, the right material, the delivery date, cancellation terms and the owner's OK before suggesting a supplier switch."
  }
}
