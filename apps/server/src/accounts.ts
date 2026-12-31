import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import nodemailer, { type Transporter } from 'nodemailer';

/**
 * Accounts and saved progress: email + password, a password-reset email, and one JSON save per game key.
 * Everything lives in one SQLite file (DATA_DIR, default <repo>/data) that has to be on a Docker volume to survive a redeploy.
 * All settings come from the environment (.env): see .env.example.
 */
const here = path.dirname(fileURLToPath(import.meta.url));
const scrypt = promisify(crypto.scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

const dataDir = process.env.DATA_DIR ?? path.resolve(here, '../../../data');
fs.mkdirSync(dataDir, { recursive: true });
const db = new DatabaseSync(path.join(dataDir, 'doggy.sqlite'));
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, hash TEXT NOT NULL, salt TEXT NOT NULL, created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL, created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS resets (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS saves (user_id INTEGER NOT NULL, key TEXT NOT NULL, data TEXT NOT NULL, updated INTEGER NOT NULL, PRIMARY KEY (user_id, key));
  CREATE TABLE IF NOT EXISTS scores (map TEXT NOT NULL, user_id INTEGER NOT NULL, name TEXT NOT NULL, score INTEGER NOT NULL, updated INTEGER NOT NULL, PRIMARY KEY (map, user_id));
`);

const sha = (s: string) => crypto.createHash('sha256').update(s).digest('hex');
const now = () => Date.now();
const SESSION_DAYS = 90, RESET_MINUTES = 60, MAX_KEYS = 40, MAX_SAVE_BYTES = 32 * 1024;
const publicUrl = () => (process.env.PUBLIC_URL ?? `http://localhost:${process.env.PORT ?? 2567}`).replace(/\/$/, '');

// ---------------------------------------------------------------- mail
let transporter: Transporter | null = null;
function mailer() {
  if (transporter || !process.env.SMTP_HOST) return transporter;
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS ?? '' } : undefined,
  });
  return transporter;
}
async function sendReset(email: string, link: string) {
  const t = mailer();
  if (!t) { console.warn(`[accounts] SMTP_HOST is not set: reset link for ${email}: ${link}`); return; }
  await t.sendMail({
    from: process.env.MAIL_FROM ?? process.env.SMTP_USER,
    to: email,
    subject: 'Doggy: đặt lại mật khẩu / reset your password',
    text: `Bấm vào đây để đặt mật khẩu mới (hết hạn sau ${RESET_MINUTES} phút):\n${link}\n\nOpen this link to choose a new password (valid for ${RESET_MINUTES} minutes):\n${link}\n\nNếu không phải bạn yêu cầu, cứ bỏ qua email này. / If this was not you, ignore this email.`,
  });
}

// ---------------------------------------------------------------- helpers
const buckets = new Map<string, { n: number; t: number }>();
/** At most `max` hits per `ms` for this key. */
function limited(key: string, max: number, ms: number) {
  const t = now(), b = buckets.get(key);
  if (!b || t - b.t > ms) { buckets.set(key, { n: 1, t }); return false; }
  return ++b.n > max;
}
setInterval(() => { const t = now(); for (const [k, b] of buckets) if (t - b.t > 3_600_000) buckets.delete(k); }, 600_000).unref();

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const send = (res: ServerResponse, code: number, body: unknown) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
const readJson = (req: IncomingMessage) => new Promise<Record<string, unknown>>((resolve, reject) => {
  let size = 0; const chunks: Buffer[] = [];
  req.on('data', (c: Buffer) => { size += c.length; if (size > 64 * 1024) { reject(new Error('too big')); req.destroy(); } else chunks.push(c); });
  req.on('end', () => { try { const j = JSON.parse(Buffer.concat(chunks).toString() || '{}'); resolve(j && typeof j === 'object' ? j : {}); } catch { reject(new Error('bad json')); } });
  req.on('error', reject);
});
const ipOf = (req: IncomingMessage) => String(req.headers['cf-connecting-ip'] ?? req.headers['x-forwarded-for'] ?? req.socket.remoteAddress ?? '').split(',')[0].trim();

