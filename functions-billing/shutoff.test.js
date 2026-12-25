const test = require("node:test");
const assert = require("node:assert/strict");
const { PERMISSIONS, handleBudgetMessage } = require("./shutoff");

function setup({ permissions = PERMISSIONS, fail = false } = {}) {
  const calls = [];
  const logs = { info: [], warn: [], error: [] };
  return {
    calls,
    logs,
    deps: {
      projectId: "demo-project",
      log: Object.fromEntries(Object.keys(logs).map((k) => [k, (m) => logs[k].push(m)])),
      request: async (options) => {
        calls.push(options);
        if (fail) throw new Error("403");
        return { data: { permissions } };
      },
    },
  };
}
const budget = (costAmount, extra = {}) => ({ costAmount, budgetAmount: 500, currencyCode: "INR", ...extra });
const shutoffs = (calls) => calls.filter((c) => c.method === "PUT");

test("leaves billing on below the budget, even when an alert or forecast fires", async () => {
  for (const m of [budget(0), budget(499.99), budget(450, { alertThresholdExceeded: 0.9 }), budget(100, { forecastThresholdExceeded: 1 })]) {
    const s = setup();
    assert.equal(await handleBudgetMessage(m, s.deps), "ready");
    assert.equal(shutoffs(s.calls).length, 0);
  }
});

test("turns billing off for this project at or over the budget", async () => {
  for (const cost of [500, 900]) {
    const s = setup();
    assert.equal(await handleBudgetMessage(budget(cost), s.deps), "shut-off");
    assert.deepEqual(s.calls, [
      {
        url: "https://cloudbilling.googleapis.com/v1/projects/demo-project/billingInfo",
        method: "PUT",
        data: { billingAccountName: "" },
      },
    ]);
  }
});

test("never turns billing off on a message it can't read", async () => {
  for (const m of [null, {}, budget("900"), budget(NaN), budget(10, { budgetAmount: 0 }), budget(10, { budgetAmount: undefined })]) {
    const s = setup();
    await assert.rejects(handleBudgetMessage(m, s.deps), /Unreadable/);
    assert.equal(s.calls.length, 0);
  }
});

test("reports a missing permission before it matters", async () => {
  for (const permissions of [null, [], PERMISSIONS.slice(1)]) {
    const s = setup({ permissions });
    assert.equal(await handleBudgetMessage(budget(1), s.deps), "not-ready");
    assert.match(s.logs.error[0], /will NOT work: missing .*deleteBillingAssignment/);
  }
});

test("a failed shutoff is reported as a failure", async () => {
  const s = setup({ fail: true });
  await assert.rejects(handleBudgetMessage(budget(600), s.deps), /403/);
});
