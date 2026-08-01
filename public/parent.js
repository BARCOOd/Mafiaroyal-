/* ==========================================================
   ردیاب فرزند — داشبورد والد
   ========================================================== */

'use strict';

/* ---------- ابزارهای کمکی ---------- */
const toFa = (s) => String(s).replace(/[0-9]/g, (c) => '۰۱۲۳۴۵۶۷۸۹'[c]);
const faNum = (n) => (isFinite(n) ? Number(n).toLocaleString('fa-IR') : '—');
const faTime = (ts) => new Date(ts).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });
const faDate = (ts) => new Date(ts).toLocaleDateString('fa-IR');

function relTime(ts) {
  const s = Math.max(0, (Date.now() - ts) / 1000);
  if (s < 10) return 'همین الان';
  if (s < 60) return toFa(Math.floor(s)) + ' ثانیه پیش';
  if (s < 3600) return toFa(Math.floor(s / 60)) + ' دقیقه پیش';
  return toFa(Math.floor(s / 3600)) + ' ساعت پیش';
}

function normPhone(raw) {
  const fa = '۰۱۲۳۴۵۶۷۸۹', ar = '٠١٢٣٤٥٦٧٨٩';
  let s = '';
  for (const ch of String(raw || '').trim()) {
    const i = fa.indexOf(ch), j = ar.indexOf(ch);
    if (i >= 0) s += i; else if (j >= 0) s += j;
    else if ('0123456789+'.includes(ch)) s += ch;
  }
  s = s.replace(/^\+98/, '0').replace(/^0098/, '0').replace(/[^\d]/g, '');
  if (s.length === 10 && s.startsWith('9')) s = '0' + s;
  return s.length === 11 && s.startsWith('09') ? s : null;
}

const uid = () => Math.random().toString(36).slice(2, 10);
const dist = (a, b) => {
  const R = 6371000, toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat), dLon = toRad(b.lon - a.lon);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
};
const offsetM = (lat, lon, dLatM, dLonM) => ({
  lat: lat + dLatM / 111320,
  lon: lon + dLonM / (111320 * Math.cos((lat * Math.PI) / 180)),
});

const PALETTE = ['#4f8cff', '#22c55e', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4'];
const EMOJIS = ['🧒', '👧', '👦', '🧑', '🎓', '👶'];

const DEMO_PHONE = '09120000000';
const DEMO_NAME = 'دمو — آرش';

const LS = {
  children: 'rt_children',
  zones: 'rt_zones',
  alerts: 'rt_alerts',
  sound: 'rt_sound',
};

/* ---------- وضعیت ---------- */
const state = {
  children: [],       // {phone, name, emoji, color, latest, history, zoneState, offlineReported, lowBattReported}
  zones: [],          // {id, name, type, lat, lon, radius}
  alerts: [],         // {id, level, title, sub, ts}
  server: null,       // آخرین پاسخ /api/status
  sound: true,
  demoOn: false,
  zoneMode: false,
  selectedPhone: null,
};

/* ---------- ذخیره و بارگذاری ---------- */
function loadState() {
  try {
    state.children = JSON.parse(localStorage.getItem(LS.children)) || [];
    state.zones = JSON.parse(localStorage.getItem(LS.zones)) || [];
    state.alerts = JSON.parse(localStorage.getItem(LS.alerts)) || [];
    state.sound = localStorage.getItem(LS.sound) !== '0';
  } catch (e) { /* نادیده */ }
  state.children = state.children.map((c) => ({ ...c, zoneState: {}, history: [], offlineReported: false, lowBattReported: {} }));
}
const saveChildren = () => localStorage.setItem(LS.children, JSON.stringify(state.children.map(({ phone, name, emoji, color }) => ({ phone, name, emoji, color }))));
const saveZones = () => localStorage.setItem(LS.zones, JSON.stringify(state.zones));
const saveAlerts = () => localStorage.setItem(LS.alerts, JSON.stringify(state.alerts.slice(0, 200)));

/* ---------- توست و صدا ---------- */
function toast(title, sub, level) {
  const box = document.getElementById('toasts');
  const t = document.createElement('div');
  t.className = 'toast ' + (level || '');
  t.innerHTML = `<div class="t-ico">${level === 'bad' ? '⚠️' : level === 'warn' ? '🔶' : '✅'}</div>
    <div class="t-body"><div class="t-title"></div><div class="t-sub"></div></div>`;
  t.querySelector('.t-title').textContent = title;
  t.querySelector('.t-sub').textContent = sub || '';
  box.appendChild(t);
  if (state.sound && level) beep(level);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 350); }, 6000);
}

