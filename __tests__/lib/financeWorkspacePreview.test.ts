import { createFinanceWorkspacePreview } from "../../components/finance/storytelling/financeWorkspacePreview";
import { activityForTab } from "../../components/finance/storytelling/financeWorkspaceData";
describe("explicit task-only preview", () => {
  it("labels all examples and includes specific, distinct work in all three tabs", () => {
    const sources = createFinanceWorkspacePreview(
      new Date("2026-11-16T18:00:00Z"),
    );
    expect(sources.mode).toBe("preview");
    expect(sources.activity).toHaveLength(12);
    expect(new Set(sources.activity.map((x) => x.title)).size).toBe(12);
    expect(
      sources.activity.every(
        (x) =>
          x.demo === true &&
          x.id.startsWith("preview-") &&
          x.artifactUrl === null,
      ),
    ).toBe(true);
    expect(activityForTab(sources.activity, "completed")).toHaveLength(5);
    expect(activityForTab(sources.activity, "progress")).toHaveLength(3);
    expect(activityForTab(sources.activity, "attention")).toHaveLength(4);
  });
  it("contains real product agent identities without claiming a live workflow or requiring provider data", () => {
    const s = createFinanceWorkspacePreview();
    expect(s.events).toEqual([]);
    expect(s.activityError).toBeNull();
    expect(
      s.activity.some(
        (x) => x.agents.includes("finn") && x.agents.includes("eli"),
      ),
    ).toBe(true);
    expect(
      s.activity.every((x) => x.demoSteps && x.demoSteps.length >= 2),
    ).toBe(true);
  });
});
