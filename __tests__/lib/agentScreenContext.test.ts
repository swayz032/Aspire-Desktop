import { withAgentScreenContext } from "@/lib/agentScreenContext";
test("existing agent requests are unchanged without screen context", () => {
  expect(withAgentScreenContext("Hello")).toBe("Hello");
});
test("screen context supplements user intent and is explicitly source-checked", () => {
  const request = withAgentScreenContext("Explain this", "Stage: My Money");
  expect(request).toMatch(/^Explain this/);
  expect(request).toContain("Stage: My Money");
  expect(request).toMatch(/verify|source/i);
});
