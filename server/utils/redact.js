/**
 * Remove anything that looks like a database connection string from text before it is logged,
 * so credentials can never end up in Render's logs.
 * `secrets` lets the caller also hide exact values (e.g. the whole MONGO_URI).
 */
function redactSecrets(text, secrets = []) {
  let out = String(text);
  for (const s of secrets) {
    if (typeof s === "string" && s.length >= 4) out = out.split(s).join("<redacted>");
  }
  return out.replace(/(mongodb(?:\+srv)?:\/\/)[^\s"'`]+/gi, "$1<redacted>");
}

module.exports = { redactSecrets };
