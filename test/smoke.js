/*
 * تست خودکار (بدون مرورگر) — شبیه‌سازی DOM مینیمال
 * اجرا:  node test/smoke.js
 * جریان کامل داشبورد را بدون مرورگر تست می‌کند:
 * init، افزودن فرزند، دریافت موقعیت، مناطق امن، هشدارها، دمو
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');

/* ---------- FakeStyle ---------- */
class FakeStyle {
  setProperty(k, v) { this[k] = v; }
  getPropertyValue(k) { return this[k]; }
}

/* ---------- FakeElement ---------- */
class FakeElement {
  constructor(tag, id) {
    this.tagName = (tag || 'div').toUpperCase();
    this.id = id || '';
    this.children = [];
    this.parentNode = null;
    this.style = new FakeStyle();
    this.dataset = {};
    this.classList = {
      _s: new Set(),
      add: (...c) => c.forEach((x) => this.classList._s.add(x)),
      remove: (...c) => c.forEach((x) => this.classList._s.delete(x)),
      toggle: (c, force) => {
        const has = this.classList._s.has(c);
        const want = force === undefined ? !has : force;
        if (want) this.classList._s.add(c); else this.classList._s.delete(c);
        return want;
      },
      contains: (c) => this.classList._s.has(c),
    };
    this._handlers = {};
    this.value = '';
    this.textContent = '';
    this.checked = false;
    this._innerHTML = '';
  }
  set innerHTML(v) {
    this._innerHTML = String(v);
    this.children = []; // مانند مرورگر، بازنویسی innerHTML محتوا را حذف می‌کند
    const re = /id="([^"]+)"/g;
    let m;
    while ((m = re.exec(this._innerHTML))) {
      if (!global.__byId.has(m[1])) global.__byId.set(m[1], new FakeElement('div', m[1]));
    }
  }
  get innerHTML() { return this._innerHTML; }
  appendChild(c) { this.children.push(c); c.parentNode = this; return c; }
  remove() {
    if (this.parentNode) {
      const i = this.parentNode.children.indexOf(this);
      if (i >= 0) this.parentNode.children.splice(i, 1);
      this.parentNode = null;
    }
  }
  addEventListener(ev, fn) { (this._handlers[ev] = this._handlers[ev] || []).push(fn); }
  removeEventListener() {}
  setAttribute(k, v) { this[k] = v; }
  getAttribute(k) { return this[k]; }
  querySelector() { return this; } // استاب ساده: همیشه خود المان
  querySelectorAll() { return []; }
  closest() { return null; }
  getBoundingClientRect() { return { left: 0, top: 0, width: 800, height: 600 }; }
  focus() {}
  click() {
    const ev = { target: this, button: 0, clientX: 10, clientY: 10, preventDefault() {}, stopPropagation() {} };
    if (typeof this.onclick === 'function') this.onclick(ev);
    (this._handlers.click || []).forEach((f) => f(ev));
    (this._handlers.change || []).forEach((f) => f(ev)); // چک‌باکس‌ها change دارند
  }
  get clientWidth() { return 800; }
  get clientHeight() { return 600; }
}

/* ---------- document ---------- */
const byId = new Map();
global.__byId = byId;
const docListeners = {};
const document = {
  getElementById: (id) => byId.get(id) || null,
  createElement: (tag) => new FakeElement(tag),
  createElementNS: (ns, tag) => new FakeElement(tag),
  querySelector: () => null,
  querySelectorAll: () => [],
  addEventListener: (ev, fn) => { (docListeners[ev] = docListeners[ev] || []).push(fn); },
  body: new FakeElement('body'),
};

/* ---------- window / globals ---------- */
const listeners = {};
const window = {
  addEventListener: (ev, fn) => { (listeners[ev] = listeners[ev] || []).push(fn); },
  MapView: null,
  mapMath: null,
  ResizeObserver: class { observe() {} },
};
global.window = window;
global.document = document;
global.HTMLElement = FakeElement; // برای instanceof داخل map.js
const lsStore = {};
global.localStorage = {
  getItem: (k) => (k in lsStore ? lsStore[k] : null),
  setItem: (k, v) => { lsStore[k] = String(v); },
};
global.confirm = () => true;
global.fetch = async (url, opts) => {
  const u = String(url);
  if (u === '/api/status') {
    return { ok: true, json: async () => ({ ok: true, time: Date.now(), port: 3000, ips: ['192.168.1.50'], childUrl: '/child.html', devices: 0 }) };
  }
  if (u.startsWith('/api/location/')) {
    const phone = decodeURIComponent(u.split('/').pop());
    const d = global.__deviceData[phone];
    if (!d) return { ok: false, status: 404, json: async () => ({ ok: false }) };
    return { ok: true, json: async () => ({ ok: true, phone, latest: d.latest, history: d.history }) };
  }
  if (u === '/api/location' && opts && opts.method === 'POST') {
    const body = JSON.parse(opts.body);
    global.__deviceData[body.phone] = global.__deviceData[body.phone] || { latest: null, history: [] };
    const dev = global.__deviceData[body.phone];
    dev.latest = body;
    dev.history.push(body);
    return { ok: true, json: async () => ({ ok: true, received: body.ts }) };
  }
  throw new Error('no stub for ' + u);
};