async function hashPw(pw: string, salt: Buffer) { return (await scrypt(pw, salt, 64)).toString('hex'); }
function newSession(userId: number) {
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions (token, user_id, created) VALUES (?, ?, ?)').run(sha(token), userId, now());
  return token;
}
/** Who is asking: the user id behind the Bearer token, or null. */
export function userFor(req: IncomingMessage): { id: number; email: string } | null {
  const h = String(req.headers.authorization ?? ''), m = /^Bearer ([0-9a-f]{64})$/.exec(h);
  if (!m) return null;
  const row = db.prepare('SELECT u.id AS id, u.email AS email, s.created AS created FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?').get(sha(m[1])) as { id: number; email: string; created: number } | undefined;
  if (!row || now() - row.created > SESSION_DAYS * 86_400_000) return null;
  return { id: row.id, email: row.email };
}
/** Same check for a token given as a string (the game rooms get it when a player joins). */
export function userForToken(token: unknown): { id: number; email: string } | null {
  return typeof token === 'string' ? userFor({ headers: { authorization: `Bearer ${token}` } } as IncomingMessage) : null;
}

export function loadSave(userId: number, key: string): string | null {
  const r = db.prepare('SELECT data FROM saves WHERE user_id = ? AND key = ?').get(userId, key) as { data: string } | undefined;
  return r?.data ?? null;
}
export function storeSave(userId: number, key: string, data: string): boolean {
  if (data.length > MAX_SAVE_BYTES) return false;
  const have = db.prepare('SELECT COUNT(*) AS n FROM saves WHERE user_id = ? AND key != ?').get(userId, key) as { n: number };
  if (have.n >= MAX_KEYS) return false;
  db.prepare('INSERT INTO saves (user_id, key, data, updated) VALUES (?, ?, ?, ?) ON CONFLICT(user_id, key) DO UPDATE SET data = excluded.data, updated = excluded.updated').run(userId, key, data, now());
  return true;
}
const MAP = /^[a-z]{2,16}$/, MAX_SCORE = 500_000;
const KEY = /^(doggy\.[a-z0-9]{2,16}\.v1|city)$/;

// ---------------------------------------------------------------- HTTP API
/** Handles /api/*. Returns false for any other URL. */
export function handleApi(req: IncomingMessage, res: ServerResponse): boolean {
  const url = (req.url ?? '').split('?')[0];
  if (!url.startsWith('/api/')) return false;
  void route(req, res, url).catch((e) => { if (!res.headersSent) send(res, 400, { error: e instanceof Error && e.message === 'too big' ? 'Too big' : 'Bad request' }); });
  return true;
}

