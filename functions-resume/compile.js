/** Turns LaTeX code into a PDF, with the compiler that install-tectonic.js fetches. */
const { execFile } = require("node:child_process");
const { accessSync, constants, cpSync, existsSync } = require("node:fs");
const { mkdtemp, readFile, rm, writeFile } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const path = require("node:path");

// In node_modules, because Firebase may reuse that folder from the build before.
const HOME = path.join(__dirname, "node_modules", ".tectonic");
const PROGRAM = path.join(HOME, process.platform === "win32" ? "tectonic.exe" : "tectonic");
const PACKAGES = path.join(HOME, "packages");

/** Shorter than the function may run, so an endless loop gets an answer too. */
const WAIT = 50_000;

// Many resume templates use these two commands of pdfTeX, another compiler, so that the text of
// the PDF can be searched. With Tectonic it always can, but it stops at commands it doesn't know.
const MAIN = String.raw`\ifx\pdfglyphtounicode\undefined\def\pdfglyphtounicode#1#2{}\fi
\ifx\pdfgentounicode\undefined\newcount\pdfgentounicode\fi
\input{resume}
`;

/** Tectonic fetches a package it doesn't have yet, so this has to be a folder it can write to. */
function packagesFolder() {
  try {
    accessSync(PACKAGES, constants.W_OK);
    return PACKAGES;
  } catch {
    const copy = path.join(tmpdir(), "tectonic-packages");
    if (!existsSync(copy)) cpSync(PACKAGES, copy, { recursive: true });
    return copy;
  }
}

function run(folder, wait) {
  // "--untrusted" keeps LaTeX from running other programs.
  const args = ["-X", "compile", "--untrusted", "--outdir", folder, path.join(folder, "main.tex")];
  const options = {
    cwd: folder,
    env: { ...process.env, HOME: folder, TECTONIC_CACHE_DIR: packagesFolder() },
    timeout: wait,
    killSignal: "SIGKILL",
    maxBuffer: 50 * 1024 * 1024,
  };
  return new Promise((resolve, reject) => {
    execFile(PROGRAM, args, options, (err, stdout, stderr) => {
      // A number is Tectonic's own answer. Anything else means that it couldn't do its work.
      if (err && !err.killed && typeof err.code !== "number") reject(err);
      else resolve({ failed: Boolean(err), late: Boolean(err?.killed), log: `${stdout}\n${stderr}` });
    });
  });
}

/** LaTeX's own words for what is wrong. It stops at the first mistake. */
function explain(log) {
  const [, file, line, text] = /^error: (?:([^:\s]+):(\d+): )?(.+)$/m.exec(log) ?? [];
  if (!text) return "LaTeX made no PDF and didn't say why.";
  const message = text.replace(/^(! )?(LaTeX Error: )?/, "").replace(/[.\s]+$/, "");
  if (/^File ended while scanning/.test(message)) {
    return `LaTeX stopped: ${message}. Probably a } is missing.`;
  }
  // Line numbers of other files say nothing about the code that was pasted.
  if (!/^resume(\.tex)?$/.test(file)) return `LaTeX stopped: ${message}.`;
  const read = /^l\.\d+ (.*\S)/m.exec(log)?.[1];
  return `LaTeX stopped at line ${line}: ${message}.${read ? ` The last thing it read was: ${read}` : ""}`;
}

/**
 * @param {string} latex a whole document
 * @returns {Promise<{ pdf?: Buffer, error?: string }>} the PDF, or what is wrong with the code
 */
async function compile(latex, wait = WAIT) {
  const folder = await mkdtemp(path.join(tmpdir(), "resume-"));
  try {
    await writeFile(path.join(folder, "main.tex"), MAIN);
    await writeFile(path.join(folder, "resume.tex"), latex);
    const { failed, late, log } = await run(folder, wait);
    if (late) return { error: "LaTeX didn't finish in time. Please try once more." };
    if (failed) return { error: explain(log) };
    return { pdf: await readFile(path.join(folder, "main.pdf")) };
  } finally {
    await rm(folder, { recursive: true, force: true, maxRetries: 5 });
  }
}

module.exports = { compile, HOME };
