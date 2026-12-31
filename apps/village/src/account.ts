/**
 * Accounts for every page (the village maps and the big Sài Gòn city share this file).
 * Signed out: nothing changes, progress stays in this browser. Signed in: every save the games write to localStorage
 * (doggy.<map>.v1) is also sent to the server, and a new device gets them back after signing in.
 */
const TOKEN = 'doggy.token', EMAIL = 'doggy.email', TS = 'doggy.ts.';
const SAVE_KEY = /^doggy\.[a-z0-9]{2,16}\.v1$/;
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* private mode */ } };

export const signedIn = () => !!get(TOKEN);
export const accountEmail = () => get(EMAIL);
export const accountToken = () => get(TOKEN);

async function api<T = Record<string, unknown>>(path: string, method = 'GET', body?: unknown): Promise<{ ok: boolean; status: number; data: T }> {
  try {
    const t = get(TOKEN);
    const r = await fetch(path, { method, headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const data = (await r.json().catch(() => ({}))) as T;
    if (r.status === 401 && t && path !== '/api/login') { put(TOKEN, null); put(EMAIL, null); } // the session ran out
    return { ok: r.ok, status: r.status, data };
  } catch {
    return { ok: false, status: 0, data: {} as T };
  }
}

// ---- saving: every write to a save key is also sent to the server (a moment later, once per key)
const pending = new Map<string, ReturnType<typeof setTimeout>>();
function push(key: string) {
  if (!signedIn()) return;
  clearTimeout(pending.get(key));
  pending.set(key, setTimeout(() => { pending.delete(key); const data = get(key); if (data) void api('/api/save', 'PUT', { key, data }); }, 1500));
}
let patched = false;
function watch() {
  if (patched) return; patched = true;
  const set = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k: string, v: string) {
    set.call(this, k, v);
    if (this === localStorage && SAVE_KEY.test(k)) { set.call(this, TS + k, String(Date.now())); push(k); }
  };
  addEventListener('pagehide', () => { for (const k of pending.keys()) { const data = get(k); if (data && signedIn()) void fetch('/api/save', { method: 'PUT', keepalive: true, headers: { 'content-type': 'application/json', authorization: `Bearer ${get(TOKEN)}` }, body: JSON.stringify({ key: k, data }) }); } });
}

/** Brings this browser and the server level: the newer save of each map wins. Returns true if this browser's saves changed. */
export async function syncSaves(): Promise<boolean> {
  if (!signedIn()) return false;
  const r = await api<{ saves?: Record<string, { data: string; updated: number }> }>('/api/saves');
  if (!r.ok || !r.data.saves) return false;
  let changed = false;
  const server = r.data.saves;
  for (const [k, s] of Object.entries(server)) {
    if (!SAVE_KEY.test(k)) continue;
    const mine = get(k), mineAt = Number(get(TS + k) ?? 0);
    if (!mine || s.updated > mineAt) { if (mine !== s.data) { put(k, s.data); changed = true; } put(TS + k, String(s.updated)); }
    else if (mineAt > s.updated) void api('/api/save', 'PUT', { key: k, data: mine });
  }
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (SAVE_KEY.test(k) && !server[k]) void api('/api/save', 'PUT', { key: k, data: get(k)! }); }
  return changed;
}

/** Call before the game builds itself: pulls the saves (waits at most a couple of seconds) so it starts from them. */
export async function initAccount() {
  watch();
  if (!signedIn()) return;
  await Promise.race([syncSaves().then((c) => { if (c) sessionStorage.setItem('doggy.synced', '1'); }), new Promise((ok) => setTimeout(ok, 2500))]);
}

// ---- leaderboard: the best score of each signed-in player on each map
const sent = new Map<string, { at: number; score: number }>();
/** Tells the server this player's score on a map. Signed in only, at most once every 20 s per map, and only when it is higher than the last one sent. */
export function reportScore(map: string, score: number, name: string) {
  if (!signedIn() || !/^[a-z]{2,16}$/.test(map) || score <= 0) return;
  const q = sent.get(map), t = Date.now(); if (q && (score <= q.score || t - q.at < 20_000)) return;
  sent.set(map, { at: t, score }); void api('/api/score', 'PUT', { map, score, name });
}
/** The ten best players on a map (empty when the server is out of reach). */
export async function topScores(map: string): Promise<{ name: string; score: number }[]> {
  const r = await api<{ top?: { name: string; score: number }[] }>('/api/top?map=' + encodeURIComponent(map));
  return r.ok && Array.isArray(r.data.top) ? r.data.top.slice(0, 10).map((q) => ({ name: String(q.name).slice(0, 16), score: Math.max(0, Math.floor(+q.score || 0)) })) : [];
}