let audioCtx = null;
function beep(level) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const freq = level === 'bad' ? 480 : level === 'warn' ? 620 : 880;
    [0, level === 'bad' ? 0.28 : 0].forEach((delay) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.connect(g); g.connect(audioCtx.destination);
      o.type = 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.09, audioCtx.currentTime + delay);
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + delay + 0.35);
      o.start(audioCtx.currentTime + delay); o.stop(audioCtx.currentTime + delay + 0.4);
    });
  } catch (e) { /* صدا در دسترس نیست */ }
}

function addAlert(level, title, sub) {
  state.alerts.unshift({ id: uid(), level, title, sub, ts: Date.now() });
  saveAlerts();
  renderAlerts();
  updateBadges();
  toast(title, sub, level);
}

/* ---------- نقشه ---------- */
const mapWrap = document.getElementById('mapwrap');
const map = new MapView(mapWrap, { lat: 35.7219, lon: 51.3347, zoom: 15 });

const popupEl = document.getElementById('marker-popup');
const crosshair = document.getElementById('crosshair');

function closePopup() { popupEl.style.display = 'none'; }
map.on('click', () => closePopup());
map.on('dragstart', () => closePopup());

map.on('markerclick', ({ id }) => {
  const ch = state.children.find((c) => c.phone === id);
  if (!ch || !ch.latest) return;
  const p = map._worldToCss(mapMath.lonLatToWorld(ch.latest.lon, ch.latest.lat, map._zInt()).x, mapMath.lonLatToWorld(ch.latest.lon, ch.latest.lat, map._zInt()).y);
  popupEl.style.display = 'block';
  popupEl.style.left = p.x + 'px';
  popupEl.style.top = p.y + 'px';
  popupEl.innerHTML = `
    <div class="mp-name"><span style="font-size:20px">${ch.emoji}</span> ${ch.name}
      <span class="status-dot ${onlineClass(ch)}" style="margin-right:auto"></span></div>
    <div class="mp-rows">
      <div><b>شماره</b><span dir="ltr">${toFa(ch.phone.replace(/(\d{4})(\d{3})(\d{4})/, '$1 $2 $3'))}</span></div>
      <div><b>وضعیت</b><span>${onlineLabel(ch)}</span></div>
      <div><b>مختصات</b><span>${ch.latest.lat.toFixed(5)}، ${ch.latest.lon.toFixed(5)}</span></div>
      <div><b>دقت</b><span>${ch.latest.acc ? '±' + faNum(Math.round(ch.latest.acc)) + ' متر' : '—'}</span></div>
      ${ch.latest.battery != null ? `<div><b>باتری</b><span>${ch.latest.battery <= 15 ? '🔴' : '🔋'} ${faNum(ch.latest.battery)}٪</span></div>` : ''}
      ${ch.latest.speed ? `<div><b>سرعت</b><span>${faNum((ch.latest.speed * 3.6).toFixed(1))} کیلومتر/ساعت</span></div>` : ''}
      <div><b>آخرین ارسال</b><span>${relTime(ch.latest.ts)}</span></div>
    </div>`;
});

map.on('click', ({ lat, lon }) => {
  if (!state.zoneMode) return;
  setZoneMode(false);
  openZoneModal(lat, lon);
});

function onlineClass(ch) {
  if (!ch.latest) return 'off';
  const age = Date.now() - ch.latest.ts;
  return age < 60_000 ? 'on' : age < 10 * 60_000 ? 'old' : 'off';
}
function onlineLabel(ch) {
  if (!ch.latest) return 'بدون موقعیت';
  const age = Date.now() - ch.latest.ts;
  return age < 60_000 ? 'آنلاین' : age < 10 * 60_000 ? 'غیرفعال (' + relTime(ch.latest.ts) + ')' : 'آفلاین';
}

