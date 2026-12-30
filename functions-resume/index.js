/**
 * Cloud function for Admin > Resume: turns LaTeX code into a PDF. It saves nothing. The page puts
 * the PDF on the site, see src/pages/Admin/Resume.
 *
 * It is kept apart from the functions in functions/, because it brings a LaTeX compiler along.
 */
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { defineString } = require("firebase-functions/params");
const { compile } = require("./compile");

const ADMIN_UID = defineString("ADMIN_UID");

/** A resume has about 10,000 characters. */
const LONGEST = 200_000;
const PARTS = ["\\documentclass", "\\begin{document}", "\\end{document}"];

// One at a time is enough for one person, and keeps the costs down whatever happens.
const OPTIONS = { memory: "1GiB", timeoutSeconds: 60, maxInstances: 1, concurrency: 1 };

exports.compileResume = onCall(OPTIONS, async (request) => {
  if (!request.auth || request.auth.uid !== ADMIN_UID.value()) {
    throw new HttpsError("permission-denied", "Only the admin can do this.");
  }
  const latex = String(request.data?.latex ?? "");
  if (latex.length > LONGEST) return { error: "This code is too long for a resume." };
  const missing = PARTS.find((part) => !latex.includes(part));
  if (missing) return { error: `There is no ${missing} in this code. Please copy all of it.` };

  const { pdf, error } = await compile(latex);
  return error ? { error } : { pdf: pdf.toString("base64") };
});
