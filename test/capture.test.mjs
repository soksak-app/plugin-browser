import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const manifest = JSON.parse(readFileSync(new URL("../plugin.json", import.meta.url), "utf8"));

// The command of the still mode (docs/spec/capture.md#still): params pick the mode, the result names the written PNG.
test("the browser declares browser.capture with the still mode and a result that names the written path", () => {
  const command = manifest.exposes.commands.find((entry) => entry.name === "browser.capture");
  assert.ok(command, "plugin.json declares no browser.capture");
  assert.ok(command.params.properties.mode.enum.includes("still"), "the mode enum has no still");
  assert.deepEqual(command.params.required, ["mode"]);
  assert.deepEqual(command.result.required, ["path"]);
  assert.deepEqual(command.result.properties.path, { type: "string" });
});

// The scroll mode (docs/spec/capture.md#scroll): the same command, whose result names the one stitched PNG of the document.
test("the browser declares browser.capture with the scroll mode beside the still mode", () => {
  const command = manifest.exposes.commands.find((entry) => entry.name === "browser.capture");
  assert.ok(command, "plugin.json declares no browser.capture");
  assert.deepEqual(command.params.properties.mode.enum, ["still", "scroll"]);
});
