import React, { useState } from "react";
const money = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    n,
  );
export function FinancePlanningControls({ growth }: { growth: boolean }) {
  const [funds, setFunds] = useState(""),
    [goal, setGoal] = useState(""),
    [monthly, setMonthly] = useState("");
  const amount =
      funds.trim() !== "" && Number.isFinite(Number(funds))
        ? Number(funds)
        : null,
    target =
      goal.trim() !== "" && Number.isFinite(Number(goal)) ? Number(goal) : null,
    burn =
      monthly.trim() !== "" && Number.isFinite(Number(monthly))
        ? Number(monthly)
        : null;
  const valid = amount !== null && target !== null && amount >= 0 && target > 0;
  return (
    <div className="finance-plan">
      <p className="finance-scenario-label">
        Your scenario / inputs are not saved
      </p>
      <div className="finance-plan-inputs">
        <label>
          {growth ? "Funds allocated ($)" : "Reserves you've confirmed ($)"}
          <input
            type="number"
            min="0"
            value={funds}
            onChange={(e) => setFunds(e.target.value)}
          />
        </label>
        <label>
          {growth ? "Proposed investment ($)" : "Your reserve target ($)"}
          <input
            type="number"
            min="0"
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
          />
        </label>
        {!growth && (
          <label>
            Monthly essential spending ($)
            <input
              type="number"
              min="0"
              value={monthly}
              onChange={(e) => setMonthly(e.target.value)}
            />
          </label>
        )}
      </div>
      {valid ? (
        <>
          <div
            className="finance-plan-track"
            role="meter"
            aria-label={
              growth ? "Investment coverage" : "Scenario reserve progress"
            }
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.min(100, (amount / target) * 100)}
          >
            <span
              style={{ width: `${Math.min(100, (amount / target) * 100)}%` }}
            />
          </div>
          <p aria-live="polite">
            {growth
              ? `Scenario funds after investment: ${money(amount - target)}. This excludes taxes, financing, operating costs and future receipts.`
              : `Scenario progress: ${Math.round((amount / target) * 100)}% of your target.${burn !== null && burn > 0 ? ` Scenario runway: ${(amount / burn).toFixed(1)} months at the spending you entered.` : " Enter monthly spending to model runway."}`}
          </p>
        </>
      ) : (
        <p>
          Enter the amounts you want to compare. Finn will not assume a reserve
          balance or a safe spending limit.
        </p>
      )}
    </div>
  );
}
