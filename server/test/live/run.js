/**
 * Cross-platform launcher for the REAL-MongoDB tests (works on Windows, macOS, Linux).
 *   npm run test:atlas
 * Sets ATLAS_TEST=1 for the child process only (the `ATLAS_TEST=1 node ...` form fails on Windows),
 * then runs every file in test/live. MONGO_URI is read from .env and is never printed.
 */
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const dir = __dirname;
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".test.js")).map((f) => path.join(dir, f));
const r = spawnSync(process.execPath, ["--test", ...files], {
  stdio: "inherit",
  env: { ...process.env, ATLAS_TEST: "1" },
});
process.exit(r.status === null ? 1 : r.status);
