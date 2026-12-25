/**
 * Billing shutoff: when the budget connected to the "billing-shutoff" Pub/Sub
 * topic is spent, takes this project off its billing account.
 *
 * Connect only the shutoff budget to the topic, not the email-only one.
 * To recover: raise the budget first, then link billing again. Otherwise the
 * next budget message turns it off again.
 */
const functions = require("firebase-functions/v1");
const { GoogleAuth } = require("google-auth-library");
const { handleBudgetMessage } = require("./shutoff");

const auth = new GoogleAuth({ scopes: ["https://www.googleapis.com/auth/cloud-platform"] });

exports.billingShutoff = functions
  .region("us-central1")
  .runWith({
    // Has only the Project Billing Manager and Browser roles, on this project.
    serviceAccount: "billing-shutoff@",
    memory: "128MB",
    maxInstances: 1,
  })
  .pubsub.topic("billing-shutoff")
  .onPublish(async (message) => {
    await handleBudgetMessage(message.json, {
      projectId: process.env.GCLOUD_PROJECT,
      request: (options) => auth.request(options),
    });
  });
