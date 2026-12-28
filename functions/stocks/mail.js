/** Emails the admin, from their own Gmail address to the same address. */
const nodemailer = require("nodemailer");
const { db } = require("../admin");
const { clock } = require("../shared.mjs");

// Like the PlayStation login: firestore.rules let no browser read it, not even the admin's.
const loginDoc = db.doc("secrets/mail");
const statusDoc = db.doc("stockWatch/email"); // Shown to the admin.

const HOUR = 60 * 60 * 1000;
const isRefused = (err) => err.code === "EAUTH";
const explain = (err) =>
  isRefused(err)
    ? "Gmail didn't accept the app password. Make a new one and connect again."
    : "Gmail couldn't be reached. It is tried again at the next check.";

async function send({ address, password }, message) {
  const transport = nodemailer.createTransport({
    service: "gmail",
    auth: { user: address, pass: password },
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 15_000,
  });
  await transport.sendMail({ from: { name: "Stock alerts", address }, to: address, ...message });
}

/** Tries a login by sending a first email with it, and keeps it if that works. */
async function connectEmail(login) {
  try {
    await send(login, {
      subject: "Stock alerts are connected",
      text: "You get an email like this when a stock comes into your buying range.",
    });
  } catch (err) {
    console.error("[stocks] Email:", err.code, err.message);
    return isRefused(err)
      ? "Gmail didn't accept this. Check the address, and that the app password belongs to the same account."
      : "Gmail couldn't be reached. Please try again in a moment.";
  }
  await loginDoc.set({ ...login, savedAt: clock() });
  await statusDoc.set({ address: login.address, error: null });
  return null;
}

/** Throws when the email wasn't sent. The page then shows why. */
async function sendEmail(message, now) {
  const [login, status = {}] = (await Promise.all([loginDoc.get(), statusDoc.get()])).map((d) => d.data());
  if (!login) throw new Error("No email is connected yet.");
  // Gmail locks out who keeps trying a wrong password, so that waits for an hour.
  if (status.refusedAt > clock(new Date(Date.now() - HOUR))) throw new Error("Gmail refused the password lately.");
  try {
    await send(login, message);
  } catch (err) {
    const refusedAt = isRefused(err) ? now : null;
    await statusDoc.set({ address: login.address, error: explain(err), refusedAt });
    throw err;
  }
  if (status.error) await statusDoc.set({ address: login.address, error: null });
}

module.exports = { connectEmail, sendEmail };
