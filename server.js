const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");

const PORT = Number(process.env.PORT || 8000);
const HOST = process.env.HOST || "0.0.0.0";
const ROOT = __dirname;
const DB_PATH = process.env.DB_PATH ? path.resolve(process.env.DB_PATH) : path.join(ROOT, "aim-trainer.sqlite");
const SESSION_DAYS = 30;
const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    region TEXT NOT NULL DEFAULT 'EU',
    avatar TEXT NOT NULL DEFAULT 'orbit',
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS scores (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    display_name TEXT NOT NULL,
    mode TEXT NOT NULL,
    difficulty TEXT NOT NULL,
    scenario TEXT NOT NULL DEFAULT 'standard',
    duration_ms INTEGER NOT NULL,
    score REAL NOT NULL,
    accuracy REAL NOT NULL DEFAULT 0,
    best_combo INTEGER NOT NULL DEFAULT 0,
    season TEXT NOT NULL,
    region TEXT NOT NULL DEFAULT 'EU',
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_scores_filter ON scores(mode, difficulty, scenario, duration_ms, season, score DESC);
  CREATE TABLE IF NOT EXISTS friendships (
    id TEXT PRIMARY KEY,
    requester_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    addressee_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL,
    UNIQUE(requester_id, addressee_id)
  );
  CREATE TABLE IF NOT EXISTS custom_scenarios (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    config_json TEXT NOT NULL,
    share_code TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL
  );
`);

const allowedModes = new Set(["flicking", "tracking", "switching"]);
const allowedDifficulties = new Set(["easy", "medium", "hard"]);
const allowedScenarios = new Set(["standard", "precision", "rush", "vanish", "decoy", "reflex", "survival"]);

function send(res, status, body, headers = {}) {
  const payload = typeof body === "string" ? body : JSON.stringify(body);
  res.writeHead(status, { "Content-Type": typeof body === "string" ? "text/plain; charset=utf-8" : "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers });
  res.end(payload);
}

function json(res, status, body) { send(res, status, body, { "Access-Control-Allow-Origin": "*" }); }

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => { data += chunk; if (data.length > 1_000_000) reject(new Error("Payload trop volumineux.")); });
    req.on("end", () => { try { resolve(data ? JSON.parse(data) : {}); } catch { reject(new Error("JSON invalide.")); } });
    req.on("error", reject);
  });
}

function hashPassword(password, salt = crypto.randomBytes(16)) {
  return { salt: salt.toString("base64url"), hash: crypto.scryptSync(password, salt, 64).toString("base64url") };
}

function verifyPassword(password, saltText, expected) {
  const actual = Buffer.from(hashPassword(password, Buffer.from(saltText, "base64url")).hash, "base64url");
  const wanted = Buffer.from(expected, "base64url");
  return actual.length === wanted.length && crypto.timingSafeEqual(actual, wanted);
}

function seasonKey(date = new Date()) { return `${date.getUTCFullYear()}-S${date.getUTCMonth() < 6 ? 1 : 2}`; }
function id() { return crypto.randomUUID(); }
function tokenHash(token) { return crypto.createHash("sha256").update(token).digest("hex"); }
function authUser(req) {
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const row = db.prepare("SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>? ").get(tokenHash(token), new Date().toISOString());
  return row || null;
}
function publicUser(user) { return { id: user.id, kind: "user", displayName: user.display_name, email: user.email, region: user.region, avatar: user.avatar, createdAt: user.created_at }; }
function issueSession(user) {
  const token = crypto.randomBytes(32).toString("base64url");
  const expiry = new Date(Date.now() + SESSION_DAYS * 86400000).toISOString();
  db.prepare("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)").run(tokenHash(token), user.id, expiry);
  return { token, expiresAt: expiry, user: publicUser(user) };
}
function cleanText(value, max) { return String(value || "").trim().slice(0, max); }
function validScore(body) {
  const duration = Number(body.durationMs);
  const score = Number(body.score);
  return allowedModes.has(body.mode) && allowedDifficulties.has(body.difficulty) && allowedScenarios.has(body.scenario || "standard") && Number.isFinite(duration) && duration >= 10_000 && duration <= 600_000 && Number.isFinite(score) && score >= 0 && score <= 1_000_000;
}

async function route(req, res, url) {
  if (req.method === "OPTIONS") return json(res, 204, {});
  if (url.pathname === "/api/health") return json(res, 200, { ok: true, season: seasonKey(), database: "sqlite" });

  if (url.pathname === "/api/auth/signup" && req.method === "POST") {
    const body = await parseBody(req);
    const email = cleanText(body.email, 160).toLowerCase();
    const displayName = cleanText(body.displayName, 24);
    const password = String(body.password || "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || displayName.length < 2 || password.length < 8) return json(res, 400, { error: "Informations de compte invalides." });
    if (db.prepare("SELECT id FROM users WHERE email=?").get(email)) return json(res, 409, { error: "Cet email est déjà utilisé." });
    const userId = id(); const createdAt = new Date().toISOString(); const pass = hashPassword(password);
    db.prepare("INSERT INTO users(id,email,display_name,password_hash,password_salt,created_at) VALUES(?,?,?,?,?,?)").run(userId, email, displayName, pass.hash, pass.salt, createdAt);
    const user = db.prepare("SELECT * FROM users WHERE id=?").get(userId);
    return json(res, 201, issueSession(user));
  }

  if (url.pathname === "/api/auth/login" && req.method === "POST") {
    const body = await parseBody(req); const email = cleanText(body.email, 160).toLowerCase();
    const user = db.prepare("SELECT * FROM users WHERE email=?").get(email);
    if (!user || !verifyPassword(String(body.password || ""), user.password_salt, user.password_hash)) return json(res, 401, { error: "Email ou mot de passe incorrect." });
    return json(res, 200, issueSession(user));
  }

  if (url.pathname === "/api/auth/logout" && req.method === "POST") {
    const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (token) db.prepare("DELETE FROM sessions WHERE token_hash=?").run(tokenHash(token));
    return json(res, 204, {});
  }

  if (url.pathname === "/api/me" && req.method === "GET") {
    const user = authUser(req); return user ? json(res, 200, publicUser(user)) : json(res, 401, { error: "Non connecté." });
  }

  if (url.pathname === "/api/profile" && req.method === "PATCH") {
    const user = authUser(req); if (!user) return json(res, 401, { error: "Connexion requise." });
    const body = await parseBody(req); const displayName = cleanText(body.displayName, 24); const region = cleanText(body.region, 8).toUpperCase(); const avatar = cleanText(body.avatar, 24);
    if (displayName.length < 2 || region.length < 2 || avatar.length < 2) return json(res, 400, { error: "Profil invalide." });
    db.prepare("UPDATE users SET display_name=?, region=?, avatar=? WHERE id=?").run(displayName, region, avatar, user.id);
    return json(res, 200, publicUser(db.prepare("SELECT * FROM users WHERE id=?").get(user.id)));
  }

  if (url.pathname === "/api/profile/search" && req.method === "GET") {
    const user = authUser(req); if (!user) return json(res, 401, { error: "Connexion requise." });
    const query = cleanText(url.searchParams.get("q"), 24);
    if (query.length < 2) return json(res, 400, { error: "Recherche trop courte." });
    const rows = db.prepare("SELECT id,display_name AS displayName,region,avatar FROM users WHERE lower(display_name) LIKE lower(?) AND id<>? ORDER BY display_name LIMIT 20").all(`%${query}%`, user.id);
    return json(res, 200, { entries: rows });
  }

  const profileMatch = url.pathname.match(/^\/api\/profiles\/([^/]+)$/);
  if (profileMatch && req.method === "GET") {
    const target = db.prepare("SELECT id,display_name AS displayName,region,avatar,created_at AS createdAt FROM users WHERE id=?").get(profileMatch[1]);
    if (!target) return json(res, 404, { error: "Profil introuvable." });
    const stats = db.prepare("SELECT mode,COUNT(*) AS sessions,MAX(score) AS best,AVG(accuracy) AS accuracy FROM scores WHERE user_id=? GROUP BY mode").all(target.id);
    return json(res, 200, { profile: target, stats });
  }

  if (url.pathname === "/api/friends" && req.method === "GET") {
    const user = authUser(req); if (!user) return json(res, 401, { error: "Connexion requise." });
    const rows = db.prepare(`SELECT f.id, f.status, f.created_at AS createdAt, u.id AS userId, u.display_name AS displayName, u.region, u.avatar, CASE WHEN f.requester_id=? THEN 'outgoing' ELSE 'incoming' END AS direction FROM friendships f JOIN users u ON u.id=CASE WHEN f.requester_id=? THEN f.addressee_id ELSE f.requester_id END WHERE f.requester_id=? OR f.addressee_id=? ORDER BY f.created_at DESC`).all(user.id, user.id, user.id, user.id);
    return json(res, 200, { entries: rows });
  }

  if (url.pathname === "/api/friends/request" && req.method === "POST") {
    const user = authUser(req); if (!user) return json(res, 401, { error: "Connexion requise." });
    const body = await parseBody(req); const targetId = cleanText(body.userId, 80);
    if (!targetId || targetId === user.id || !db.prepare("SELECT id FROM users WHERE id=?").get(targetId)) return json(res, 400, { error: "Joueur introuvable." });
    try { db.prepare("INSERT INTO friendships(id,requester_id,addressee_id,created_at) VALUES(?,?,?,?)").run(id(), user.id, targetId, new Date().toISOString()); } catch { return json(res, 409, { error: "Invitation déjà envoyée." }); }
    return json(res, 201, { ok: true });
  }

  if (url.pathname === "/api/friends/respond" && req.method === "POST") {
    const user = authUser(req); if (!user) return json(res, 401, { error: "Connexion requise." });
    const body = await parseBody(req); const status = body.accept ? "accepted" : "declined";
    const friendship = db.prepare("SELECT id FROM friendships WHERE id=? AND addressee_id=? AND status='pending'").get(cleanText(body.friendshipId, 80), user.id);
    if (!friendship) return json(res, 404, { error: "Invitation introuvable." });
    db.prepare("UPDATE friendships SET status=? WHERE id=?").run(status, friendship.id); return json(res, 200, { ok: true, status });
  }

  if (url.pathname === "/api/scenarios" && req.method === "GET") {
    const user = authUser(req); if (!user) return json(res, 401, { error: "Connexion requise." });
    const rows = db.prepare("SELECT id,name,config_json AS config,share_code AS shareCode,created_at AS createdAt FROM custom_scenarios WHERE user_id=? ORDER BY created_at DESC").all(user.id).map((row) => ({ ...row, config: JSON.parse(row.config) }));
    return json(res, 200, { entries: rows });
  }

  if (url.pathname === "/api/scenarios" && req.method === "POST") {
    const user = authUser(req); if (!user) return json(res, 401, { error: "Connexion requise." });
    const body = await parseBody(req); const name = cleanText(body.name, 32); const config = body.config && typeof body.config === "object" ? body.config : null;
    if (name.length < 2 || !config) return json(res, 400, { error: "Scénario invalide." });
    const shareCode = crypto.randomBytes(5).toString("base64url"); const scenarioId = id();
    db.prepare("INSERT INTO custom_scenarios(id,user_id,name,config_json,share_code,created_at) VALUES(?,?,?,?,?,?)").run(scenarioId, user.id, name, JSON.stringify(config), shareCode, new Date().toISOString());
    return json(res, 201, { id: scenarioId, name, config, shareCode });
  }

  const scenarioMatch = url.pathname.match(/^\/api\/scenarios\/share\/([^/]+)$/);
  if (scenarioMatch && req.method === "GET") {
    const row = db.prepare("SELECT name,config_json AS config,share_code AS shareCode,created_at AS createdAt FROM custom_scenarios WHERE share_code=?").get(scenarioMatch[1]);
    return row ? json(res, 200, { ...row, config: JSON.parse(row.config) }) : json(res, 404, { error: "Scénario introuvable." });
  }

  if (url.pathname === "/api/scores" && req.method === "POST") {
    const user = authUser(req); if (!user) return json(res, 401, { error: "Connexion requise pour synchroniser un score." });
    const body = await parseBody(req); if (!validScore(body)) return json(res, 400, { error: "Score invalide." });
    const createdAt = new Date().toISOString();
    db.prepare("INSERT INTO scores(id,user_id,display_name,mode,difficulty,scenario,duration_ms,score,accuracy,best_combo,season,region,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)").run(id(), user.id, user.display_name, body.mode, body.difficulty, body.scenario || "standard", Number(body.durationMs), Number(body.score), Number(body.accuracy || 0), Number(body.bestCombo || 0), seasonKey(), user.region, createdAt);
    return json(res, 201, { ok: true, season: seasonKey() });
  }

  if (url.pathname === "/api/health" && req.method === "GET") {
    return json(res, 200, { ok: true, status: "healthy" });
  }

  if (url.pathname === "/api/leaderboard" && req.method === "GET") {
    const mode = url.searchParams.get("mode"); const difficulty = url.searchParams.get("difficulty"); const scenario = url.searchParams.get("scenario"); const duration = Number(url.searchParams.get("duration")); const season = url.searchParams.get("season") || seasonKey(); const region = url.searchParams.get("region");
    const clauses = ["season=?"]; const args = [season];
    if (allowedModes.has(mode)) { clauses.push("mode=?"); args.push(mode); } if (allowedDifficulties.has(difficulty)) { clauses.push("difficulty=?"); args.push(difficulty); } if (allowedScenarios.has(scenario)) { clauses.push("scenario=?"); args.push(scenario); } if (Number.isFinite(duration) && duration > 0) { clauses.push("duration_ms=?"); args.push(duration); } if (region) { clauses.push("region=?"); args.push(cleanText(region, 8).toUpperCase()); }
    const rows = db.prepare(`SELECT display_name AS displayName, mode, difficulty, scenario, duration_ms AS durationMs, score, accuracy, best_combo AS bestCombo, region, created_at AS createdAt FROM scores WHERE ${clauses.join(" AND ")} ORDER BY score DESC, created_at ASC LIMIT 100`).all(...args);
    return json(res, 200, { season, entries: rows });
  }

  return null;
}

function staticFile(urlPath, res) {
  const relative = urlPath === "/" ? "index.html" : urlPath.replace(/^\//, "");
  const filename = path.resolve(ROOT, relative);
  if (!filename.startsWith(path.resolve(ROOT) + path.sep) || !fs.existsSync(filename) || fs.statSync(filename).isDirectory()) return send(res, 404, "Not found");
  const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json" };
  res.writeHead(200, { "Content-Type": types[path.extname(filename)] || "application/octet-stream", "Cache-Control": "no-cache" }); fs.createReadStream(filename).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try { const url = new URL(req.url, `http://${req.headers.host || "localhost"}`); const handled = await route(req, res, url); if (handled !== null) return; if (url.pathname.startsWith("/api/")) return json(res, 404, { error: "Route introuvable." }); staticFile(url.pathname, res); }
  catch (error) { console.error(error); if (!res.headersSent) json(res, 500, { error: "Erreur interne du serveur." }); }
});

server.listen(PORT, HOST, () => console.log(`ThriveAim server ready on http://${HOST}:${PORT}`));
