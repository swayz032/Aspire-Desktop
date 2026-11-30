# Synthetic Capital Ridge Construction | as of 2026-12-01T08:00:00-05:00 | revision 1
Fictional local demo; no actual customer/supplier facts. Current fixture lookup takes precedence.

{
  "crews": [
    {
      "id": "C-01",
      "name": "Crew A · Roofing",
      "headcount": 4,
      "loadedHourlyRatePerWorkerCents": 4500,
      "loadedHourlyRatePerWorkerUsd": "$45",
      "skills": [
        "shingles"
      ]
    },
    {
      "id": "C-02",
      "name": "Crew B · Commercial",
      "headcount": 4,
      "loadedHourlyRatePerWorkerCents": 5000,
      "loadedHourlyRatePerWorkerUsd": "$50",
      "skills": [
        "membrane",
        "deck"
      ]
    },
    {
      "id": "C-03",
      "name": "Crew C · Warehouse",
      "headcount": 5,
      "loadedHourlyRatePerWorkerCents": 4500,
      "loadedHourlyRatePerWorkerUsd": "$45",
      "skills": [
        "membrane"
      ]
    },
    {
      "id": "C-04",
      "name": "Crew D · Exteriors",
      "headcount": 3,
      "loadedHourlyRatePerWorkerCents": 4200,
      "loadedHourlyRatePerWorkerUsd": "$42",
      "skills": [
        "siding",
        "trim"
      ]
    }
  ],
  "schedule": [
    {
      "id": "S-01",
      "projectId": "P-01",
      "crewId": "C-01",
      "task": "Shingle installation",
      "start": "2026-12-01T08:00:00-05:00",
      "end": "2026-12-01T16:00:00-05:00",
      "status": "in_progress",
      "dependsOn": []
    },
    {
      "id": "S-02",
      "projectId": "P-02",
      "crewId": "C-02",
      "task": "Deck preparation",
      "start": "2026-12-02T08:00:00-05:00",
      "end": "2026-12-02T16:00:00-05:00",
      "status": "scheduled",
      "dependsOn": []
    },
    {
      "id": "S-03",
      "projectId": "P-03",
      "crewId": "C-03",
      "task": "Roof membrane installation",
      "start": "2026-12-03T08:00:00-05:00",
      "end": "2026-12-03T16:00:00-05:00",
      "status": "at_risk",
      "dependsOn": [
        "O-03"
      ]
    },
    {
      "id": "S-04",
      "projectId": "P-04",
      "crewId": "C-04",
      "task": "Trim and siding preparation",
      "start": "2026-12-02T08:00:00-05:00",
      "end": "2026-12-02T16:00:00-05:00",
      "status": "scheduled",
      "dependsOn": []
    },
    {
      "id": "S-05",
      "projectId": "P-05",
      "crewId": null,
      "task": "Mobilization",
      "start": "2026-12-07T08:00:00-05:00",
      "end": "2026-12-07T16:00:00-05:00",
      "status": "needs_assignment",
      "dependsOn": []
    },
    {
      "id": "S-06",
      "projectId": "P-01",
      "crewId": "C-01",
      "task": "Final inspection",
      "start": "2026-12-04T09:00:00-05:00",
      "end": "2026-12-04T11:00:00-05:00",
      "status": "scheduled",
      "dependsOn": [
        "S-01"
      ]
    }
  ],
  "equipment": [
    {
      "id": "EQ-01",
      "name": "Work truck A",
      "projectId": "P-01",
      "crewId": "C-01",
      "state": "assigned"
    },
    {
      "id": "EQ-02",
      "name": "Membrane welder",
      "projectId": "P-03",
      "crewId": "C-03",
      "state": "reserved"
    },
    {
      "id": "EQ-03",
      "name": "Scissor lift rental",
      "projectId": "P-03",
      "crewId": "C-03",
      "state": "reserved"
    },
    {
      "id": "EQ-04",
      "name": "Work truck D",
      "projectId": "P-04",
      "crewId": "C-04",
      "state": "assigned"
    }
  ]
}
