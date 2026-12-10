#!/usr/bin/env node
// Tabstead sync server. No dependencies: Node 22.13+ (built-in SQLite).
//
//   node server.js                    run the server
//   node server.js adduser <name>     create a user or change their password
//                                     (password from TABSTEAD_PASSWORD or a prompt)
//
// Environment:
//   PORT (8787), HOST (127.0.0.1), TABSTEAD_DB (./data/tabstead.db)
//   TABSTEAD_USER + TABSTEAD_PASSWORD   the account. Applied at every start: the user is
//                                       created if missing, and a changed password
//                                       replaces the old one (signing browsers out).
//   PUID / PGID (1000)                  when started as root (the container default),
//                                       own the data directory as this user and
//                                       switch to it before doing anything else
//   TRUST_PROXY=1                       take the client address from X-Forwarded-For
//   CLIENT_IP_HEADER                    or from this header (e.g. cf-connecting-ip)
//
// Run it behind a TLS-terminating proxy (Caddy, nginx); see the README.

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { DatabaseSync } from "node:sqlite";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || "127.0.0.1";
const DB_PATH = process.env.TABSTEAD_DB || path.join(process.cwd(), "data", "tabstead.db");
const MAX_BODY = 16 * 1024 * 1024;
const KINDS = new Set(["workspace", "layout", "settings"]);