/* ---------- رندر فرزندان ---------- */
function renderChildren() {
  const box = document.getElementById('children-list');
  const addForm = document.getElementById('add-form');

  if (!state.children.length) {
    box.innerHTML = `
      <div class="empty">
        <b>هنوز فرزندی اضافه نکرده‌ای</b><br>
        شماره تلفن فرزندت را وارد کن؛ به محض اینکه صفحه‌ی فرزند روی گوشی‌اش موقعیت بفرستد،<br>
        اینجا روی نقشه ظاهر می‌شود. 👇
      </div>`;
  } else {
    box.innerHTML = '';
    for (const ch of state.children) {
      const item = document.createElement('div');
      item.className = 'child-item' + (state.selectedPhone === ch.phone ? ' selected' : '');
      const isDemo = ch.phone === DEMO_PHONE;
      item.innerHTML = `
        <div class="child-avatar" style="border-color:${ch.color}55;background:${ch.color}18">${ch.emoji}</div>
        <div class="child-info">
          <div class="child-name">${ch.name} ${isDemo ? '<span class="pill" style="padding:1px 8px">🧪 دمو</span>' : ''}</div>
          <div class="child-phone">${toFa(ch.phone.replace(/(\d{4})(\d{3})(\d{4})/, '$1 $2 $3'))}</div>
          <div class="child-meta">
            <span class="status-dot ${onlineClass(ch)}"></span>
            <span>${onlineLabel(ch)}</span>
            ${ch.latest && ch.latest.battery != null ? `<span>${ch.latest.battery <= 15 ? '🔴' : '🔋'} ${faNum(ch.latest.battery)}٪</span>` : ''}
            ${ch.latest && ch.latest.speed ? `<span>🚗 ${faNum((ch.latest.speed * 3.6).toFixed(1))} کیلومتر/ساعت</span>` : ''}
          </div>
        </div>
        <div class="child-actions">
          <button class="btn small" data-act="center">🎯 مرکز</button>
          <button class="btn small danger" data-act="del">🗑️</button>
        </div>`;
      item.addEventListener('click', (e) => {
        if (e.target.closest('[data-act]')) return;
        state.selectedPhone = ch.phone;
        renderChildren();
      });
      item.querySelector('[data-act="center"]').addEventListener('click', () => {
        if (ch.latest) map.setView(ch.latest.lat, ch.latest.lon, Math.max(map.zoom, 16));
      });
      item.querySelector('[data-act="del"]').addEventListener('click', () => {
        if (!confirm(`«${ch.name}» از فهرست حذف شود؟`)) return;
        state.children = state.children.filter((c) => c.phone !== ch.phone);
        map.removeMarker(ch.phone);
        delete markerEls[ch.phone];
        map.removePolyline('path-' + ch.phone);
        map.removeCircle('acc-' + ch.phone);
        saveChildren(); renderChildren();
        toast('حذف شد', `${ch.name} از فهرست حذف شد.`, 'warn');
      });
      box.appendChild(item);
    }
  }

  addForm.innerHTML = `
    <div class="card">
      <h3>➕ افزودن فرزند</h3>
      <div class="field"><label>نام فرزند</label><input id="new-name" placeholder="مثلاً: آرش" maxlength="30"></div>
      <div class="field"><label>شماره تلفن (همان شماره‌ای که روی گوشی فرزند وارد می‌شود)</label><input id="new-phone" placeholder="۰۹۱۲ ۳۴۵ ۶۷۸۹" inputmode="tel" maxlength="20"></div>
      <div class="row2">
        <div class="field"><label>آواتار</label><select id="new-emoji">${EMOJIS.map((e, i) => `<option value="${i}">${e}</option>`).join('')}</select></div>
        <div class="field"><label>رنگ نشانگر</label><select id="new-color">${PALETTE.map((c, i) => `<option value="${i}">${['آبی', 'سبز', 'نارنجی', 'صورتی', 'بنفش', 'فیروزه‌ای'][i]}</option>`).join('')}</select></div>
      </div>
      <button class="btn primary block" id="add-child-btn">➕ افزودن فرزند</button>
    </div>`;

  document.getElementById('add-child-btn').addEventListener('click', () => {
    const name = document.getElementById('new-name').value.trim() || 'فرزند';
    const phone = normPhone(document.getElementById('new-phone').value);
    if (!phone) { toast('شماره نامعتبر', 'شماره را با فرمت ۰۹۱۲۳۴۵۶۷۸۹ وارد کن.', 'bad'); return; }
    const emoji = EMOJIS[+document.getElementById('new-emoji').value];
    const color = PALETTE[+document.getElementById('new-color').value];
    const existing = state.children.find((c) => c.phone === phone);
    if (existing) {
      existing.name = name; existing.emoji = emoji; existing.color = color;
      toast('ویرایش شد', 'مشخصات فرزند به‌روزرسانی شد.', 'ok');
    } else {
      state.children.push({ phone, name, emoji, color, zoneState: {}, history: [], offlineReported: false, lowBattReported: {} });
      toast('فرزند اضافه شد', `${name} با شماره ${toFa(phone)} به فهرست اضافه شد.`, 'ok');
    }
    saveChildren(); renderChildren();
    if (existing) refreshMarker(existing);
  });
}

