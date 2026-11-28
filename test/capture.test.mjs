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
  assert.deepEqual(command.result.properties.path, { type: "string" });
});

// The scroll mode (docs/spec/capture.md#scroll): the same command, whose result names the one stitched PNG of the document.
test("the browser declares browser.capture with the scroll mode beside the still mode", () => {
  const command = manifest.exposes.commands.find((entry) => entry.name === "browser.capture");
  assert.ok(command, "plugin.json declares no browser.capture");
  assert.deepEqual(command.params.properties.mode.enum, ["still", "scroll", "sequence"]);
});

// The sequence mode (docs/spec/capture.md#sequence): the interval and the bounds are params, and the result lists the frames and their count.
test("the browser declares browser.capture with the sequence params and a result that lists the frames", () => {
  const command = manifest.exposes.commands.find((entry) => entry.name === "browser.capture");
  assert.ok(command, "plugin.json declares no browser.capture");
  assert.deepEqual(command.params.properties.every, { type: "number" });
  assert.deepEqual(command.params.properties.count, { type: "integer" });
  assert.deepEqual(command.params.properties.for, { type: "number" });
  assert.deepEqual(command.result.properties.frames, { type: "array", items: { type: "string" } });
  assert.deepEqual(command.result.properties.count, { type: "integer" });
});
