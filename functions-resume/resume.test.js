const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");

process.env.ADMIN_UID = "admin";
const { compile } = require("./compile");
const { compileResume } = require("./index");

const make = (latex, uid = "admin") => compileResume.run({ auth: uid && { uid }, data: { latex } });
const page = (body, preamble = "") =>
  `\\documentclass{article}\n${preamble}\\begin{document}\n${body}\n\\end{document}\n`;

test("only the admin can use it", async () => {
  await assert.rejects(make(page("Hello"), null), /Only the admin/);
  await assert.rejects(make(page("Hello"), "visitor"), /Only the admin/);
});

test("says when only a part of the code was copied", async () => {
  assert.match((await make("")).error, /no \\documentclass in this code/);
  assert.match((await make("\\documentclass{article}\nHello")).error, /no \\begin\{document\}/);
  assert.match((await make(page("Hello").replace("\\end{document}", ""))).error, /no \\end\{document\}/);
  assert.match((await make(page("a".repeat(200_000)))).error, /too long/);
});

// With the real compiler. Each takes a few seconds, so they run next to each other.
describe("compiling", { concurrency: 4 }, () => {
  test("makes a PDF of a resume, also with commands of pdfTeX", async () => {
    const { pdf, error } = await make(readFileSync(path.join(__dirname, "sample.tex"), "utf8"));
    assert.equal(error, undefined);
    assert.equal(Buffer.from(pdf, "base64").subarray(0, 5).toString(), "%PDF-");
  });

  const mistakes = {
    "an unknown command": [
      page("Hello\n\\foo{bar}"),
      "LaTeX stopped at line 4: Undefined control sequence. The last thing it read was: \\foo",
    ],
    "a bare &": [
      page("R & D"),
      "LaTeX stopped at line 3: Misplaced alignment tab character &. The last thing it read was: R &",
    ],
    "a missing bracket": [
      page("\\textbf{Hello\n\nmore"),
      "LaTeX stopped: File ended while scanning use of \\textbf. Probably a } is missing.",
    ],
    "a list without items": [
      page("\\begin{itemize}\nHello\n\\end{itemize}"),
      "LaTeX stopped at line 5: Something's wrong--perhaps a missing \\item. The last thing it read was: \\end{itemize}",
    ],
    "a file that doesn't exist": [
      page("\\input{experience}"),
      /^LaTeX stopped at line 3: File `experience\.tex' not found\./,
    ],
  };
  for (const [name, [latex, expected]] of Object.entries(mistakes)) {
    test(`explains ${name}`, async () => {
      const { pdf, error } = await make(latex);
      assert.equal(pdf, undefined);
      if (expected instanceof RegExp) assert.match(error, expected);
      else assert.equal(error, expected);
    });
  }

  test("stops an endless loop", async () => {
    const { error } = await compile(page("\\def\\x{\\x}\\x"), 5_000);
    assert.match(error, /didn't finish in time/);
  });

  test("doesn't let the code run other programs", async () => {
    const proof = path.join(__dirname, "node_modules", ".tectonic", "proof.txt").replaceAll("\\", "/");
    const { pdf } = await make(page(`\\immediate\\write18{echo x > "${proof}"}Hello`));
    assert.ok(pdf);
    assert.throws(() => readFileSync(proof), /ENOENT/);
  });
});