/* ---------- رندر مناطق امن ---------- */
function renderZones() {
  const box = document.getElementById('zones-list');
  if (!state.zones.length) {
    box.innerHTML = `<div class="empty"><b>منطقه‌ای امن تعریف نشده</b><br>
      یک محدوده (مثلاً خانه یا مدرسه) روی نقشه مشخص کن تا<br>
      وقتی فرزندت وارد یا خارج می‌شود، هشدار بگیری. 🏠</div>`;
  } else {
    box.innerHTML = '';
    for (const z of state.zones) {
      const item = document.createElement('div');
      item.className = 'zone-item';
      const tag = z.type === 'home' ? '<span class="zone-tag home">خانه</span>' : z.type === 'school' ? '<span class="zone-tag school">مدرسه</span>' : '<span class="zone-tag custom">سفارشی</span>';
      item.innerHTML = `
        <span class="zone-color" style="background:${z.color}"></span>
        <div class="zone-info">
          <div class="zone-name">${z.name} ${tag}</div>
          <div class="zone-sub">شعاع ${faNum(z.radius)} متر — مرکز: ${z.lat.toFixed(5)}، ${z.lon.toFixed(5)}</div>
        </div>
        <button class="btn small danger" data-zdel="${z.id}">🗑️</button>`;
      item.querySelector('[data-zdel]').addEventListener('click', () => {
        state.zones = state.zones.filter((zz) => zz.id !== z.id);
        map.removeCircle('zone-' + z.id);
        map.removeLabel('zlabel-' + z.id);
        saveZones(); renderZones(); syncZoneState();
        toast('منطقه حذف شد', `«${z.name}» حذف شد.`, 'warn');
      });
      box.appendChild(item);
    }
  }

  // دکمه‌ها
  document.getElementById('zone-actions').innerHTML = `
    <div class="row2">
      <button class="btn primary" id="btn-add-zone">📍 افزودن منطقه امن</button>
      <button class="btn danger" id="btn-clear-zones">🧹 پاک کردن همه</button>
    </div>`;
  document.getElementById('btn-add-zone').addEventListener('click', () => setZoneMode(true));
  document.getElementById('btn-clear-zones').addEventListener('click', () => {
    if (!state.zones.length) return;
    if (!confirm('همه مناطق امن حذف شوند؟')) return;
    const old = state.zones;
    state.zones = [];
    for (const z of old) {
      map.removeCircle('zone-' + z.id);
      map.removeLabel('zlabel-' + z.id);
    }
    saveZones(); renderZones(); syncZoneState();
    toast('پاک شد', 'همه مناطق امن حذف شدند.', 'warn');
  });
}

function setZoneMode(on) {
  state.zoneMode = on;
  mapWrap.classList.toggle('zonemode', on);
  crosshair.style.display = on ? 'block' : 'none';
  document.getElementById('btn-add-zone').textContent = on ? '✖️ انصراف' : '📍 افزودن منطقه امن';
  document.getElementById('btn-add-zone').classList.toggle('danger', on);
}

if (mapWrap) {
  mapWrap.addEventListener('mousemove', (e) => {
    if (!state.zoneMode) return;
    const r = mapWrap.getBoundingClientRect();
    crosshair.style.left = (e.clientX - r.left) + 'px';
    crosshair.style.top = (e.clientY - r.top) + 'px';
  });
}

function openZoneModal(lat, lon) {
  const m = document.getElementById('modal');
  m.innerHTML = `
    <button class="close-x" id="m-close">✕</button>
    <h2>📍 منطقه امن جدید</h2>
    <div class="m-sub">مرکز انتخاب‌شده: <b>${lat.toFixed(5)}، ${lon.toFixed(5)}</b><br>
    وقتی فرزندت وارد یا خارج از این محدوده شود، هشدار می‌گیری.</div>
    <div class="field"><label>نام منطقه</label><input id="z-name" placeholder="مثلاً: خانه، مدرسه، خانه مادربزرگ"></div>
    <div class="field"><label>نوع</label><select id="z-type">
      <option value="home">🏠 خانه</option>
      <option value="school">🏫 مدرسه</option>
      <option value="custom">⭐ سفارشی</option>
    </select></div>
    <div class="field"><label>شعاع (متر)</label><input id="z-radius" type="number" min="50" max="5000" value="300"></div>
    <div class="modal-actions">
      <button class="btn primary" id="z-save">💾 ذخیره منطقه</button>
      <button class="btn" id="z-cancel">انصراف</button>
    </div>`;
  m.style.display = 'block';
  document.getElementById('modal-back').style.display = 'grid';

  const close = () => { m.style.display = 'none'; document.getElementById('modal-back').style.display = 'none'; };
  document.getElementById('m-close').onclick = close;
  document.getElementById('z-cancel').onclick = close;
  document.getElementById('z-type').addEventListener('change', (e) => {
    const r = { home: 300, school: 200, custom: 150 }[e.target.value];
    document.getElementById('z-radius').value = r;
  });
  document.getElementById('z-save').onclick = () => {
    const name = document.getElementById('z-name').value.trim() || 'منطقه امن';
    const type = document.getElementById('z-type').value;
    let radius = +document.getElementById('z-radius').value;
    if (!isFinite(radius) || radius < 30) { toast('شعاع نامعتبر', 'شعاع را بین ۳۰ تا ۵۰۰۰ متر وارد کن.', 'bad'); return; }
    radius = Math.min(5000, radius);
    const zone = { id: uid(), name, type, lat, lon, radius, color: type === 'home' ? '#4f8cff' : type === 'school' ? '#22c55e' : '#f59e0b' };
    state.zones.push(zone);
    drawZone(zone);
    saveZones(); renderZones(); syncZoneState(); close();
    toast('منطقه ذخیره شد', `«${name}» با شعاع ${faNum(radius)} متر ثبت شد.`, 'ok');
  };
  setTimeout(() => document.getElementById('z-name').focus(), 50);
}

