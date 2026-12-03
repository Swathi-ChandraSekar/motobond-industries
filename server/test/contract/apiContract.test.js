/**
 * STATIC CONTRACT TEST (no database, no HTTP, no dependencies).
 *
 * Reads the client's API service files and the server's route files as text and checks that
 * every request the frontend makes (method + path) is a route the backend really registers.
 * This catches wrong endpoints, typos and renamed routes. It does NOT check response shapes.
 *
 * Needs the repo layout  <root>/client  and  <root>/server  side by side; skipped otherwise.
 */
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const serverDir = path.join(__dirname, "..", "..");
const clientApiDir = path.join(serverDir, "..", "client", "src", "api");
const present = fs.existsSync(clientApiDir);
const suite = present ? describe : describe.skip;

const norm = (p) => p.replace(/\$\{[^}]*\}/g, ":p").replace(/:[A-Za-z_]+/g, ":p").replace(/\/+$/, "") || "/";

function serverRoutes() {
  const src = fs.readFileSync(path.join(serverDir, "server.js"), "utf8");
  const routes = new Set();
  const mountRe = /app\.use\(\s*"(\/api\/[^"]*)"\s*,\s*require\(\s*"\.\/routes\/([^"]+)"\s*\)\s*\)/g;
  for (const [, mount, file] of src.matchAll(mountRe)) {
    const rsrc = fs.readFileSync(path.join(serverDir, "routes", `${file}.js`), "utf8");
    for (const [, method, p] of rsrc.matchAll(/router\.(get|post|put|patch|delete)\(\s*"([^"]*)"/g)) {
      routes.add(`${method.toUpperCase()} ${norm(mount + (p === "/" ? "" : p))}`);
    }
  }
  routes.add("GET /api/health"); // declared directly in server.js
  return routes;
}

function clientCalls() {
  const calls = [];
  for (const f of fs.readdirSync(clientApiDir).filter((n) => n.endsWith(".js"))) {
    const src = fs.readFileSync(path.join(clientApiDir, f), "utf8");
    for (const [, method, , p] of src.matchAll(/client\.(get|post|put|patch|delete)\(\s*(['"`])([^'"`]*)\2/g)) {
      calls.push({ file: f, key: `${method.toUpperCase()} ${norm("/api" + p)}`, raw: p });
    }
  }
  return calls;
}

suite("client API calls match registered server routes", () => {
  const routes = serverRoutes();
  const calls = clientCalls();

  test("the scan really found routes and calls (guards against a silently empty check)", () => {
    assert.ok(routes.size >= 20, `only ${routes.size} server routes found`);
    assert.ok(calls.length >= 15, `only ${calls.length} client calls found`);
  });

  test("every client request maps to an existing server route", () => {
    const missing = calls.filter((c) => !routes.has(c.key)).map((c) => `${c.file}: ${c.key} (from '${c.raw}')`);
    assert.deepEqual(missing, [], `Client calls with no matching server route:\n${missing.join("\n")}`);
  });

  test("the client API base URL example ends with /api", () => {
    const ex = fs.readFileSync(path.join(serverDir, "..", "client", ".env.example"), "utf8");
    assert.match(ex, /VITE_API_URL=\S+\/api\s*$/m);
  });

  test("no file in client or server mentions the forbidden company name", () => {
    const bad = [];
    const walk = (dir) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        if (e.name === "node_modules" || e.name === ".git" || e.name === "dist") continue;
        const full = path.join(dir, e.name);
        if (e.isDirectory()) walk(full);
        else if (/\.(jsx?|json|md|html|css|txt|env\.example)$/.test(e.name) && /softrate/i.test(fs.readFileSync(full, "utf8"))) bad.push(full);
      }
    };
    walk(serverDir);
    walk(path.join(serverDir, "..", "client"));
    // This test file itself contains the word, so it is excluded from the scan result.
    assert.deepEqual(bad.filter((f) => !f.endsWith("apiContract.test.js")), []);
  });
});