// ---- the sign-in window
const CSS = `
#acct-btn{position:fixed;z-index:300;font:700 12px system-ui,sans-serif;padding:6px 11px;border-radius:9px;border:1px solid rgba(0,0,0,.25);background:rgba(255,255,255,.88);color:#1b2733;cursor:pointer;max-width:46vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#acct{position:fixed;inset:0;z-index:400;display:flex;align-items:center;justify-content:center;background:rgba(10,20,30,.55);font:14px/1.4 system-ui,sans-serif}
#acct form{width:min(340px,92vw);background:#fff;color:#1b2733;border-radius:16px;padding:20px;box-shadow:0 10px 40px rgba(0,0,0,.4);display:grid;gap:10px}
#acct h2{margin:0;font-size:19px}#acct p{margin:0;font-size:12.5px;opacity:.75}
#acct input{font:inherit;padding:10px 12px;border-radius:9px;border:1px solid #b8c2cc;width:100%;box-sizing:border-box}
#acct button{font:700 14px system-ui;padding:10px 12px;border-radius:10px;border:0;cursor:pointer;background:#c8321f;color:#fff}
#acct button.alt{background:#fff;color:#1b2733;border:1px solid #b8c2cc}
#acct a{color:#c8321f;cursor:pointer;font-size:13px;text-decoration:underline}
#acct .msg{min-height:18px;font-size:13px;color:#b3261e}#acct .msg.ok{color:#1d7a3a}
#acct .row{display:flex;gap:8px;justify-content:space-between;align-items:center}`;