function drawZone(z) {
  map.addCircle('zone-' + z.id, z.lat, z.lon, z.radius, { color: z.color, dashed: false });
  map.addLabel('zlabel-' + z.id, z.lat, z.lon, z.name, '');
}

function syncZoneState() {
  for (const ch of state.children) {
    const prev = ch.zoneState || {};
    const next = {};
    for (const z of state.zones) {
      const inside = ch.latest ? dist(ch.latest, { lat: z.lat, lon: z.lon }) <= z.radius : false;
      next[z.id] = inside;
      if (ch.latest && prev[z.id] === true && !inside) {
        addAlert('warn', `⚠️ ${ch.name} از «${z.name}» خارج شد`, `${faTime(ch.latest.ts)} — موقعیت: ${ch.latest.lat.toFixed(5)}، ${ch.latest.lon.toFixed(5)} (فاصله ${faNum(Math.round(dist(ch.latest, { lat: z.lat, lon: z.lon })))} متر از مرکز)`);
      } else if (ch.latest && prev[z.id] !== true && inside) {
        addAlert('ok', `✅ ${ch.name} وارد «${z.name}» شد`, `${faTime(ch.latest.ts)} — موقعیت: ${ch.latest.lat.toFixed(5)}، ${ch.latest.lon.toFixed(5)}`);
      }
    }
    ch.zoneState = next;
  }
}

/* ---------- رندر هشدارها ---------- */
function renderAlerts() {
  const box = document.getElementById('alerts-list');
  if (!state.alerts.length) {
    box.innerHTML = `<div class="empty"><b>هشدار و رویدادی ثبت نشده</b><br>
      ورود و خروج از مناطق امن، آفلاین شدن و باتری ضعیف<br>اینجا ثبت می‌شود. 🔔</div>`;
    return;
  }
  box.innerHTML = '';
  for (const a of state.alerts) {
    const item = document.createElement('div');
    item.className = 'alert-item ' + (a.level === 'bad' ? 'danger' : a.level === 'warn' ? 'warn' : '');
    item.innerHTML = `
      <div class="alert-ico">${a.level === 'bad' ? '🚨' : a.level === 'warn' ? '⚠️' : '✅'}</div>
      <div class="alert-body"><div class="alert-title"></div><div class="alert-sub"></div></div>
      <div class="alert-time" title="${faDate(a.ts)}">${faTime(a.ts)}</div>`;
    item.querySelector('.alert-title').textContent = a.title;
    item.querySelector('.alert-sub').textContent = a.sub;
    box.appendChild(item);
  }
}

function updateBadges() {
  document.getElementById('cnt-children').textContent = toFa(state.children.length);
  document.getElementById('cnt-zones').textContent = toFa(state.zones.length);
  document.getElementById('cnt-alerts').textContent = toFa(state.alerts.length);
}