// Started as root (the container default): make the data directory ours and
// give up root before touching the database or the network. This is what
// lets a fresh volume or an empty bind mount work without any setup.
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
if (process.getuid?.() === 0) {
  const uid = Number(process.env.PUID || 1000);
  const gid = Number(process.env.PGID || 1000);
  const dir = path.dirname(DB_PATH);
  for (const entry of [dir, ...fs.readdirSync(dir).map((name) => path.join(dir, name))]) fs.chownSync(entry, uid, gid);
  process.setgroups([gid]);
  process.setgid(gid);
  process.setuid(uid);
}
const db = new DatabaseSync(DB_PATH);
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL,
    salt TEXT NOT NULL, hash TEXT NOT NULL, rev INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS tokens (
    token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, label TEXT, created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS records (
    user_id INTEGER NOT NULL, id TEXT NOT NULL, kind TEXT NOT NULL, data TEXT,
    updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, rev INTEGER NOT NULL,
    PRIMARY KEY (user_id, id)
  );
  CREATE INDEX IF NOT EXISTS records_rev ON records (user_id, rev);
  CREATE TABLE IF NOT EXISTS devices (
    user_id INTEGER NOT NULL, device_id TEXT NOT NULL, name TEXT, last_seen INTEGER NOT NULL, open TEXT,
    PRIMARY KEY (user_id, device_id)
  );
`);

// ---- users -----------------------------------------------------------------

const hashPassword = (password, salt) => scryptSync(password, salt, 64).toString("hex");
const sha256 = (text) => createHash("sha256").update(text).digest("hex");

function setUser(username, password) {
  if (!username || !password) throw new Error("username and password are required");
  if (password.length < 8) throw new Error("password must be at least 8 characters");
  const salt = randomBytes(16).toString("hex");
  const hash = hashPassword(password, salt);
  const existing = db.prepare("SELECT id FROM users WHERE username = ?").get(username);
  if (existing) {
    db.prepare("UPDATE users SET salt = ?, hash = ? WHERE id = ?").run(salt, hash, existing.id);
    db.prepare("DELETE FROM tokens WHERE user_id = ?").run(existing.id); // sign out everywhere
    return "updated";
  }
  db.prepare("INSERT INTO users (username, salt, hash) VALUES (?, ?, ?)").run(username, salt, hash);
  return "created";
}

function checkPassword(username, password) {
  const user = db.prepare("SELECT * FROM users WHERE username = ?").get(String(username || ""));
  // Hash even when the user is unknown so timing doesn't reveal which names exist.
  const hash = Buffer.from(hashPassword(String(password || ""), user?.salt || "0".repeat(32)), "hex");
  const expected = user ? Buffer.from(user.hash, "hex") : Buffer.alloc(64);
  return timingSafeEqual(hash, expected) && user ? user : null;
}

function userForToken(req) {
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || "");
  if (!m) return null;
  return db.prepare("SELECT u.* FROM tokens t JOIN users u ON u.id = t.user_id WHERE t.token_hash = ?").get(sha256(m[1])) || null;
}

// ---- login throttling ------------------------------------------------------

const failures = new Map(); // address → { count, until }
function clientAddress(req) {
  // CLIENT_IP_HEADER names a header your proxy sets itself and clients can't
  // forge (e.g. cf-connecting-ip behind Cloudflare). It wins over TRUST_PROXY.
  const header = (process.env.CLIENT_IP_HEADER || "").toLowerCase();
  if (header) {
    const value = String(req.headers[header] || "").trim();
    if (value) return value;
  }
  if (process.env.TRUST_PROXY === "1") {
    const forwarded = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
    if (forwarded) return forwarded;
  }
  return req.socket.remoteAddress || "unknown";
}
function throttled(address) {
  const f = failures.get(address);
  return f && f.until > Date.now();
}
function noteFailure(address) {
  const f = failures.get(address) || { count: 0, until: 0 };
  f.count++;
  if (f.count >= 5) f.until = Date.now() + Math.min(15 * 60_000, 30_000 * 2 ** (f.count - 5));
  failures.set(address, f);
  if (failures.size > 10_000) failures.clear();
}

// ---- sync ------------------------------------------------------------------

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const toWire = (row) => ({
  id: row.id,
  kind: row.kind,
  data: row.data == null ? null : JSON.parse(row.data),
  updatedAt: row.updated_at,
  deleted: !!row.deleted,
  rev: row.rev,
});

function validChange(c) {
  return (
    c &&
    typeof c.id === "string" &&
    c.id.length > 0 &&
    c.id.length <= 64 &&
    KINDS.has(c.kind) &&
    Number.isSafeInteger(c.updatedAt) &&
    c.updatedAt > 0
  );
}

function sync(user, body) {
  const since = Number.isSafeInteger(body.since) && body.since >= 0 ? body.since : 0;
  const changes = Array.isArray(body.changes) ? body.changes : [];
  if (changes.length > 20_000) throw new HttpError(400, "Too many changes in one request.");
  if (!changes.every(validChange)) throw new HttpError(400, "Malformed change.");

  db.exec("BEGIN IMMEDIATE");
  try {
    let rev = db.prepare("SELECT rev FROM users WHERE id = ?").get(user.id).rev;
    // The client has seen revisions we don't have: our database is newer/emptier
    // than its memory. Ask it to send everything again.
    if (since > rev) {
      db.exec("COMMIT");
      return { resync: true, rev, changes: [], accepted: [], devices: [] };
    }

    const get = db.prepare("SELECT updated_at FROM records WHERE user_id = ? AND id = ?");
    const put = db.prepare(
      `INSERT INTO records (user_id, id, kind, data, updated_at, deleted, rev) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (user_id, id) DO UPDATE SET
         kind = excluded.kind, data = excluded.data, updated_at = excluded.updated_at,
         deleted = excluded.deleted, rev = excluded.rev`
    );
    const accepted = [];
    for (const c of changes) {
      const existing = get.get(user.id, c.id);
      if (existing && existing.updated_at >= c.updatedAt) continue; // ours is as new or newer
      rev++;
      put.run(user.id, c.id, c.kind, JSON.stringify(c.data ?? null), c.updatedAt, c.deleted ? 1 : 0, rev);
      accepted.push(c.id);
    }
    if (accepted.length) db.prepare("UPDATE users SET rev = ? WHERE id = ?").run(rev, user.id);

    const mine = new Set(accepted);
    const out = db
      .prepare("SELECT * FROM records WHERE user_id = ? AND rev > ? ORDER BY rev")
      .all(user.id, since)
      .filter((row) => !mine.has(row.id))
      .map(toWire);

    const now = Date.now();
    if (typeof body.deviceId === "string" && body.deviceId.length <= 64) {
      const open = Array.isArray(body.open) ? body.open.filter((x) => typeof x === "string").slice(0, 500) : [];
      db.prepare(
        `INSERT INTO devices (user_id, device_id, name, last_seen, open) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (user_id, device_id) DO UPDATE SET name = excluded.name, last_seen = excluded.last_seen, open = excluded.open`
      ).run(user.id, body.deviceId, String(body.deviceName || "Browser").slice(0, 80), now, JSON.stringify(open));
    }
    const devices = db
      .prepare("SELECT * FROM devices WHERE user_id = ? AND device_id != ? AND last_seen > ?")
      .all(user.id, String(body.deviceId || ""), now - 30 * 24 * 3600_000)
      .map((d) => ({ id: d.device_id, name: d.name, lastSeen: d.last_seen, open: JSON.parse(d.open || "[]") }));

    db.exec("COMMIT");
    return { rev, changes: out, accepted, devices };
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

// ---- http ------------------------------------------------------------------

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new HttpError(413, "Request too large."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (!chunks.length) return resolve({});
      try {
        const json = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        resolve(json && typeof json === "object" ? json : {});
      } catch {
        reject(new HttpError(400, "Body is not valid JSON."));
      }
    });
    req.on("error", reject);
  });
}

async function route(req) {
  const { pathname } = new URL(req.url, "http://x");
  if (req.method === "GET" && pathname === "/api/health") return { ok: true };

  if (req.method === "POST" && pathname === "/api/login") {
    const address = clientAddress(req);
    if (throttled(address)) throw new HttpError(429, "Too many failed sign-ins. Try again later.");
    const body = await readBody(req);
    const user = checkPassword(body.username, body.password);
    if (!user) {
      noteFailure(address);
      throw new HttpError(401, "Wrong username or password.");
    }
    failures.delete(address);
    const token = randomBytes(32).toString("base64url");
    db.prepare("INSERT INTO tokens (token_hash, user_id, label, created_at) VALUES (?, ?, ?, ?)").run(
      sha256(token),
      user.id,
      String(body.deviceName || "").slice(0, 80),
      Date.now()
    );
    return { token };
  }

  const user = userForToken(req);
  if (!user) throw new HttpError(401, "Not signed in.");

  if (req.method === "POST" && pathname === "/api/sync") return sync(user, await readBody(req));
  if (req.method === "POST" && pathname === "/api/logout") {
    const token = /^Bearer (.+)$/.exec(req.headers.authorization)[1];
    db.prepare("DELETE FROM tokens WHERE token_hash = ?").run(sha256(token));
    return { ok: true };
  }
  if (req.method === "GET" && pathname === "/api/export") {
    const rows = db.prepare("SELECT * FROM records WHERE user_id = ? AND deleted = 0 ORDER BY kind, id").all(user.id);
    return { records: rows.map(toWire) };
  }
  throw new HttpError(404, "Not found.");
}

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, content-type",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-max-age": "86400",
};

function serve() {
  // The environment is the source of truth for the account. A password that
  // already matches is left alone, so a plain restart signs nobody out.
  const { TABSTEAD_USER, TABSTEAD_PASSWORD } = process.env;
  if (TABSTEAD_USER && TABSTEAD_PASSWORD) {
    if (checkPassword(TABSTEAD_USER, TABSTEAD_PASSWORD)) {
      console.log(`User "${TABSTEAD_USER}" is up to date.`);
    } else {
      try {
        const what = setUser(TABSTEAD_USER, TABSTEAD_PASSWORD);
        console.log(what === "created" ? `Created user "${TABSTEAD_USER}".` : `Password for "${TABSTEAD_USER}" changed; browsers have to sign in again.`);
      } catch (err) {
        console.error(`Cannot set up user "${TABSTEAD_USER}": ${err.message}`);
        process.exit(1);
      }
    }
  } else if (db.prepare("SELECT COUNT(*) AS n FROM users").get().n === 0) {
    console.log("No users yet. Set TABSTEAD_USER and TABSTEAD_PASSWORD, or run: node server.js adduser <name>");
  }

  const server = http.createServer(async (req, res) => {
    if (req.method === "OPTIONS") {
      res.writeHead(204, CORS).end();
      return;
    }
    let status = 200;
    let payload;
    try {
      payload = await route(req);
    } catch (err) {
      status = err instanceof HttpError ? err.status : 500;
      if (status === 500) console.error(err);
      payload = { error: status === 500 ? "Internal error." : err.message };
    }
    res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store", ...CORS });
    res.end(JSON.stringify(payload));
  });
  server.listen(PORT, HOST, () => console.log(`Tabstead server on http://${HOST}:${PORT} (database: ${DB_PATH})`));
  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, () => {
      server.close();
      db.close();
      process.exit(0);
    });
  }
}

async function promptPassword() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stderr, terminal: true });
  rl._writeToOutput = (text) => {
    if (text.includes("\n")) process.stderr.write("\n");
  };
  process.stderr.write("Password: ");
  const answer = await new Promise((resolve) => rl.question("", resolve));
  rl.close();
  return answer;
}

const [command, argument] = process.argv.slice(2);
if (command === "adduser") {
  try {
    if (!argument) throw new Error("usage: node server.js adduser <name>");
    const password = process.env.TABSTEAD_PASSWORD || (await promptPassword());
    console.log(`User "${argument}" ${setUser(argument, password)}.`);
  } catch (err) {
    console.error("Error: " + err.message);
    process.exitCode = 1;
  }
  db.close();
} else if (command) {
  console.error(`Unknown command "${command}". Usage: node server.js [adduser <name>]`);
  process.exitCode = 1;
} else {
  serve();
}