type Mode = 'login' | 'register' | 'forgot' | 'reset';
/** `reload`: reload the page after signing in or out (the online city joins with the account, so it must join again). */
export function mountAccount(corner: 'tr' | 'tl' | 'bl' | 'br' = 'tr', reload = false) {
  watch();
  const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
  const btn = document.createElement('button'); btn.id = 'acct-btn'; btn.type = 'button';
  const pos = { tr: 'top:10px;right:10px', tl: 'top:10px;left:10px', bl: 'bottom:10px;left:10px', br: 'bottom:10px;right:10px' }[corner];
  btn.style.cssText = pos;
  const label = () => { btn.textContent = signedIn() ? `👤 ${accountEmail() ?? ''}` : '👤 Đăng nhập / Sign in'; };
  label(); document.body.append(btn);
  btn.onclick = () => open(signedIn() ? 'account' : 'login');
  const resetToken = new URLSearchParams(location.search).get('reset');
  if (resetToken && /^[0-9a-f]{64}$/.test(resetToken)) open('reset', resetToken);

  function open(mode: Mode | 'account', token = '') {
    document.getElementById('acct')?.remove();
    const wrap = document.createElement('div'); wrap.id = 'acct';
    const form = document.createElement('form'); wrap.append(form);
    wrap.addEventListener('pointerdown', (e) => { if (e.target === wrap && mode !== 'reset') wrap.remove(); });
    const msg = document.createElement('div'); msg.className = 'msg';
    const say = (t: string, ok = false) => { msg.textContent = t; msg.className = ok ? 'msg ok' : 'msg'; };
    const field = (type: string, name: string, ph: string, auto: string) => { const i = document.createElement('input'); i.type = type; i.name = name; i.placeholder = ph; i.autocomplete = auto as AutoFill; i.required = true; return i; };
    const h = document.createElement('h2'); const sub = document.createElement('p'); form.append(h, sub);
    const link = (t: string, f: () => void) => { const a = document.createElement('a'); a.textContent = t; a.onclick = f; return a; };
    const main = document.createElement('button'); main.type = 'submit';
    const close = document.createElement('button'); close.type = 'button'; close.className = 'alt'; close.textContent = 'Đóng / Close'; close.onclick = () => wrap.remove();
    const done = async (r: { ok: boolean; data: Record<string, unknown> }) => {
      put(TOKEN, String(r.data.token)); put(EMAIL, String(r.data.email)); label(); say('Đang tải tiến trình… / Loading your progress…', true);
      const changed = await syncSaves(); wrap.remove();
      if (new URLSearchParams(location.search).has('reset')) history.replaceState(null, '', location.pathname);
      if (changed || reload) location.reload();
    };
    if (mode === 'account') {
      h.textContent = 'Tài khoản / Account'; sub.textContent = `${accountEmail()} — tiến trình của bạn được lưu trên máy chủ. Your progress is saved on the server.`;
      main.type = 'button'; main.textContent = 'Đăng xuất / Sign out';
      main.onclick = async () => { await api('/api/logout', 'POST'); put(TOKEN, null); put(EMAIL, null); label(); wrap.remove(); if (reload) location.reload(); };
      form.append(main, close);
    } else if (mode === 'login' || mode === 'register') {
      h.textContent = mode === 'login' ? 'Đăng nhập / Sign in' : 'Tạo tài khoản / Create account';
      sub.textContent = mode === 'login' ? 'Để chơi tiếp trên mọi máy. Continue on any device.' : 'Email và mật khẩu (ít nhất 8 ký tự) để lưu tiến trình. Email + password (8+ characters) to save your progress.';
      const em = field('email', 'email', 'Email', 'email'), pw = field('password', 'password', 'Mật khẩu / Password', mode === 'login' ? 'current-password' : 'new-password');
      main.textContent = mode === 'login' ? 'Đăng nhập / Sign in' : 'Tạo tài khoản / Sign up';
      const row = document.createElement('div'); row.className = 'row';
      row.append(link(mode === 'login' ? 'Chưa có tài khoản? Đăng ký' : 'Đã có tài khoản? Đăng nhập', () => open(mode === 'login' ? 'register' : 'login')));
      if (mode === 'login') row.append(link('Quên mật khẩu? / Forgot?', () => open('forgot')));
      form.append(em, pw, msg, main, row, close);
      form.onsubmit = async (e) => { e.preventDefault(); main.disabled = true; say('…', true); const r = await api('/api/' + mode, 'POST', { email: em.value, password: pw.value }); main.disabled = false; if (r.ok) await done(r); else say(String(r.data.error ?? 'Không kết nối được máy chủ / Cannot reach the server')); };
    } else if (mode === 'forgot') {
      h.textContent = 'Quên mật khẩu / Forgot password'; sub.textContent = 'Nhập email, chúng tôi gửi liên kết đặt mật khẩu mới. We will email you a link to choose a new password.';
      const em = field('email', 'email', 'Email', 'email'); main.textContent = 'Gửi liên kết / Send link';
      form.append(em, msg, main, link('← Đăng nhập / Sign in', () => open('login')), close);
      form.onsubmit = async (e) => { e.preventDefault(); main.disabled = true; const r = await api('/api/forgot', 'POST', { email: em.value }); main.disabled = false; say(r.ok ? 'Nếu email có tài khoản, thư đã được gửi. If that email has an account, a message is on its way.' : 'Không kết nối được máy chủ / Cannot reach the server', r.ok); };
    } else {
      h.textContent = 'Mật khẩu mới / New password'; sub.textContent = 'Chọn mật khẩu mới (ít nhất 8 ký tự). Choose a new password (8+ characters).';
      const pw = field('password', 'password', 'Mật khẩu mới / New password', 'new-password'); main.textContent = 'Lưu / Save';
      form.append(pw, msg, main);
      form.onsubmit = async (e) => { e.preventDefault(); main.disabled = true; const r = await api('/api/reset', 'POST', { token, password: pw.value }); main.disabled = false; if (r.ok) await done(r); else say(String(r.data.error ?? 'Lỗi / Error')); };
    }
    document.body.append(wrap);
    wrap.querySelector('input')?.focus();
  }
  return { hide: () => { btn.style.display = 'none'; }, show: () => { btn.style.display = ''; } };
}
