const { onDocumentCreated } = require("firebase-functions/v2/firestore");
const { defineSecret } = require("firebase-functions/params");
const { getFirestore, Timestamp } = require("firebase-admin/firestore");
const nodemailer = require("nodemailer");

const SMTP_USER = defineSecret("SMTP_USER");
const SMTP_PASS = defineSecret("SMTP_PASS");
const DATABASE_ID = process.env.FIRESTORE_DATABASE_ID || "(default)";
const HOURLY_LIMIT = 5;

const oneLine = (value) => String(value || "").replace(/[\r\n]+/g, " ").trim();

/** Emails the owner when a visitor submits the Contact Me form. */
exports.onMessageCreated = onDocumentCreated(
  { document: "messages/{id}", database: DATABASE_ID, secrets: [SMTP_USER, SMTP_PASS] },
  async (event) => {
    const message = event.data?.data();
    if (!message) return;

    const oneHourAgo = Timestamp.fromMillis(Date.now() - 60 * 60 * 1000);
    const recent = await getFirestore(DATABASE_ID)
      .collection("messages")
      .where("email", "==", message.email)
      .where("createdAt", ">", oneHourAgo)
      .count()
      .get();
    if (recent.data().count > HOURLY_LIMIT) {
      console.warn("[onMessageCreated] Hourly limit reached for sender, email skipped.");
      return;
    }

    const name = oneLine(message.name);
    const company = oneLine(message.company) || "no company";
    const transport = nodemailer.createTransport({
      service: "gmail",
      auth: { user: SMTP_USER.value(), pass: SMTP_PASS.value() },
    });
    await transport.sendMail({
      from: SMTP_USER.value(),
      to: SMTP_USER.value(),
      replyTo: { name, address: oneLine(message.email) },
      subject: `⚔️ New portfolio message from ${name} (${company})`,
      text: `From: ${name} <${oneLine(message.email)}>\nCompany: ${company}\n\n${message.message}`,
    });
  }
);
