/**
 * Input validation for Products and Vendors.
 * Each function returns { errors: string[], data: object } where `data`
 * holds only the cleaned, whitelisted fields (unknown fields are ignored).
 * `partial: true` is used for updates: only the fields that were sent are checked.
 */

const SKU_RE = /^[A-Za-z0-9][A-Za-z0-9\-_./]*$/;
const EMAIL_RE = /^\S+@\S+\.\S+$/;
const PHONE_RE = /^[0-9+\-()\s]{6,20}$/;

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isNum = (v) => typeof v === "number" && Number.isFinite(v);

function makeChecker(body, partial, errors, data) {
  const has = (key) => body[key] !== undefined;

  return {
    // Required text on create; optional on update
    text(key, label, { max, required = true, allowEmpty = false, pattern, patternMsg, transform } = {}) {
      if (!has(key)) {
        if (required && !partial) errors.push(`${label} is required`);
        return;
      }
      const raw = body[key];
      if (typeof raw !== "string") {
        errors.push(`${label} must be text`);
        return;
      }
      const v = raw.trim();
      if (!v && !allowEmpty) {
        errors.push(`${label} cannot be empty`);
        return;
      }
      if (max && v.length > max) {
        errors.push(`${label} must be at most ${max} characters`);
        return;
      }
      if (v && pattern && !pattern.test(v)) {
        errors.push(patternMsg || `${label} is not valid`);
        return;
      }
      data[key] = transform ? transform(v) : v;
    },

    number(key, label, { positive = false, integer = false, required = true } = {}) {
      if (!has(key)) {
        if (required && !partial) errors.push(`${label} is required`);
        return;
      }
      const v = body[key];
      if (!isNum(v)) {
        errors.push(`${label} must be a number`);
        return;
      }
      if (integer && !Number.isInteger(v)) {
        errors.push(`${label} must be a whole number`);
        return;
      }
      if (positive ? v <= 0 : v < 0) {
        errors.push(positive ? `${label} must be greater than 0` : `${label} cannot be negative`);
        return;
      }
      data[key] = v;
    },

    boolean(key, label) {
      if (!has(key)) return;
      if (typeof body[key] !== "boolean") {
        errors.push(`${label} must be true or false`);
        return;
      }
      data[key] = body[key];
    },
  };
}

function validateProductInput(body, { partial = false } = {}) {
  const errors = [];
  const data = {};
  if (!isObject(body)) return { errors: ["Request body must be a JSON object"], data };

  const c = makeChecker(body, partial, errors, data);
  c.text("name", "Product name", { max: 150 });
  c.text("sku", "SKU", {
    max: 50,
    pattern: SKU_RE,
    patternMsg: "SKU may only contain letters, numbers, '-', '_', '.' and '/'",
    transform: (v) => v.toUpperCase(),
  });
  c.text("category", "Category", { max: 100 });
  c.text("brand", "Brand", { max: 100, required: false, allowEmpty: true });
  c.number("width", "Width (mm)", { positive: true });
  c.number("thickness", "Thickness (mm)", { positive: true });
  c.number("standardRollLength", "Standard roll length (m)", { positive: true });
  c.number("purchasePrice", "Purchase price");
  c.number("sellingPrice", "Selling price");
  c.number("minimumStock", "Minimum stock", { integer: true, required: false });
  c.boolean("isActive", "isActive");

  if (partial && !errors.length && Object.keys(data).length === 0) {
    errors.push("No updatable fields provided");
  }
  return { errors, data };
}

function validateVendorInput(body, { partial = false } = {}) {
  const errors = [];
  const data = {};
  if (!isObject(body)) return { errors: ["Request body must be a JSON object"], data };

  const c = makeChecker(body, partial, errors, data);
  c.text("name", "Vendor name", { max: 150 });
  c.text("contactPerson", "Contact person", { max: 100, required: false, allowEmpty: true });
  c.text("phone", "Phone", {
    required: false,
    allowEmpty: true,
    pattern: PHONE_RE,
    patternMsg: "Phone must be 6-20 characters: digits, spaces, +, -, ( )",
  });
  c.text("email", "Email", {
    max: 150,
    required: false,
    allowEmpty: true,
    pattern: EMAIL_RE,
    patternMsg: "Please enter a valid email address",
    transform: (v) => v.toLowerCase(),
  });
  c.text("address", "Address", { max: 300, required: false, allowEmpty: true });

  if (partial && !errors.length && Object.keys(data).length === 0) {
    errors.push("No updatable fields provided");
  }
  return { errors, data };
}

module.exports = { validateProductInput, validateVendorInput };
