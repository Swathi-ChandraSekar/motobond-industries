// Unknown /api route -> JSON 404 (instead of Express's HTML page)
const notFound = (req, res) => {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
};

// Catches problems that happen before a controller runs, e.g. malformed JSON body
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Request body is not valid JSON" });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ message: "Request body is too large" });
  }
  console.error("Unhandled error:", err);
  res.status(err.status || 500).json({ message: "Something went wrong on the server." });
};

module.exports = { notFound, errorHandler };
