/**
 * Fetches the LaTeX compiler Tectonic, and the packages and fonts that sample.tex uses, into
 * node_modules/.tectonic. npm runs this after every install, so Firebase does too when it builds
 * the function. If the sample can't be compiled there, the deploy fails and the function that is
 * online stays as it is.
 */
const { execFileSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } = require("node:fs");
const path = require("node:path");
const { compile, HOME } = require("./compile");

// For a newer version, change the address, and the names and checksums from the release's page:
// github.com/tectonic-typesetting/tectonic/releases
const RELEASE = "https://github.com/tectonic-typesetting/tectonic/releases/download/tectonic%400.17.0";
const BUILDS = {
  linux: {
    file: "tectonic-0.17.0-x86_64-unknown-linux-musl.tar.gz",
    sha256: "8533d07f9ccbd7a65824b9e0459041bca34af1eb33daba48f59215593753a3b7",
  },
  win32: {
    file: "tectonic-0.17.0-x86_64-pc-windows-msvc.zip",
    sha256: "f61ce51f0b0ade1015b7de7ef368541c5424e9756ecbd0d7af97d6d48030845f",
  },
};
/** Holds the checksum of the version that is completely installed. */
const MARKER = path.join(HOME, "installed");
// Git Bash has a tar of its own, which can't open zip files.
const TAR = process.platform === "win32" ? path.join(process.env.SystemRoot, "System32", "tar.exe") : "tar";

async function fetchProgram({ file, sha256 }) {
  const response = await fetch(`${RELEASE}/${file}`);
  if (!response.ok) throw new Error(`GitHub answered ${response.status} for ${file}.`);
  const content = Buffer.from(await response.arrayBuffer());
  const found = createHash("sha256").update(content).digest("hex");
  if (found !== sha256) throw new Error(`${file} is not the file it should be. Its checksum is ${found}.`);

  rmSync(HOME, { recursive: true, force: true });
  mkdirSync(path.join(HOME, "packages"), { recursive: true });
  const archive = path.join(HOME, file);
  writeFileSync(archive, content);
  execFileSync(TAR, ["-xf", archive, "-C", HOME]);
  rmSync(archive);
}

/** They come one by one, and what has arrived is kept, so a broken connection only needs another try. */
async function fetchPackages() {
  const sample = readFileSync(path.join(__dirname, "sample.tex"), "utf8");
  let problem;
  for (let tries = 0; tries < 4; tries++) {
    const { pdf, error } = await compile(sample, 4 * 60_000);
    if (pdf) return;
    problem = error;
  }
  throw new Error(`sample.tex couldn't be compiled. ${problem}`);
}

async function install() {
  const build = BUILDS[process.platform];
  if (!build) throw new Error(`Add the build of Tectonic for "${process.platform}" to BUILDS.`);
  if (existsSync(MARKER) && readFileSync(MARKER, "utf8") === build.sha256) return;
  await fetchProgram(build);
  await fetchPackages();
  writeFileSync(MARKER, build.sha256);
}

install().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