async function route(req: IncomingMessage, res: ServerResponse, url: string) {
  const ip = ipOf(req), method = req.method ?? 'GET';
  if (limited(`ip:${ip}`, 120, 60_000)) return send(res, 429, { error: 'Too many requests' });

  if (method === 'POST' && (url === '/api/register' || url === '/api/login')) {
    if (limited(`auth:${ip}`, 10, 60_000)) return send(res, 429, { error: 'Thử lại sau ít phút / Try again in a few minutes' });
    const b = await readJson(req), email = String(b.email ?? '').trim().toLowerCase(), pw = String(b.password ?? '');
    if (!EMAIL.test(email) || email.length > 254) return send(res, 400, { error: 'Email không hợp lệ / Invalid email' });
    if (url === '/api/register') {
      if (pw.length < 8 || pw.length > 128) return send(res, 400, { error: 'Mật khẩu 8–128 ký tự / Password must be 8–128 characters' });
      if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) return send(res, 409, { error: 'Email này đã có tài khoản / This email already has an account' });
      const salt = crypto.randomBytes(16);
      const r = db.prepare('INSERT INTO users (email, hash, salt, created) VALUES (?, ?, ?, ?)').run(email, await hashPw(pw, salt), salt.toString('hex'), now());
      return send(res, 200, { token: newSession(Number(r.lastInsertRowid)), email });
    }
    const u = db.prepare('SELECT id, hash, salt FROM users WHERE email = ?').get(email) as { id: number; hash: string; salt: string } | undefined;
    const given = await hashPw(pw, u ? Buffer.from(u.salt, 'hex') : Buffer.alloc(16)); // the same work either way
    if (!u || !crypto.timingSafeEqual(Buffer.from(given, 'hex'), Buffer.from(u.hash, 'hex'))) return send(res, 401, { error: 'Sai email hoặc mật khẩu / Wrong email or password' });
    return send(res, 200, { token: newSession(u.id), email });
  }

  if (method === 'POST' && url === '/api/forgot') {
    const b = await readJson(req), email = String(b.email ?? '').trim().toLowerCase();
    // Always the same answer, so nobody can use this to find out who has an account.
    const ok = () => send(res, 200, { ok: true });
    if (!EMAIL.test(email) || limited(`forgot:${ip}`, 5, 3_600_000) || limited(`forgot:${email}`, 3, 3_600_000)) return ok();
    const u = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as { id: number } | undefined;
    if (u) {
      const token = crypto.randomBytes(32).toString('hex');
      db.prepare('DELETE FROM resets WHERE user_id = ?').run(u.id);
      db.prepare('INSERT INTO resets (token, user_id, expires) VALUES (?, ?, ?)').run(sha(token), u.id, now() + RESET_MINUTES * 60_000);
      sendReset(email, `${publicUrl()}/?reset=${token}`).catch((e) => console.error('[accounts] could not send mail:', e instanceof Error ? e.message : e));
    }
    return ok();
  }

  if (method === 'POST' && url === '/api/reset') {
    if (limited(`reset:${ip}`, 10, 3_600_000)) return send(res, 429, { error: 'Too many tries' });
    const b = await readJson(req), token = String(b.token ?? ''), pw = String(b.password ?? '');
    if (pw.length < 8 || pw.length > 128) return send(res, 400, { error: 'Mật khẩu 8–128 ký tự / Password must be 8–128 characters' });
    const r = /^[0-9a-f]{64}$/.test(token) ? (db.prepare('SELECT user_id, expires FROM resets WHERE token = ?').get(sha(token)) as { user_id: number; expires: number } | undefined) : undefined;
    if (!r || r.expires < now()) return send(res, 400, { error: 'Liên kết đã hết hạn / This link has expired' });
    const salt = crypto.randomBytes(16);
    db.prepare('UPDATE users SET hash = ?, salt = ? WHERE id = ?').run(await hashPw(pw, salt), salt.toString('hex'), r.user_id);
    db.prepare('DELETE FROM resets WHERE user_id = ?').run(r.user_id);
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(r.user_id); // everybody is signed out
    const email = (db.prepare('SELECT email FROM users WHERE id = ?').get(r.user_id) as { email: string }).email;
    return send(res, 200, { token: newSession(r.user_id), email });
  }

  // The leaderboard is public: the best score of each signed-in player on one map, names only (never emails).
  if (method === 'GET' && url === '/api/top') {
    const map = new URLSearchParams((req.url ?? '').split('?')[1] ?? '').get('map') ?? '';
    if (!MAP.test(map)) return send(res, 400, { error: 'Bad map' });
    return send(res, 200, { top: db.prepare('SELECT name, score FROM scores WHERE map = ? ORDER BY score DESC, updated ASC LIMIT 10').all(map) });
  }

  const me = userFor(req);
  if (method === 'GET' && url === '/api/me') return me ? send(res, 200, { email: me.email }) : send(res, 401, { error: 'Not signed in' });
  if (method === 'POST' && url === '/api/logout') {
    const t = /^Bearer ([0-9a-f]{64})$/.exec(String(req.headers.authorization ?? ''))?.[1];
    if (t) db.prepare('DELETE FROM sessions WHERE token = ?').run(sha(t));
    return send(res, 200, { ok: true });
  }
  if (!me) return send(res, 401, { error: 'Not signed in' });

  if (method === 'GET' && url === '/api/saves') {
    const rows = db.prepare('SELECT key, data, updated FROM saves WHERE user_id = ?').all(me.id) as { key: string; data: string; updated: number }[];
    return send(res, 200, { saves: Object.fromEntries(rows.map((r) => [r.key, { data: r.data, updated: r.updated }])) });
  }
  if (method === 'PUT' && url === '/api/score') {
    // The game reports its own score, so this keeps honest players honest; it is not proof against someone who edits the page.
    const b = await readJson(req), map = String(b.map ?? ''), score = Math.floor(Number(b.score)), name = String(b.name ?? '').replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 16) || 'Chó ẩn danh';
    if (!MAP.test(map) || !Number.isFinite(score) || score < 0 || score > MAX_SCORE) return send(res, 400, { error: 'Bad score' });
    db.prepare('INSERT INTO scores (map, user_id, name, score, updated) VALUES (?, ?, ?, ?, ?) ON CONFLICT (map, user_id) DO UPDATE SET name = excluded.name, score = MAX(score, excluded.score), updated = excluded.updated').run(map, me.id, name, score, now());
    return send(res, 200, { ok: true });
  }
  if (method === 'PUT' && url === '/api/save') {
    const b = await readJson(req), key = String(b.key ?? ''), data = typeof b.data === 'string' ? b.data : '';
    if (!KEY.test(key) || !data) return send(res, 400, { error: 'Bad save' });
    try { const j = JSON.parse(data); if (!j || typeof j !== 'object') throw new Error('not an object'); } catch { return send(res, 400, { error: 'Bad save' }); }
    return storeSave(me.id, key, data) ? send(res, 200, { ok: true, updated: now() }) : send(res, 413, { error: 'Save too big' });
  }
  return send(res, 404, { error: 'Not found' });
}
