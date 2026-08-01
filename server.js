/*
 * ردیاب فرزند — سرور
 * -------------------
 * بدون هیچ وابستگی (فقط Node.js خالص)
 *   • سرو فایل‌های استاتیک از پوشه public
 *   • API دریافت/ذخیره موقعیت
 *   • ذخیره‌سازی روی دیسک (data/locations.json)
 *
 * اجرا:  node server.js
 * سپس:   داشبورد والد  ->  http://<IP-این-کامپیوتر>:3000/
 *        صفحه فرزند    ->  http://<IP-این-کامپیوتر>:3000/child.html
 */

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'locations.json');
const CERT_FILE = path.join(DATA_DIR, 'cert.pem');
const KEY_FILE = path.join(DATA_DIR, 'key.pem');
const PUBLIC_DIR = path.join(__dirname, 'public');

// اگر گواهی خود-امضا موجود باشد (npm run cert)، سرور به‌صورت خودکار HTTPS می‌شود
let useHttps = false;
try {
  useHttps = fs.existsSync(CERT_FILE) && fs.existsSync(KEY_FILE);
} catch (e) { /* نادیده */ }

const MAX_HISTORY_PER_DEVICE = 2000; // حداکثر نقطه تاریخچه برای هر دستگاه
const MAX_AGE_MS = 30 * 60 * 1000;   // حذف دستگاه‌هایی که ۳۰ دقیقه آفلاین بوده‌اند

/* ---------- ذخیره‌سازی ---------- */

let db = { devices: {} };

function loadDB() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      db = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
      if (!db.devices) db.devices = {};
    }
  } catch (e) {
    console.error('[db] خطا در خواندن فایل داده:', e.message);
  }
}

let saveTimer = null;
function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(DATA_FILE, JSON.stringify(db));
    } catch (e) {
      console.error('[db] خطا در ذخیره‌سازی:', e.message);
    }
  }, 400);
}

/* ---------- API ---------- */

function normalizePhone(raw) {
  if (typeof raw !== 'string') return null;
  // تبدیل ارقام فارسی/عربی به انگلیسی و حذف کاراکترهای اضافه
  const fa = '۰۱۲۳۴۵۶۷۸۹';
  const ar = '٠١٢٣٤٥٦٧٨٩';
  let s = '';
  for (const ch of raw.trim()) {
    const i = fa.indexOf(ch);
    const j = ar.indexOf(ch);
    if (i >= 0) s += String(i);
    else if (j >= 0) s += String(j);
    else if ('0123456789+'.includes(ch)) s += ch;
  }
  s = s.replace(/^\+98/, '0').replace(/^0098/, '0');
  s = s.replace(/[^\d]/g, '');
  if (s.length === 10 && s.startsWith('9')) s = '0' + s; // 9123456789 -> 09123456789
  if (s.length === 11 && s.startsWith('09')) return s;
  return null;
}

