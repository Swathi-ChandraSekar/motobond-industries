const OBJECT_ID_RE = /^[a-f\d]{24}$/i;

const isValidId = (id) => typeof id === "string" && OBJECT_ID_RE.test(id);

// Escape user text before using it inside a RegExp (search boxes etc.)
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Turn any error thrown in a controller into a JSON response.
 * Known cases get a specific status; everything else is a 500.
 */
function sendError(res, err, { duplicateMessage } = {}) {
  if (err && err.name === "ValidationError") {
    return res.status(400).json({
      message: "Validation failed",
      errors: Object.values(err.errors).map((e) => e.message),
    });
  }
  if (err && err.name === "CastError") {
    return res.status(400).json({ message: `Invalid value for '${err.path}'` });
  }
  if (err && err.code === 11000) {
    return res
      .status(409)
      .json({ message: duplicateMessage || "A record with the same unique value already exists" });
  }
  console.error("Unexpected error:", err);
  return res.status(500).json({ message: "Something went wrong on the server. Please try again." });
}

module.exports = { isValidId, escapeRegex, sendError };
