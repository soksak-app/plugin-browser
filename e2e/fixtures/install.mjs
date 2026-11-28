// Installs the browser plugin of the window checks into a disposable configuration directory through sok (checklist P124, makefile
// target check-app): browser from BROWSER_RELEASE (`make pack OUT=<folder>`). The plugin release is a `pnpm pack` release (core
// docs/operations/install.md). The registry is a local folder that `sok registry build` checks and writes as index.json, and
// `sok registry use` sets it, so `sok plugin install` reads the release of this check and no network.
// Usage: node e2e/fixtures/install.mjs --sok <sok> --config-dir <dir> --work <dir> --plugin <tgz>...
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";

// The plugins of the check in the order of their installation.
const PLUGINS = ["browser"];

const { values } = parseArgs({
  options: {
    sok: { type: "string" },
    "config-dir": { type: "string" },
    work: { type: "string" },
    plugin: { type: "string", multiple: true },
  },
});
for (const name of ["sok", "config-dir", "work", "plugin"]) {
  if (!values[name] || values[name].length === 0) throw new Error(`install.mjs: --${name} is required`);
}
const SOK = resolve(values.sok);
const CONFIG = resolve(values["config-dir"]);
const WORK = resolve(values.work);

/** Runs sok with the configuration directory of the check; a failing command throws with its output. */
const sok = (...args) => execFileSync(SOK, ["--config-dir", CONFIG, ...args], { encoding: "utf8" });

/** The text of one entry of a gzip tar release, read without extraction. */
const entryOf = (release, path) => execFileSync("tar", ["-xzOf", release, `package/${path}`], { encoding: "utf8" });

const sha256 = (file) => createHash("sha256").update(readFileSync(file)).digest("hex");

/** The registry entry of a plugin release: the plugin entry of index.json with its one version. */
function pluginEntry(release, updated) {
  const pkg = JSON.parse(entryOf(release, "package.json"));
  const manifest = JSON.parse(entryOf(release, "plugin.json"));
  if (!pkg.repository?.url) throw new Error(`install.mjs: the release ${release} names no repository in package.json`);
  return {
    id: manifest.id,
    package: pkg.name,
    name: manifest.name,
    description: manifest.description,
    license: pkg.license,
    repository: pkg.repository.url,
    maker: manifest.maker ?? null,
    categories: manifest.categories ?? [],
    updated,
    versions: [{ version: pkg.version, release: { url: `file://${release}`, sha256: sha256(release) }, engines: pkg.engines,
      sidecars: {}, plugins: {} }],
  };
}

rmSync(WORK, { recursive: true, force: true });
mkdirSync(WORK, { recursive: true });
mkdirSync(CONFIG, { recursive: true });
const registry = join(WORK, "registry");
mkdirSync(join(registry, "plugins"), { recursive: true });

const updated = new Date().toISOString().slice(0, 10);
const entries = values.plugin.map((release) => pluginEntry(resolve(release), updated));
const ids = entries.map((entry) => entry.id).sort();
if (JSON.stringify(ids) !== JSON.stringify([...PLUGINS].sort())) throw new Error(`install.mjs: the releases name the plugins ${ids.join(", ")}, not ${PLUGINS.join(", ")}`);
for (const entry of entries) writeFileSync(join(registry, "plugins", `${entry.id}.json`), `${JSON.stringify(entry, null, 2)}\n`);

sok("registry", "build", registry);
sok("registry", "use", join(registry, "index.json"));
for (const id of PLUGINS) sok("plugin", "install", id);
if (!existsSync(join(CONFIG, "plugins"))) throw new Error(`install.mjs: sok installed no plugin folder in ${CONFIG}`);
process.stdout.write(`install.mjs: ${readdirSync(join(CONFIG, "plugins")).sort().join(", ")} installed in ${CONFIG}\n`);
