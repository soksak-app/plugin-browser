// Runs the window checks of e2e against the application (checklist P124). It installs the browser release into a disposable
// configuration directory through the sok of the application, then runs the checks with that directory. The variables are read from the
// environment: the sok of the application bundle and the browser release file (`make pack OUT=<folder>`). The checks need the application,
// so they run only locally, and with a disposable HOME, because a check that starts a process of the plugin reads the HOME of the user.
// Usage: SOK=<sok> BROWSER_RELEASE=<tgz> node e2e/check-app.mjs
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

const sok = process.env.SOK;
const release = process.env.BROWSER_RELEASE;
if (!sok || !release) {
  process.stderr.write("check-app: set SOK=<sok> and BROWSER_RELEASE=<tgz>\n");
  process.exit(2);
}
const work = process.env.CHECK_WORK ?? join(process.env.TMPDIR ?? tmpdir(), "soksak-browser-check");
const config = join(work, "config");

const install = spawnSync(process.execPath, ["e2e/fixtures/install.mjs", "--sok", sok, "--config-dir", config, "--work", work,
  "--plugin", release], { stdio: "inherit" });
if (install.status !== 0) process.exit(install.status ?? 1);

const run = spawnSync(process.execPath, ["--test", "--test-timeout=300000", "e2e/"], {
  stdio: "inherit",
  env: { ...process.env, SOKSAK_CONFIG_DIR: config },
});
process.exit(run.status ?? 1);
