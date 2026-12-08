// The workflows run make check after make test (F238-c-24): ci.yml runs make test, then make check; release.yml runs ci.yml as
// its checks, then make pack.
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const manifest = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8"));

const WORKFLOWS = {
  "ci.yml": ["test", "check"],
  "release.yml": ["pack"],
};

/** The make targets that the run steps of a workflow file invoke, in order. */
function makeTargets(file) {
  return readFileSync(path.join(ROOT, ".github", "workflows", file), "utf8").split("\n")
    .map((line) => /^\s*-?\s*run:\s*(.*)$/.exec(line)?.[1] ?? "")
    .filter((command) => /^make(\s|$)/.test(command))
    .map((command) => command.split(/\s+/)[1]);
}

test("commit hooks run the record and commit message checks of the kit", (t) => {
  const directory = mkdtempSync(path.join(os.tmpdir(), "soksak-browser-commit-message-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const message = path.join(directory, "message.txt");
  writeFileSync(message, "chore(hooks): Run the kit checks (#P99-browser)\n\nRun the record and commit message checks of the kit.\n");
  for (const [hook, args] of [["pre-commit", []], ["commit-msg", [message]]]) {
    const result = spawnSync(path.join(ROOT, ".githooks", hook), args, { cwd: ROOT, encoding: "utf8" });
    assert.equal(result.error, undefined, `${hook} did not end: ${result.error?.message}`);
    assert.equal(result.status, 0, `${hook} failed: ${result.stderr || result.stdout}`);
  }
});

for (const [file, steps] of Object.entries(WORKFLOWS)) {
  test(`${file} runs ${steps.map((step) => `make ${step}`).join(", then ")} in that order`, () => {
    const targets = makeTargets(file);
    const message = `${file} make targets: ${targets.join(", ") || "none"}`;
    const positions = steps.map((step) => {
      const position = targets.indexOf(step);
      assert.ok(position !== -1, `${file} runs make ${step} (${message})`);
      return position;
    });
    for (let i = 1; i < steps.length; i++) {
      assert.ok(positions[i] > positions[i - 1], `${file} runs make ${steps[i]} after make ${steps[i - 1]} (${message})`);
    }
  });
}

// A person starts the release (gh workflow run release.yml --ref main), and a push to main runs no workflow. The release
// runs ci.yml and the release gate, and writes the release with pnpm pack; it downloads
// no core release, no workflow checks out another repository, and the dependency on core is the packed release file of the core
// release that package.json pins (core docs/spec/plugins.md).
const RELEASE_TEXT = readFileSync(path.join(ROOT, ".github", "workflows", "release.yml"), "utf8");
const PLUGIN_API = "@soksak/plugin-api";
// The plugin depends on core only through the plugin API release of core that package.json pins as its devDependency: the packed
// release file, downloaded from the release URL (docs/spec/plugins.md#repositories).
// The core version is the one that engines.soksak names (P128), so the pin is the release download URL of that version.
const CORE_VERSION = /^\^(0\.0\.\d+)$/.exec(manifest.engines.soksak)?.[1];

test("a person starts the release, a push to main runs no workflow, and the release runs ci.yml and the release gate", () => {
  assert.match(RELEASE_TEXT, /^on:\n {2}workflow_dispatch:\n(?! )/m, "release.yml must start only on workflow_dispatch");
  assert.doesNotMatch(RELEASE_TEXT, /^ {2}push:/m, "release.yml must not start on a push");
  assert.doesNotMatch(RELEASE_TEXT, /^\s*tags:/m, "release.yml must not start on a pushed tag");
  assert.match(RELEASE_TEXT, /^\s*uses: \.\/\.github\/workflows\/ci\.yml$/m, "release.yml must run ci.yml as its checks");
  const ci = readFileSync(path.join(ROOT, ".github", "workflows", "ci.yml"), "utf8");
  assert.match(ci, /^on:\n(?: {2}.+\n)* {2}workflow_call:/m, "ci.yml must be callable by release.yml");
  assert.match(ci, /^on:\n {2}workflow_call:\n {2}workflow_dispatch:\n(?! )/m, "ci.yml must start only on workflow_call and workflow_dispatch");
  assert.match(ci, /github\.event_name == 'push' && github\.event\.before/, "the pushed range step must run only on a push or a pull request");
  assert.match(RELEASE_TEXT, /sok-check release package\.json docs\/features\.md/, "release.yml must run the release gate");
  assert.match(RELEASE_TEXT, /git ls-remote origin refs\/heads\/main/, "the release must require the run commit to be the head of main");
  assert.match(RELEASE_TEXT, /git ls-remote --tags origin "refs\/tags\/v\$VERSION"/, "the release must require the tag to be absent");
});

test("the release writes the pnpm pack file of the plugin and downloads no core release", () => {
  assert.match(RELEASE_TEXT, /^\s*run: make pack OUT=dist$/m, "release.yml must run make pack OUT=dist");
  for (const [pattern, what] of [[/gh release download/, "a release download"], [/CORE_RELEASE|CORE_HOST/, "a core release variable"],
    [/SOK=/, "a sok path"], [/go build|cargo build/, "a build of sok"]]) {
    assert.doesNotMatch(RELEASE_TEXT, pattern, `release.yml must not hold ${what}`);
  }
});

test("make pack writes the release with pnpm pack into the folder that OUT names", () => {
  const result = spawnSync("make", ["-n", "pack", "OUT=/releases"], { cwd: ROOT, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  const commands = result.stdout.trim().split("\n");
  assert.equal(commands.at(-1), "pnpm pack --pack-destination /releases", `make pack runs ${JSON.stringify(commands)}`);
  assert.doesNotMatch(readFileSync(path.join(ROOT, "Makefile"), "utf8"), /\bSOK\b|PACK_FLAGS/, "the Makefile must not name a sok");
});

test("the release holds diagnostics.json and its module, which the hosts of a diagnostic build read", () => {
  const { module } = JSON.parse(readFileSync(path.join(ROOT, "diagnostics.json"), "utf8"));
  for (const file of ["diagnostics.json", module]) {
    assert.ok(manifest.files.some((entry) => file === entry || file.startsWith(`${entry}/`)), `package.json files must list ${file}: ${JSON.stringify(manifest.files)}`);
  }
});

test("no workflow checks out another repository", () => {
  const folder = path.join(ROOT, ".github", "workflows");
  for (const file of readdirSync(folder).filter((name) => name.endsWith(".yml"))) {
    assert.doesNotMatch(readFileSync(path.join(folder, file), "utf8"), /^\s*repository:/m, `${file} checks out another repository`);
  }
});

test("the plugin names no plugin API release: its only relation to core is engines.soksak, and the checks come from the kit releases", () => {
  // The reason: the view tests answer the plugin API with the fixtures of this repository (test/fixtures/plugin-api), so a dependency on a
  // plugin API release would give the package a second relation to core that no test uses.
  assert.ok(CORE_VERSION, `engines.soksak ${manifest.engines.soksak} is not a range ^0.0.z`);
  assert.equal(manifest.dependencies?.[PLUGIN_API], undefined, "package.json must not depend on the plugin API");
  assert.equal(manifest.devDependencies?.[PLUGIN_API], undefined, "package.json must not declare the plugin API as a devDependency");
  for (const file of ["Makefile", ".githooks/commit-msg", ".githooks/pre-commit"]) {
    assert.doesNotMatch(readFileSync(path.join(ROOT, file), "utf8"), /CORE_PLUGIN_API_DIR|soksak-exposure|soksak-engines|node_modules\/@soksak|check-manifest|check-test-cases/,
      `${file} must run only the commands of the kit releases`);
  }
});
