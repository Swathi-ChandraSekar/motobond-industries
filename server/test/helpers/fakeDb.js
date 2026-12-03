/**
 * In-memory stand-in for MongoDB + Mongoose, for tests (no server needed).
 *
 * - Uses the REAL schemas: required/min/enum/pre-validate hooks and unique
 *   indexes (sku, rollId) behave as in the app.
 * - Sessions simulate transactions the way Mongo does:
 *     * writes made WITH the session are staged, invisible to non-session
 *       reads, and applied only on commit; abort/throw discards them;
 *     * writes made WITHOUT the session hit the database immediately and
 *       are NOT rolled back (so a forgotten `{ session }` shows up as leftovers).
 * - Fault injection: db.failWrite({ model, onNth, error }) throws on the
 *   Nth write to that model, to simulate a crash halfway through.
 *
 * Supported: findById, findOne, find, countDocuments, insertMany, create,
 * updateOne, findOneAndUpdate (with $set/$inc and $gt/$gte/$lt/$lte/$in/$ne
 * filters), plus .session() .lean() .sort() .skip() .limit() .exec() on queries.
 */
const mongoose = require("mongoose");

const { ObjectId } = mongoose.Types;

const clone = (v) => {
  if (v instanceof ObjectId) return new ObjectId(v.toString());
  if (v instanceof Date) return new Date(v.getTime());
  if (v instanceof Map) return new Map([...v].map(([k, x]) => [k, clone(x)]));
  if (Array.isArray(v)) return v.map(clone);
  if (v && typeof v === "object") {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clone(x)]));
  }
  return v;
};
const same = (a, b) => String(a) === String(b);

function matchesOp(value, cond) {
  if (cond instanceof RegExp) return typeof value === "string" && cond.test(value);
  if (cond && typeof cond === "object" && !(cond instanceof ObjectId) && !(cond instanceof Date)
      && Object.keys(cond).some((k) => k.startsWith("$"))) {
    return Object.entries(cond).every(([op, x]) => {
      switch (op) {
        case "$gt": return value > x;
        case "$gte": return value >= x;
        case "$lt": return value < x;
        case "$lte": return value <= x;
        case "$ne": return !same(value, x);
        case "$eq": return same(value, x);
        case "$in": return x.some((y) => same(value, y));
        default: throw new Error(`fakeDb: unsupported operator ${op}`);
      }
    });
  }
  return same(value, cond);
}
const matches = (doc, filter = {}) =>
  Object.entries(filter).every(([k, c]) =>
    k === "$or" ? c.some((f) => matches(doc, f)) : matchesOp(doc[k], c)
  );


function evalExpr(e, doc) {
  if (typeof e === "string" && e.startsWith("$")) return doc[e.slice(1)];
  if (e === null || typeof e !== "object" || Array.isArray(e) || e instanceof ObjectId) return e;
  const [op, raw] = Object.entries(e)[0];
  const a = (Array.isArray(raw) ? raw : [raw]).map((x) => evalExpr(x, doc));
  switch (op) {
    case "$divide": return a[0] / a[1];
    case "$multiply": return a.reduce((x, y) => x * y, 1);
    case "$add": return a.reduce((x, y) => x + y, 0);
    case "$gt": return a[0] > a[1];
    case "$gte": return a[0] >= a[1];
    case "$cond": return a[0] ? a[1] : a[2];
    default: throw new Error(`fakeDb: unsupported expression ${op}`);
  }
}

// Minimal aggregation pipeline: $match, $group ($sum only), $sort, $limit
function runPipeline(docs, pipeline) {
  let rows = docs.map(clone);
  for (const stage of pipeline) {
    const [name, spec] = Object.entries(stage)[0];
    if (name === "$match") rows = rows.filter((d) => matches(d, spec));
    else if (name === "$group") {
      const groups = new Map();
      for (const d of rows) {
        const key = evalExpr(spec._id, d);
        const k = String(key);
        if (!groups.has(k)) groups.set(k, { _id: key, _acc: {} });
        const g = groups.get(k);
        for (const [field, acc] of Object.entries(spec)) {
          if (field === "_id") continue;
          const [op, expr] = Object.entries(acc)[0];
          if (op !== "$sum") throw new Error(`fakeDb: unsupported accumulator ${op}`);
          const v = evalExpr(expr, d);
          g._acc[field] = (g._acc[field] || 0) + (typeof v === "number" ? v : 0);
        }
      }
      rows = [...groups.values()].map((g) => ({ _id: g._id, ...g._acc }));
    } else if (name === "$sort") {
      const [[k, dir]] = Object.entries(spec);
      rows.sort((a, b) => (a[k] > b[k] ? 1 : a[k] < b[k] ? -1 : 0) * (dir < 0 ? -1 : 1));
    } else if (name === "$limit") rows = rows.slice(0, spec);
    else throw new Error(`fakeDb: unsupported pipeline stage ${name}`);
  }
  return rows;
}