/* ---------- المان‌های اولیه index.html (قبل از بارگذاری کد) ---------- */
const html = fs.readFileSync(path.join(ROOT, 'public/index.html'), 'utf8');
for (const m of html.matchAll(/id="([^"]+)"/g)) byId.set(m[1], new FakeElement('div', m[1]));

/* ---------- بارگذاری کد ---------- */
vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'public/map.js'), 'utf8'));
// در مرورگر، window.MapView یک متغیر سراسری است؛ در Node باید صریح کپی شود
global.MapView = window.MapView;
global.mapMath = window.mapMath;
global.ResizeObserver = window.ResizeObserver;
vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'public/parent.js'), 'utf8'));

async function main() {
  const results = [];
  const check = (name, cond) => { results.push([name, !!cond]); console.log((cond ? '✅' : '❌') + ' ' + name); };

  try {
    (docListeners['DOMContentLoaded'] || []).forEach((f) => f());
    check('init بدون خطا اجرا شد', true);

    // افزودن فرزند از طریق فرم
    byId.get('new-name').value = 'سارا';
    byId.get('new-phone').value = '۰۹۱۲۹۸۷۶۵۴۳';
    byId.get('add-child-btn').click();
    check('فرزند با شماره فارسی اضافه شد', state.children.length === 1 && state.children[0].phone === '09129876543');

    byId.get('new-phone').value = '12345';
    byId.get('add-child-btn').click();
    check('شماره نامعتبر رد شد', state.children.length === 1);

    // شبیه‌سازی دریافت موقعیت از سرور (چند نقطه برای رسم مسیر)
    global.__deviceData = {};
    const mkLoc = (lat, lon, ts) => ({ phone: '09129876543', lat, lon, acc: 25, speed: 1.1, battery: 80, ts, demo: false });
    const hist = [mkLoc(35.719, 51.329, Date.now() - 4000), mkLoc(35.7195, 51.3295, Date.now() - 2000), mkLoc(35.72, 51.33, Date.now())];
    global.__deviceData['09129876543'] = { latest: hist[hist.length - 1], history: hist };
    await pollChildren();
    check('پس از poll موقعیت فرزند به‌روز شد', state.children[0].latest !== null);
    check('نشانگر روی نقشه ساخته شد', map.markers.has('09129876543'));
    check('مسیر رسم شد', map.polylines.has('path-09129876543'));
    check('دایره دقت رسم شد', map.circles.has('acc-09129876543'));

    // منطقه امن — مرکز نزدیک فرزند (فاصله ~۱۰۶ متر < شعاع ۳۰۰)
    const alBefore = state.alerts.length;
    openZoneModal(35.7205, 51.331);
    byId.get('z-name').value = 'مدرسه';
    byId.get('z-type').value = 'school';
    byId.get('z-radius').value = '300';
    byId.get('z-save').click();
    check('منطقه امن ذخیره شد', state.zones.length === 1 && state.zones[0].name === 'مدرسه');
    check('دایره منطقه روی نقشه است', map.circles.has('zone-' + state.zones[0].id));
    check('هشدار ورود به منطقه ثبت شد', state.alerts.length === alBefore + 1); // هنگام ذخیره، فرزند داخل منطقه است

    // حرکت به بیرون منطقه
    const loc2 = mkLoc(35.728, 51.342, Date.now());
    global.__deviceData['09129876543'].latest = loc2;
    global.__deviceData['09129876543'].history.push(loc2);
    const alBefore2 = state.alerts.length;
    await pollChildren();
    check('هشدار خروج از منطقه ثبت شد', state.alerts.length >= alBefore2 + 1);

    // دمو
    byId.get('demo-toggle').checked = true;
    byId.get('demo-toggle').click();
    check('دمو شروع شد و فرزند دمو اضافه شد', state.children.some((c) => c.phone === '09120000000'));
    check('مناطق امن دمو ساخته شد', state.zones.some((z) => z.name.includes('دمو')));
    for (let i = 0; i < 60; i++) demoTick();
    await new Promise((r) => setTimeout(r, 30)); // صبر برای اجرای پاسخ‌های fetch دمو
    const demoCh = state.children.find((c) => c.phone === '09120000000');
    check('دمو ۶۰ تیک بدون خطا حرکت کرد', demoCh && demoCh.latest !== null);
    check('مسیر دمو روی نقشه است', map.polylines.has('path-09120000000'));

    stopDemo();
    check('دمو متوقف شد و نشانگر برداشته شد', !map.markers.has('09120000000'));

    byId.get('btn-request').click();
    check('مودال درخواست موقعیت باز شد', byId.get('child-link-modal') !== null);
    check('کارت فرزند در لیست رندر شد', byId.get('children-list').children.length >= 2);
  } catch (e) {
    console.log('❌ خطا: ' + e.stack);
    process.exit(1);
  }

  const fails = results.filter((r) => !r[1]).length;
  console.log(fails === 0 ? '\n🎉 همه تست‌ها پاس شدند' : '\n⚠️ ' + fails + ' تست ناموفق');
  process.exit(fails === 0 ? 0 : 1);
}

main();
