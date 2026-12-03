/**
 * CORS settings, driven by one environment variable.
 *
 *   CLIENT_URL  the deployed frontend origin(s), comma-separated, e.g.
 *               https://motobond-inventory.vercel.app
 *               https://motobond-inventory.vercel.app,https://www.motobond.example
 *
 * An origin is scheme + host (+ port) with NO path, so a trailing slash is ignored.
 * Requests without an Origin header (curl, Render's health check, server-to-server) are always allowed:
 * CORS only restricts browsers.
 *
 * If CLIENT_URL is empty, every origin is allowed (the previous behaviour, fine for local development).
 */
const normaliseOrigin = (value) => String(value).trim().replace(/\/+$/, "").toLowerCase();

const parseAllowedOrigins = (value) =>
  String(value || "")
    .split(",")
    .map(normaliseOrigin)
    .filter(Boolean);

function buildCorsOptions(env = process.env) {
  const allowed = parseAllowedOrigins(env.CLIENT_URL);
  if (allowed.length === 0) return { restricted: false, allowed, options: {} };

  return {
    restricted: true,
    allowed,
    options: {
      origin(origin, callback) {
        if (!origin || allowed.includes(normaliseOrigin(origin))) return callback(null, true);
        // false = send no CORS headers, so the browser blocks the response. No server error is raised.
        return callback(null, false);
      },
    },
  };
}

module.exports = { buildCorsOptions, parseAllowedOrigins, normaliseOrigin };
