/** CORS allow-list and credential redaction. No database, no HTTP, no dependencies. */
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const { buildCorsOptions } = require("../config/cors");
const { redactSecrets } = require("../utils/redact");

// Runs the cors origin callback and returns what it decided.
const decide = (config, origin) =>
  new Promise((resolve, reject) =>
    config.options.origin(origin, (err, allowed) => (err ? reject(err) : resolve(allowed)))
  );

describe("buildCorsOptions", () => {
  test("no CLIENT_URL: unrestricted (local development behaviour)", () => {
    for (const env of [{}, { CLIENT_URL: "" }, { CLIENT_URL: "  ,  " }]) {
      const c = buildCorsOptions(env);
      assert.equal(c.restricted, false);
      assert.deepEqual(c.options, {});
    }
  });

  test("allows the configured origin and blocks every other website", async () => {
    const c = buildCorsOptions({ CLIENT_URL: "https://motobond.vercel.app" });
    assert.equal(c.restricted, true);
    assert.equal(await decide(c, "https://motobond.vercel.app"), true);
    assert.equal(await decide(c, "https://evil.example.com"), false);
    assert.equal(await decide(c, "http://motobond.vercel.app"), false, "different scheme is a different origin");
    assert.equal(await decide(c, "https://motobond.vercel.app.evil.com"), false, "no prefix matching");
  });

  test("a trailing slash or capital letters in CLIENT_URL do not break matching", async () => {
    const c = buildCorsOptions({ CLIENT_URL: "https://MotoBond.vercel.app/" });
    assert.equal(await decide(c, "https://motobond.vercel.app"), true);
  });

  test("several origins, comma-separated, with spaces", async () => {
    const c = buildCorsOptions({ CLIENT_URL: "https://a.vercel.app , https://b.example.com/," });
    assert.deepEqual(c.allowed, ["https://a.vercel.app", "https://b.example.com"]);
    assert.equal(await decide(c, "https://a.vercel.app"), true);
    assert.equal(await decide(c, "https://b.example.com"), true);
    assert.equal(await decide(c, "https://c.example.com"), false);
  });

  test("requests with no Origin header (curl, Render health check) are allowed", async () => {
    const c = buildCorsOptions({ CLIENT_URL: "https://motobond.vercel.app" });
    assert.equal(await decide(c, undefined), true);
  });

  test("a blocked origin is a plain 'false', never a thrown error (no 500s)", async () => {
    const c = buildCorsOptions({ CLIENT_URL: "https://motobond.vercel.app" });
    await assert.doesNotReject(decide(c, "https://evil.example.com"));
  });
});

describe("redactSecrets", () => {
  test("hides a full connection string, with or without +srv", () => {
    // Built at runtime so no URI-shaped literal sits in the repository (secret scanners would flag it).
    const scheme = (srv) => ["mongo", "db", srv ? "+srv" : "", "://"].join("");
    const a = redactSecrets(`failed for ${scheme(true)}user:p%40ss@cluster0.abc.mongodb.net/db?x=1 (timeout)`);
    const b = redactSecrets(`bad uri ${scheme(false)}admin:hunter2@host:27017/db`);
    for (const out of [a, b]) {
      assert.doesNotMatch(out, /user:|admin:|p%40ss|hunter2/);
      assert.match(out, /<redacted>/);
    }
    assert.match(a, /\(timeout\)$/, "text after the URI is kept");
  });

  test("hides an exact secret value even when it is not in URI form", () => {
    const out = redactSecrets("auth failed for hunter2-secret-value", ["hunter2-secret-value"]);
    assert.doesNotMatch(out, /hunter2/);
  });

  test("leaves ordinary messages alone and tolerates empty/odd secret arguments", () => {
    assert.equal(redactSecrets("getaddrinfo ENOTFOUND cluster0.abc.mongodb.net"), "getaddrinfo ENOTFOUND cluster0.abc.mongodb.net");
    assert.equal(redactSecrets("plain message", [undefined, "", "ab", null]), "plain message");
  });
});
