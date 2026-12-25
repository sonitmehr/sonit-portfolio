// The decision and the Google API calls, kept apart from the trigger so they
// can be tested without touching real billing.

/** Permissions needed to take a project off its billing account. */
const PERMISSIONS = ["resourcemanager.projects.deleteBillingAssignment", "resourcemanager.projects.get"];

/** True only when actual spending has reached the budget. Throws on a message it can't read. */
function isBudgetSpent(message) {
  const cost = message?.costAmount;
  const budget = message?.budgetAmount;
  if (!Number.isFinite(cost) || !Number.isFinite(budget) || budget <= 0) {
    throw new Error(`Unreadable budget message: ${JSON.stringify(message)}`);
  }
  return cost >= budget;
}

/**
 * Handles one budget message. `request({ url, method, data })` calls a Google
 * API and returns `{ data }`. Budgets send a message several times a day, so
 * a failed shutoff is tried again with the next one.
 */
async function handleBudgetMessage(message, { projectId, request, log = console }) {
  if (!projectId) throw new Error("No project id");
  const summary = `${message?.costAmount} of ${message?.budgetAmount} ${message?.currencyCode ?? ""}`.trim();

  if (!isBudgetSpent(message)) {
    // Checked on every ordinary message, so a missing permission shows up
    // before the day the shutoff is needed.
    const { data } = await request({
      url: `https://cloudresourcemanager.googleapis.com/v1/projects/${projectId}:testIamPermissions`,
      method: "POST",
      data: { permissions: PERMISSIONS },
    });
    const missing = PERMISSIONS.filter((p) => !data?.permissions?.includes(p));
    const ready = missing.length === 0;
    if (ready) log.info(`Within budget: ${summary}. Shutoff is ready.`);
    else log.error(`Within budget: ${summary}. Shutoff will NOT work: missing ${missing.join(", ")}.`);
    return ready ? "ready" : "not-ready";
  }

  log.warn(`Budget spent: ${summary}. Turning off billing for ${projectId}.`);
  await request({
    url: `https://cloudbilling.googleapis.com/v1/projects/${projectId}/billingInfo`,
    method: "PUT",
    data: { billingAccountName: "" },
  });
  log.warn(`Billing is off for ${projectId}.`);
  return "shut-off";
}

module.exports = { PERMISSIONS, handleBudgetMessage, isBudgetSpent };