function readBody(req, limit = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => {
      data += c;
      if (data.length > limit) { reject(new Error('too large')); req.destroy(); }
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

function sendJSON(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function getLocalIPs() {
  const ips = [];
  const ifaces = os.networkInterfaces();
  for (const name of Object.keys(ifaces)) {
    for (const iface of ifaces[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal) ips.push(iface.address);
    }
  }
  return ips;
}

async function handleAPI(req, res, url) {
  // وضعیت سرور
  if (url.pathname === '/api/status') {
    return sendJSON(res, 200, {
      ok: true,
      time: Date.now(),
      port: PORT,
      ips: getLocalIPs(),
      childUrl: `/child.html`,
      devices: Object.keys(db.devices).length,
    });
  }

  // دریافت موقعیت (POST) — صفحه فرزند
  if (url.pathname === '/api/location' && req.method === 'POST') {
    let body;
    try { body = JSON.parse(await readBody(req)); }
    catch (e) { return sendJSON(res, 400, { ok: false, error: 'JSON نامعتبر است' }); }

    const phone = normalizePhone(body.phone);
    const lat = Number(body.lat);
    const lon = Number(body.lon);
    if (!phone) return sendJSON(res, 400, { ok: false, error: 'شماره تلفن نامعتبر است' });
    if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      return sendJSON(res, 400, { ok: false, error: 'مختصات نامعتبر است' });
    }

    const now = Date.now();
    const point = {
      ts: Number(body.ts) || now,
      lat, lon,
      acc: Math.max(0, Number(body.acc) || 0),
      speed: Math.max(0, Number(body.speed) || 0),
      battery: body.battery == null ? null : Math.max(0, Math.min(100, Number(body.battery))),
      demo: body.demo ? true : false,
    };

    const dev = db.devices[phone] || (db.devices[phone] = { phone, latest: null, history: [] });
    dev.latest = point;
    dev.history.push(point);
    if (dev.history.length > MAX_HISTORY_PER_DEVICE) {
      dev.history.splice(0, dev.history.length - MAX_HISTORY_PER_DEVICE);
    }
    scheduleSave();
    return sendJSON(res, 200, { ok: true, received: point.ts });
  }

  // آخرین موقعیت + تاریخچه (GET)
  const m = url.pathname.match(/^\/api\/location\/([^/]+)$/);
  if (m && req.method === 'GET') {
    const phone = normalizePhone(decodeURIComponent(m[1]));
    if (!phone) return sendJSON(res, 400, { ok: false, error: 'شماره نامعتبر' });
    const dev = db.devices[phone];
    if (!dev || !dev.latest) return sendJSON(res, 404, { ok: false, error: 'موقعیتی ثبت نشده' });
    return sendJSON(res, 200, {
      ok: true,
      phone,
      latest: dev.latest,
      history: dev.history,
    });
  }

  // فهرست دستگاه‌های فعال
  if (url.pathname === '/api/devices' && req.method === 'GET') {
    const now = Date.now();
    const list = [];
    for (const phone of Object.keys(db.devices)) {
      const dev = db.devices[phone];
      const age = now - (dev.latest ? dev.latest.ts : now);
      if (age > MAX_AGE_MS) continue; // آفلاین طولانی -> نشان نده
      list.push({ phone, ts: dev.latest.ts, lat: dev.latest.lat, lon: dev.latest.lon, battery: dev.latest.battery, demo: dev.latest.demo });
    }
    list.sort((a, b) => b.ts - a.ts);
    return sendJSON(res, 200, { ok: true, devices: list });
  }

  return sendJSON(res, 404, { ok: false, error: 'آدرس API پیدا نشد' });
}

/* ---------- فایل‌های استاتیک ---------- */

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function serveStatic(req, res, pathname) {
  let p = pathname;
  if (p === '/' || p === '') p = '/index.html';
  const filePath = path.join(PUBLIC_DIR, path.normalize(p));
  if (!filePath.startsWith(PUBLIC_DIR)) return sendJSON(res, 403, { ok: false, error: 'دسترسی ممنوع' });

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('404 — فایل پیدا نشد');
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(data);
  });
}

/* ---------- راه‌اندازی ---------- */

loadDB();

const handler = (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  if (req.method === 'OPTIONS') {
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' });
    return res.end();
  }
  if (url.pathname.startsWith('/api/')) return handleAPI(req, res, url);
  return serveStatic(req, res, url.pathname);
};

let server;
if (useHttps) {
  server = https.createServer({
    cert: fs.readFileSync(CERT_FILE),
    key: fs.readFileSync(KEY_FILE),
  }, handler);
} else {
  server = http.createServer(handler);
}

const scheme = () => (useHttps ? 'https' : 'http');

server.listen(PORT, () => {
  console.log('──────────────────────────────────────────────');
  console.log('  ردیاب فرزند — سرور روشن شد');
  console.log(`  پورت: ${PORT}   پروتکل: ${scheme()}${useHttps ? ' (HTTPS فعال)' : ''}`);
  for (const ip of getLocalIPs()) {
    console.log(`  داشبورد والد : ${scheme()}://${ip}:${PORT}/`);
    console.log(`  صفحه فرزند   : ${scheme()}://${ip}:${PORT}/child.html`);
  }
  console.log('──────────────────────────────────────────────');
});
