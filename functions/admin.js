/** What every file with cloud functions needs: the database, and the check that it's the admin. */
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { HttpsError } = require("firebase-functions/v2/https");
const { defineString } = require("firebase-functions/params");

initializeApp();
const FIRESTORE_DATABASE_ID = process.env.FIRESTORE_DATABASE_ID;
const ADMIN_UID = defineString("ADMIN_UID");

exports.db = FIRESTORE_DATABASE_ID ? getFirestore(FIRESTORE_DATABASE_ID) : getFirestore();

exports.requireAdmin = (request) => {
  if (!request.auth || request.auth.uid !== ADMIN_UID.value()) {
    throw new HttpsError("permission-denied", "Only the admin can do this.");
  }
};
