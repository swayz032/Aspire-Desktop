# Demo Capital Ridge Construction | as of 2026-12-01T08:00:00-05:00 | revision 1
Fictional local demo; no actual customer/supplier facts. Current fixture lookup takes precedence.

{
  "orders": [
    {
      "id": "O-03",
      "projectId": "P-03",
      "supplierId": "V-01",
      "material": "Roofing membrane package",
      "quantity": 1,
      "unit": "package",
      "committedPriceCents": 425000,
      "committedPriceUsd": "$4,250",
      "plannedDelivery": "2026-12-02T15:00:00-05:00",
      "reportedDelivery": "2026-12-04T15:00:00-05:00",
      "status": "delayed",
      "evidenceId": "E-07",
      "isIncludedInBudgetCommitment": true
    },
    {
      "id": "O-01",
      "projectId": "P-01",
      "supplierId": "V-02",
      "material": "Shingles and underlayment",
      "quantity": 1,
      "unit": "package",
      "committedPriceCents": 640000,
      "committedPriceUsd": "$6,400",
      "plannedDelivery": "2026-11-30T15:00:00-05:00",
      "reportedDelivery": "2026-11-30T15:00:00-05:00",
      "status": "delivered",
      "evidenceId": "E-01",
      "isIncludedInBudgetCommitment": false
    }
  ],
  "quotes": [
    {
      "id": "Q-01",
      "supplierId": "V-02",
      "projectId": "P-03",
      "material": "Roofing membrane package",
      "priceCents": 448000,
      "priceUsd": "$4,480",
      "estimatedDelivery": "2026-12-02T15:00:00-05:00",
      "availability": "unconfirmed",
      "specMatch": "requires_confirmation",
      "source": "demo research response",
      "evidenceId": "E-08"
    },
    {
      "id": "Q-02",
      "supplierId": "V-03",
      "projectId": "P-03",
      "material": "Roofing membrane package",
      "priceCents": 389000,
      "priceUsd": "$3,890",
      "estimatedDelivery": "2026-12-05T15:00:00-05:00",
      "availability": "unconfirmed",
      "specMatch": "requires_confirmation",
      "source": "demo research response",
      "evidenceId": "E-09"
    }
  ],
  "evidence": [
    {
      "id": "E-01",
      "type": "fixture_field_report",
      "asOf": "2026-12-01T08:00:00-05:00",
      "subjectId": "P-01",
      "truth": "synthetic",
      "claim": "Shingle installation"
    },
    {
      "id": "E-02",
      "type": "fixture_field_report",
      "asOf": "2026-12-01T08:00:00-05:00",
      "subjectId": "P-02",
      "truth": "synthetic",
      "claim": "Deck preparation"
    },
    {
      "id": "E-03",
      "type": "fixture_field_report",
      "asOf": "2026-12-01T08:00:00-05:00",
      "subjectId": "P-03",
      "truth": "synthetic",
      "claim": "Waiting for roofing materials"
    },
    {
      "id": "E-04",
      "type": "fixture_field_report",
      "asOf": "2026-12-01T08:00:00-05:00",
      "subjectId": "P-04",
      "truth": "synthetic",
      "claim": "Trim preparation"
    },
    {
      "id": "E-05",
      "type": "fixture_field_report",
      "asOf": "2026-12-01T08:00:00-05:00",
      "subjectId": "P-05",
      "truth": "synthetic",
      "claim": "Site setup planned"
    },
    {
      "id": "E-06",
      "type": "fixture_field_report",
      "asOf": "2026-12-01T08:00:00-05:00",
      "subjectId": "P-06",
      "truth": "synthetic",
      "claim": "Final inspection complete"
    },
    {
      "id": "E-07",
      "type": "fixture_supplier_update",
      "asOf": "2026-12-01T08:00:00-05:00",
      "subjectId": "O-03",
      "truth": "synthetic",
      "claim": "Delivery date moved from Dec 2 to Dec 4."
    },
    {
      "id": "E-08",
      "type": "fixture_quote",
      "asOf": "2026-12-01T08:00:00-05:00",
      "subjectId": "Q-01",
      "truth": "synthetic",
      "claim": "Could arrive Dec 2. Price, stock and the right material are not confirmed yet."
    },
    {
      "id": "E-09",
      "type": "fixture_quote",
      "asOf": "2026-12-01T08:00:00-05:00",
      "subjectId": "Q-02",
      "truth": "synthetic",
      "claim": "Could arrive Dec 5. Price, stock and the right material are not confirmed yet."
    }
  ]
}
