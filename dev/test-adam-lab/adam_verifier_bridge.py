"""Read-only bridge to Adam's production verifier (backend services/adam/verifier.py :: verify_records).

Wraps the existing pure function — no copy, no network, no writes. Run with an isolated interpreter:
    python -I adam_verifier_bridge.py <backend_orchestrator_src>  < request.json
Request:  {"cases": [{"id": str, "records": [...], "providers": [str], "required": [str]}]}
Response: {"<id>": {"status", "confidence_score", "conflict_count", "conflicts": [{"field", "values"}], "missing_fields"}}
"""
import json
import sys


def main() -> int:
    src = sys.argv[1]
    sys.path.insert(0, src)
    from aspire_orchestrator.services.adam.schemas.business_record import SourceAttribution
    from aspire_orchestrator.services.adam.verifier import verify_records

    request = json.load(sys.stdin)
    out = {}
    for case in request["cases"]:
        report = verify_records(
            records=case["records"],
            sources=[SourceAttribution(provider=p) for p in case["providers"]],
            required_fields=case.get("required") or [],
        )
        out[case["id"]] = {
            "status": report.status,
            "confidence_score": report.confidence_score,
            "conflict_count": report.conflict_count,
            "conflicts": [{"field": c.field_name, "values": c.values} for c in report.conflicts],
            "missing_fields": list(report.missing_fields),
        }
    json.dump(out, sys.stdout)
    return 0


if __name__ == "__main__":
    sys.exit(main())