/* ---------- ارتباط با سرور ---------- */
async function api(url, opts) {
  const res = await fetch(url, opts);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

let serverOk = false;
async function checkServer() {
  try {
    const st = await api('/api/status');
    state.server = st;
    if (!serverOk) {
      serverOk = true;
      document.getElementById('srv-pill').className = 'pill ok';
      document.getElementById('srv-pill').innerHTML = '<span class="pdot"></span> سرور متصل';
      const origin = currentOrigin();
      const base = origin || (st.ips[0] ? `http://${st.ips[0]}:${st.port}` : '');
      document.getElementById('srv-ips').textContent = base ? `${base}   (داشبورد: ${base}/ ، فرزند: ${base}/child.html)` : '';
    }
  } catch (e) {
    if (serverOk) {
      serverOk = false;
      document.getElementById('srv-pill').className = 'pill bad';
      document.getElementById('srv-pill').innerHTML = '<span class="pdot"></span> سرور در دسترس نیست';
    }
  }
  renderChildLink();
}

function currentOrigin() {
  try {
    if (typeof location !== 'undefined' && location.origin) return location.origin;
  } catch (e) { /* نادیده */ }
  return '';
}

function childLink() {
  // اولویت با آدرس واقعی مرورگر (هم در شبکه خانگی و هم در هاست اینترنتی درست است)
  const origin = currentOrigin();
  if (origin) return origin + '/child.html';
  if (!state.server) return null;
  const ip = state.server.ips[0];
  return ip ? `http://${ip}:${state.server.port}/child.html` : null;
}
function renderChildLink() {
  const link = childLink();
  const el = document.getElementById('child-link');
  if (link) {
    el.textContent = link;
    el.style.display = 'inline-block';
  } else el.style.display = 'none';
}

function updateCoordBar() {
  const el = document.getElementById('coord-bar');
  if (el) el.textContent = map.center.lat.toFixed(5) + ', ' + map.center.lon.toFixed(5) + '  |  zoom ' + map.zoom.toFixed(1);
}
map.on('dragend', updateCoordBar);
map.on('click', updateCoordBar);

let polling = false;
async function pollChildren() {
  if (polling) return;
  polling = true;
  try {
    for (const ch of state.children) {
      if (ch.phone === DEMO_PHONE && !state.demoOn) continue;
      try {
        const data = await api('/api/location/' + encodeURIComponent(ch.phone));
        updateChild(ch, data.latest, data.history);
      } catch (e) {
        if (ch.latest && Date.now() - ch.latest.ts > 60_000 && !ch.offlineReported) {
          ch.offlineReported = true;
          addAlert('bad', `🚨 ${ch.name} آفلاین شده`, `آخرین موقعیت ${relTime(ch.latest.ts)} دریافت شده بود؛ گوشی یا اپ فرزند را چک کن.`);
        }
      }
    }
  } finally { polling = false; }
}

function updateChild(ch, latest, history) {
  ch.latest = latest;
  if (history && history.length) ch.history = history;
  ch.offlineReported = false;
  refreshMarker(ch);

  // باتری ضعیف
  if (latest.battery != null && latest.battery <= 15 && !ch.lowBattReported[Math.floor(latest.battery / 5)]) {
    ch.lowBattReported[Math.floor(latest.battery / 5)] = true;
    addAlert('warn', `🔋 باتری ${ch.name} کم است`, `باتری ${faNum(latest.battery)}٪ — به فرزندت بگو گوشی را شارژ کند.`);
  }
  syncZoneState();
}

const markerEls = {}; // مرجع المان نشانگر هر فرزند (به‌جای querySelector)

function refreshMarker(ch) {
  if (!ch.latest) return;
  let el = markerEls[ch.phone];
  if (!el) {
    el = document.createElement('div');
    markerEls[ch.phone] = el;
    el.className = 'child-marker';
    el.style.setProperty('--mc', ch.color);
    el.innerHTML = `<div class="pulse"></div><div class="pin">${ch.emoji}</div>`;
    map.addMarker(ch.phone, ch.latest.lat, ch.latest.lon, el, { clickable: true, zIndex: 100 });
  }
  map.setMarkerPos(ch.phone, ch.latest.lat, ch.latest.lon);
  el.classList.toggle('off', Date.now() - ch.latest.ts > 60_000);

  // دایره دقت
  if (ch.latest.acc > 10) {
    map.addCircle('acc-' + ch.phone, ch.latest.lat, ch.latest.lon, ch.latest.acc, { color: ch.color, dashed: true });
  } else map.removeCircle('acc-' + ch.phone);

  // مسیر
  const pts = (ch.history || []).slice(-250).map((p) => [p.lat, p.lon]);
  if (map.polylines.has('path-' + ch.phone)) {
    map.setPolyline('path-' + ch.phone, pts);
  } else if (pts.length >= 2) {
    map.addPolyline('path-' + ch.phone, pts, { color: ch.color, width: 3.5 });
  }
}

/* ---------- دموی شبیه‌سازی ---------- */
const demo = { timer: null, seg: 0, t: 0, waypoints: [], base: null, lastPost: 0 };

function startDemo() {
  if (state.demoOn) return;
  state.demoOn = true;

  // منطقه پایه: مرکز فعلی نقشه
  demo.base = { lat: map.center.lat, lon: map.center.lon };
  const B = demo.base;
  demo.waypoints = [
    { ...B },
    offsetM(B.lat, B.lon, 240, 520),    // راه
    offsetM(B.lat, B.lon, 180, 1050),   // مدرسه
    offsetM(B.lat, B.lon, -420, 700),   // پارک
    offsetM(B.lat, B.lon, -300, -250),  // فروشگاه
    { ...B },
  ];
  demo.seg = 0;
  demo.t = 0;

  // مناطق امن دمو
  if (!state.zones.some((z) => z.name === 'خانه (دمو)')) {
    const zHome = { id: uid(), name: 'خانه (دمو)', type: 'home', lat: B.lat, lon: B.lon, radius: 320, color: '#4f8cff' };
    state.zones.push(zHome);
    drawZone(zHome);
  }
  if (!state.zones.some((z) => z.name === 'مدرسه (دمو)')) {
    const wSchool = demo.waypoints[2];
    const zSch = { id: uid(), name: 'مدرسه (دمو)', type: 'school', lat: wSchool.lat, lon: wSchool.lon, radius: 220, color: '#22c55e' };
    state.zones.push(zSch);
    drawZone(zSch);
  }
  saveZones(); renderZones();

  // فرزند دمو
  if (!state.children.find((c) => c.phone === DEMO_PHONE)) {
    state.children.push({ phone: DEMO_PHONE, name: DEMO_NAME, emoji: '🧒', color: '#f59e0b', zoneState: {}, history: [], offlineReported: false, lowBattReported: {} });
    saveChildren();
  }
  renderChildren();

  toast('🧪 دمو شروع شد', 'موقعیت شبیه‌سازی‌شده «آرش» روی نقشه حرکت می‌کند تا کارکرد اپ را ببینی.', 'ok');

  demo.timer = setInterval(demoTick, 1500);
  demoTick();
}

function stopDemo() {
  state.demoOn = false;
  clearInterval(demo.timer);
  demo.timer = null;
  const ch = state.children.find((c) => c.phone === DEMO_PHONE);
  if (ch) {
    map.removeMarker(ch.phone);
    delete markerEls[ch.phone];
    map.removePolyline('path-' + ch.phone);
    map.removeCircle('acc-' + ch.phone);
  }
  toast('دمو متوقف شد', 'حالت شبیه‌سازی خاموش شد.', 'warn');
}

function demoTick() {
  if (!state.demoOn) return;
  const B = demo.base;
  const ch = state.children.find((c) => c.phone === DEMO_PHONE);
  if (!ch) { stopDemo(); return; }
  let battery = 87;
  if (ch.latest && ch.latest.battery != null) battery = ch.latest.battery;
  battery = Math.max(8, battery - 0.18);

  // حرکت روی مسیر (سرعت دمو ≈ ۱۲ برابر پیاده‌روی واقعی)
  const speed = 1.35 * 12 * 1.5; // متر در هر تیک
  let remain = speed;
  let pt = null;
  let guard = 0;
  while (remain > 0 && guard++ < 50) {
    const a = demo.waypoints[demo.seg];
    const b = demo.waypoints[(demo.seg + 1) % demo.waypoints.length];
    const segLen = dist(a, b);
    if (segLen < 1) { // سگمنت صفرطول (بازگشت به خانه) — رد شو
      demo.seg = (demo.seg + 1) % demo.waypoints.length;
      demo.t = 0;
      continue;
    }
    const frac = demo.t + remain / segLen;
    if (frac <= 1) {
      pt = {
        lat: a.lat + (b.lat - a.lat) * frac,
        lon: a.lon + (b.lon - a.lon) * frac,
      };
      demo.t = frac;
      remain = 0;
    } else {
      remain -= (1 - demo.t) * segLen;
      demo.seg = (demo.seg + 1) % demo.waypoints.length;
      demo.t = 0;
    }
  }
  if (!pt) return;

  // نویز کوچک
  pt.lat += (Math.random() - 0.5) * 0.00006;
  pt.lon += (Math.random() - 0.5) * 0.00006;

  const now = Date.now();
  const body = {
    phone: DEMO_PHONE,
    lat: pt.lat,
    lon: pt.lon,
    acc: 9 + Math.random() * 8,
    speed: 1.1 + Math.random() * 1.2,
    battery,
    ts: now,
    demo: true,
  };
  fetch('/api/location', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).then((r) => r.json()).then(() => {
    updateChild(ch, body, [...(ch.history || []), body].slice(-100));
  }).catch(() => {
    document.getElementById('srv-pill').className = 'pill bad';
    document.getElementById('srv-pill').innerHTML = '<span class="pdot"></span> سرور در دسترس نیست';
  });
}

/* ---------- راه‌اندازی ---------- */
function init() {
  loadState();

  // تب‌ها
  document.querySelectorAll('.tab').forEach((t) => {
    t.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach((x) => x.classList.remove('active'));
      document.querySelectorAll('.panel').forEach((x) => x.classList.remove('active'));
      t.classList.add('active');
      document.getElementById(t.dataset.tab).classList.add('active');
    });
  });

  // صدا
  document.getElementById('sound-toggle').checked = state.sound;
  document.getElementById('sound-toggle').addEventListener('change', (e) => {
    state.sound = e.target.checked;
    localStorage.setItem(LS.sound, state.sound ? '1' : '0');
  });

  // دمو
  document.getElementById('demo-toggle').addEventListener('change', (e) => {
    if (e.target.checked) startDemo(); else stopDemo();
  });

  // دکمه درخواست موقعیت
  document.getElementById('btn-request').addEventListener('click', () => {
    const link = childLink();
    const qrSrc = link ? 'https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=8&data=' + encodeURIComponent(link) : '';
    const m = document.getElementById('modal');
    m.innerHTML = `
      <button class="close-x" id="m-close">✕</button>
      <h2>📲 اتصال گوشی فرزند</h2>
      <div class="m-sub">موقعیت از طریق شماره تلفن به‌تنهایی دریافت نمی‌شود — این کار از نظر فنی ممکن نیست.
      <b>صفحه‌ی فرزند</b> باید روی گوشی فرزندت باز و روشن باشد تا موقعیت GPS را اینجا بفرستد.</div>
      <div class="steps">
        <div class="step"><span class="num">۱</span><div class="st-body"><b>این QR را با دوربین گوشی فرزند اسکن کن</b> (یا آدرس را بفرست):
          <div style="text-align:center;margin:10px 0">
            <img id="qr-img" src="${qrSrc}" alt="QR" width="180" height="180" style="border-radius:10px;background:#fff;padding:6px">
            <div id="qr-fallback" style="display:none;font-size:11px;color:var(--muted)">QR در دسترس نیست — از دکمه‌های زیر استفاده کن.</div>
          </div>
          <code id="child-link-modal" style="word-break:break-all">${link || 'سرور در دسترس نیست'}</code>
          <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap">
            <button class="btn small" id="copy-link">📋 کپی آدرس</button>
            <button class="btn small" id="share-link">📤 اشتراک‌گذاری</button>
            <button class="btn small" id="wa-link">🟢 واتساپ</button>
          </div>
        </div></div>
        <div class="step"><span class="num">۲</span><div class="st-body">روی گوشی او <b>شماره تلفن</b> را وارد و دکمه «شروع اشتراک‌گذاری» را بزند و اجازه‌ی موقعیت را بدهد.</div></div>
        <div class="step"><span class="num">۳</span><div class="st-body">تا چند ثانیه موقعیتش <b>اینجا روی نقشه</b> ظاهر می‌شود.
        ${currentOrigin() ? '<b>گوشی فرزند می‌تواند با اینترنت موبایل هم وصل شود</b> (لازم نیست وای‌فای باشد).' : 'گوشی فرزند و این کامپیوتر باید به یک شبکه وصل باشند.'}</div></div>
      </div>
      <div class="modal-actions" style="margin-top:14px">
        <button class="btn primary" id="z-cancel">باشه 👍</button>
      </div>`;
    document.getElementById('modal-back').style.display = 'grid';
    const close = () => { m.style.display = 'none'; document.getElementById('modal-back').style.display = 'none'; };
    document.getElementById('m-close').onclick = close;
    document.getElementById('z-cancel').onclick = close;
    const qr = document.getElementById('qr-img');
    if (qr) qr.addEventListener('error', () => {
      qr.style.display = 'none';
      const fb = document.getElementById('qr-fallback');
      if (fb) fb.style.display = 'block';
    });
    const cl = document.getElementById('copy-link');
    if (cl) cl.addEventListener('click', () => {
      if (navigator.clipboard && link) {
        navigator.clipboard.writeText(link).then(() => toast('کپی شد', 'آدرس صفحه فرزند کپی شد.', 'ok')).catch(() => {});
      }
    });
    const sh = document.getElementById('share-link');
    if (sh) {
      if (navigator.share && link) {
        sh.addEventListener('click', () => {
          navigator.share({ title: 'ردیاب فرزند', text: 'این صفحه را روی گوشی فرزند باز کن و شماره‌اش را وارد کن:', url: link })
            .catch(() => {});
        });
      } else sh.style.display = 'none';
    }
    const wa = document.getElementById('wa-link');
    if (wa && link) {
      wa.addEventListener('click', () => {
        window.open('https://wa.me/?text=' + encodeURIComponent('این صفحه را روی گوشی فرزند باز کن و شماره‌اش را وارد کن: ' + link), '_blank');
      });
    }
  });

  // پاک کردن هشدارها
  document.getElementById('btn-clear-alerts').addEventListener('click', () => {
    state.alerts = [];
    saveAlerts(); renderAlerts(); updateBadges();
    toast('پاک شد', 'لیست هشدارها خالی شد.', 'warn');
  });

  // نقشه: رسم مناطق ذخیره‌شده
  for (const z of state.zones) drawZone(z);

  // رندر اولیه
  renderChildren();
  renderZones();
  renderAlerts();
  updateBadges();

  checkServer();
  setInterval(checkServer, 5000);

  // اولین بار: اگر فرزندی هست، محدوده را نشان بده
  const first = state.children.find((c) => c.latest);
  if (first && first.latest) {
    map.fitBounds(state.children.filter((c) => c.latest).map((c) => [c.latest.lat, c.latest.lon]));
  }

  pollChildren();
  setInterval(pollChildren, 3000);
}

document.addEventListener('DOMContentLoaded', init);