function createFakeDb() {
  const models = () => Object.values(mongoose.models);
  const committed = new Map(); // modelName -> Map(idString -> plain doc)
  const originals = [];
  let origStartSession = null;
  let fault = null; // { model, onNth, error, seen }

  const store = (name, session) => {
    const src = session && session._active ? session._view : committed;
    if (!src.has(name)) src.set(name, new Map());
    return src.get(name);
  };

  function makeSession() {
    const s = {
      _active: false,
      _view: null,
      _touched: new Set(),
      inTransaction() { return this._active; },
      startTransaction() {
        if (this._active) throw new Error("Transaction already in progress");
        this._view = new Map([...committed].map(([n, m]) => [n, clone(m)]));
        this._touched = new Set();
        this._active = true;
      },
      async commitTransaction() {
        if (!this._active) throw new Error("No transaction started");
        for (const key of this._touched) {
          const [name, id] = key.split(":");
          const src = this._view.get(name);
          const dst = store(name, null);
          if (src && src.has(id)) dst.set(id, clone(src.get(id)));
          else dst.delete(id);
        }
        this._active = false; this._view = null;
      },
      async abortTransaction() {
        this._active = false; this._view = null; this._touched = new Set();
      },
      async withTransaction(fn) {
        this.startTransaction();
        let out;
        try {
          out = await fn(this);
        } catch (err) {
          await this.abortTransaction();
          throw err;
        }
        await this.commitTransaction();
        return out;
      },
      async endSession() {
        if (this._active) await this.abortTransaction();
      },
    };
    return s;
  }

  function checkFault(modelName) {
    if (!fault || fault.model !== modelName) return;
    fault.seen += 1;
    if (fault.seen === fault.onNth) {
      const err = fault.error;
      fault = null;
      throw err;
    }
  }

  async function insertOne(Model, raw, session, { isSave = false } = {}) {
    const name = Model.modelName;
    const doc = new Model(raw);
    await doc.validate(); // real schema validation
    const obj = clone(doc.toObject({ depopulate: true }));
    delete obj.__v;
    const ts = Model.schema.options.timestamps;
    if (ts) {
      const now = new Date();
      if (!isSave && (ts === true || ts.createdAt)) obj.createdAt = now;
      if (ts === true || ts.updatedAt) obj.updatedAt = now;
    }
    checkFault(name);
    const target = store(name, session);
    for (const [path, type] of Object.entries(Model.schema.paths)) {
      if (type.options && type.options.unique) {
        for (const other of target.values()) {
          if (other[path] === obj[path] && !(isSave && same(other._id, obj._id))) {
            const e = new Error(
              `E11000 duplicate key error collection: ${name} index: ${path}_1 dup key: { ${path}: "${obj[path]}" }`
            );
            e.code = 11000;
            throw e;
          }
        }
      }
    }
    target.set(String(obj._id), obj);
    if (session && session._active) session._touched.add(`${name}:${obj._id}`);
    return obj;
  }

  class FakeQuery {
    constructor(Model, run) {
      this.Model = Model; this._run = run; this._session = null; this._lean = false;
    }
    session(s) { this._session = s; return this; }
    lean() { this._lean = true; return this; }
    sort(spec) { this._sort = spec; return this; }
    skip(n) { this._skip = n; return this; }
    limit(n) { this._limit = n; return this; }
    select() { return this; } // projection is not simulated; controllers must pick fields explicitly
    exec() { return this._execute(); }
    then(res, rej) { return this._execute().then(res, rej); }
    async _execute() {
      let out = await this._run(this._session);
      if (Array.isArray(out) && this._sort) {
        const keys = Object.entries(this._sort);
        out = [...out].sort((a, b) => {
          for (const [k, dir] of keys) {
            const av = a[k] instanceof ObjectId ? String(a[k]) : a[k];
            const bv = b[k] instanceof ObjectId ? String(b[k]) : b[k];
            if (av > bv) return dir < 0 ? -1 : 1;
            if (av < bv) return dir < 0 ? 1 : -1;
          }
          return 0;
        });
      }
      if (Array.isArray(out) && this._skip) out = out.slice(this._skip);
      if (Array.isArray(out) && this._limit) out = out.slice(0, this._limit);
      const shape = (d) => (d == null ? d : this._lean ? clone(d) : this.Model.hydrate(clone(d)));
      return Array.isArray(out) ? out.map(shape) : typeof out === "number" ? out : shape(out);
    }
  }

  function applyUpdate(obj, update) {
    for (const [op, fields] of Object.entries(update)) {
      if (op === "$set") Object.assign(obj, fields);
      else if (op === "$inc") for (const [k, v] of Object.entries(fields)) obj[k] = (obj[k] || 0) + v;
      else throw new Error(`fakeDb: unsupported update operator ${op}`);
    }
    if (obj.updatedAt) obj.updatedAt = new Date();
  }

  function patch(Model, name, fn) {
    originals.push([Model, name, Object.getOwnPropertyDescriptor(Model, name)]);
    Model[name] = fn;
  }

  const api = {
    install() {
      origStartSession = mongoose.startSession;
      mongoose.startSession = async () => makeSession();
      for (const Model of models()) {
        const name = Model.modelName;
        patch(Model, "findById", (id) =>
          new FakeQuery(Model, async (s) => store(name, s).get(String(id)) || null));
        patch(Model, "findOne", (f) =>
          new FakeQuery(Model, async (s) => [...store(name, s).values()].find((d) => matches(d, f)) || null));
        patch(Model, "find", (f) =>
          new FakeQuery(Model, async (s) => [...store(name, s).values()].filter((d) => matches(d, f))));
        patch(Model, "countDocuments", (f) =>
          new FakeQuery(Model, async (s) => [...store(name, s).values()].filter((d) => matches(d, f)).length));
        patch(Model, "insertMany", async (docs, opts = {}) => {
          const arr = Array.isArray(docs) ? docs : [docs];
          const out = [];
          for (const d of arr) out.push(Model.hydrate(clone(await insertOne(Model, d, opts.session))));
          return out;
        });
        patch(Model, "create", async (docs, opts = {}) => {
          const arr = Array.isArray(docs) ? docs : [docs];
          const out = [];
          for (const d of arr) out.push(Model.hydrate(clone(await insertOne(Model, d, opts.session))));
          return Array.isArray(docs) ? out : out[0];
        });
        patch(Model, "aggregate", (pipeline) => {
          const q = new FakeQuery(Model, async (s) => runPipeline([...store(name, s).values()], pipeline));
          q._lean = true;
          return q;
        });
        patch(Model, "deleteOne", (f, opts = {}) =>
          new FakeQuery(Model, async (s) => {
            const sess = opts.session || s;
            const m = store(name, sess);
            const hit = [...m.values()].find((d) => matches(d, f));
            if (!hit) return { deletedCount: 0 };
            m.delete(String(hit._id));
            if (sess && sess._active) sess._touched.add(`${name}:${hit._id}`);
            return { deletedCount: 1 };
          }));
        patch(Model, "exists", (f) =>
          new FakeQuery(Model, async (s) => {
            const hit = [...store(name, s).values()].find((d) => matches(d, f));
            return hit ? { _id: hit._id } : null;
          }));
        {
          const orig = Object.getOwnPropertyDescriptor(Model.prototype, "save");
          originals.push([Model.prototype, "save", orig]);
          Model.prototype.save = async function (opts = {}) {
            const obj = await insertOne(Model, this.toObject({ depopulate: true }), opts.session, { isSave: true });
            const keep = store(name, opts.session).get(String(obj._id));
            if (keep && !this.isNew && keep.createdAt === undefined && this.createdAt) keep.createdAt = this.createdAt;
            return this;
          };
        }
        patch(Model, "updateOne", (f, u, opts = {}) =>
          new FakeQuery(Model, async (s) => {
            const sess = opts.session || s;
            const hit = [...store(name, sess).values()].find((d) => matches(d, f));
            if (hit) { checkFault(name); applyUpdate(hit, u); if (sess && sess._active) sess._touched.add(`${name}:${hit._id}`); }
            return hit ? { matchedCount: 1, modifiedCount: 1 } : { matchedCount: 0, modifiedCount: 0 };
          }));
        patch(Model, "findOneAndUpdate", (f, u, opts = {}) =>
          new FakeQuery(Model, async (s) => {
            const sess = opts.session || s;
            const hit = [...store(name, sess).values()].find((d) => matches(d, f));
            if (!hit) return null;
            const before = clone(hit);
            checkFault(name);
            applyUpdate(hit, u);
            if (sess && sess._active) sess._touched.add(`${name}:${hit._id}`);
            return opts.new || opts.returnDocument === "after" ? hit : before;
          }));
      }
      return api;
    },
    uninstall() {
      for (const [Model, name, desc] of originals.reverse()) {
        if (desc) Object.defineProperty(Model, name, desc); else delete Model[name];
      }
      originals.length = 0;
      if (origStartSession) mongoose.startSession = origStartSession;
    },
    reset() { committed.clear(); fault = null; },
    /** Insert directly into committed data (test setup), through real validation. */
    async seed(Model, raw) {
      const obj = await insertOne(Model, raw, null);
      return Model.hydrate(clone(obj));
    },
    /** Committed documents of a model (what survives after the call). */
    dump(Model) {
      return [...store(Model.modelName, null).values()].map(clone);
    },
    failWrite({ model, onNth = 1, error = new Error("Simulated write failure") }) {
      fault = { model, onNth, error, seen: 0 };
    },
    snapshot() {
      return JSON.stringify(
        [...committed].filter(([, m]) => m.size).sort(([a], [b]) => a.localeCompare(b)).map(([n, m]) => [n, [...m]])
      );
    },
  };
  return api;
}

module.exports = { createFakeDb };
