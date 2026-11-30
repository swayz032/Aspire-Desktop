jest.mock("../../server/db", () => ({ db: { execute: jest.fn() } }));
jest.mock("../../server/receiptService", () => ({ createReceipt: jest.fn() }));
jest.mock("../../server/financeTokenStore", () => ({
  getConnectionsByTenant: jest.fn(),
}));
jest.mock("../../server/snapshotEngine", () => ({
  computeSnapshot: jest.fn(),
}));
jest.mock("../../server/suiteContext", () => ({
  getDefaultOfficeId: () => "office",
}));
jest.mock("../../server/logger", () => ({
  logger: { warn: jest.fn(), error: jest.fn(), info: jest.fn() },
}));
jest.mock("../../server/circuitBreaker", () => ({
  withBreakerAction: jest.fn(),
}));
import router from "../../server/financeRoutes";
import { db } from "../../server/db";
const execute = db.execute as jest.Mock;
const handler = (router as any).stack.find(
  (layer: any) => layer.route?.path === "/api/finance/activity",
).route.stack[0].handle;
const response = () => {
  const res: any = { status: jest.fn(), json: jest.fn() };
  res.status.mockReturnValue(res);
  return res;
};
beforeEach(() => jest.resetAllMocks());
it("rejects activity access without authenticated suite context", async () => {
  const res = response();
  await handler({ query: { suiteId: "forged" } }, res);
  expect(res.status).toHaveBeenCalledWith(401);
  expect(execute).not.toHaveBeenCalled();
});
it("binds both read queries to the authenticated suite, ignoring supplied IDs", async () => {
  execute
    .mockResolvedValueOnce({
      rows: [
        {
          id: "r1",
          type: "invoice.send",
          title: "Send invoice 1042",
          resourceId: "in_1042",
          status: "SUCCEEDED",
        },
      ],
    })
    .mockResolvedValueOnce({ rows: [] })
    .mockResolvedValueOnce({ rows: [] });
  const res = response();
  await handler(
    { authenticatedSuiteId: "real-suite", query: { suiteId: "forged" } },
    res,
  );
  const calls = JSON.stringify(execute.mock.calls);
  expect(calls).toContain("real-suite");
  expect(calls).not.toContain("forged");
  expect(execute).toHaveBeenCalledTimes(3);
  expect(res.json).toHaveBeenCalledWith(
    expect.objectContaining({
      receiptsAvailable: true,
      approvalsAvailable: true,
      receipts: [
        {
          id: "r1",
          type: "invoice.send",
          title: "Send invoice 1042",
          resourceId: "in_1042",
          status: "SUCCEEDED",
        },
      ],
    }),
  );
});
it("reports partial failure instead of claiming no work exists", async () => {
  execute
    .mockRejectedValueOnce(Error("offline"))
    .mockResolvedValueOnce({ rows: [{ id: "a1" }] })
    .mockRejectedValueOnce(Error("task table unavailable"));
  const res = response();
  await handler({ authenticatedSuiteId: "suite" }, res);
  expect(res.json).toHaveBeenCalledWith(
    expect.objectContaining({
      receiptsAvailable: false,
      approvalsAvailable: true,
      approvals: [{ id: "a1" }],
    }),
  );
});

it("reads nested action metadata and durable tasks rather than only receipt event names", async () => {
  execute.mockResolvedValue({ rows: [] });
  await handler({ authenticatedSuiteId: "suite" }, response());
  const query = JSON.stringify(execute.mock.calls);
  expect(query).toContain("action_type");
  expect(query).toContain("public.a2a_tasks");
  expect(query).toContain("redacted_outputs");
  expect(query).toContain("correlation_id");
});

it("does not leak a connection notification into the task response", async () => {
  execute
    .mockResolvedValueOnce({
      rows: [
        {
          id: "connection",
          type: "quickbooks.disconnect",
          title: "QuickBooks disconnected",
          status: "SUCCEEDED",
        },
      ],
    })
    .mockResolvedValueOnce({ rows: [] })
    .mockResolvedValueOnce({ rows: [] });
  const res = response();
  await handler({ authenticatedSuiteId: "suite" }, res);
  expect(res.json).toHaveBeenCalledWith(
    expect.objectContaining({ receipts: [] }),
  );
});
