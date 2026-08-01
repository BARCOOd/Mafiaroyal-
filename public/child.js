/* ==========================================================
   ردیاب فرزند — صفحه فرزند (ارسال موقعیت GPS)
   ========================================================== */

'use strict';

const toFa = (s) => String(s).replace(/[0-9]/g, (c) => '۰۱۲۳۴۵۶۷۸۹'[c]);
const faNum = (n) => (isFinite(n) ? Number(n).toLocaleString('fa-IR') : '—');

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

const state = {
  phone: localStorage.getItem('rt_child_phone') || '',
  name: localStorage.getItem('rt_child_name') || '',
  serverUrl: localStorage.getItem('rt_child_server') || '',
  sharing: false,
  watchId: null,
  lastPos: null,
  lastSend: 0,
  serverOk: null,
  battery: null,
};

const $ = (id) => document.getElementById(id);

/* ---------- آدرس سرور ----------
   اولویت: پارامتر ?server= در آدرس > فیلد ذخیره‌شده > همین آدرس (هم‌ریشه) */
function serverBase() {
  try {
    const p = new URLSearchParams(location.search).get('server');
    if (p) return p.replace(/\/+$/, '');
  } catch (e) { /* نادیده */ }
  if (state.serverUrl) return state.serverUrl.replace(/\/+$/, '');
  return location.origin;
}

/* ---------- ذخیره ورودی‌ها ---------- */
$('c-phone').value = state.phone;
$('c-name').value = state.name;
$('c-server').value = state.serverUrl;
$('c-phone').addEventListener('input', (e) => {
  state.phone = e.target.value.trim();
  localStorage.setItem('rt_child_phone', state.phone);
});
$('c-name').addEventListener('input', (e) => {
  state.name = e.target.value.trim();
  localStorage.setItem('rt_child_name', state.name);
});
$('c-server').addEventListener('input', (e) => {
  state.serverUrl = e.target.value.trim();
  localStorage.setItem('rt_child_server', state.serverUrl);
  setServerStat(null); // بررسی دوباره
});

/* ---------- باتری ---------- */
function initBattery() {
  if (navigator.getBattery) {
    navigator.getBattery().then((b) => {
      const upd = () => { state.battery = Math.round(b.level * 100); renderStats(); };
      b.addEventListener('levelchange', upd);
      upd();
    }).catch(() => {});
  }
}

/* ---------- ارسال به سرور ---------- */
async function sendPosition(pos) {
  const phone = normPhone(state.phone);
  if (!phone) return false;

  const coords = pos.coords;
  const now = Date.now();
  let speed = coords.speed;
  if ((!speed || speed < 0) && state.lastPos) {
    const dt = (now - state.lastTs) / 1000;
    if (dt > 0) {
      const R = 6371000, toRad = (d) => (d * Math.PI) / 180;
      const dLat = toRad(coords.latitude - state.lastPos.latitude);
      const dLon = toRad(coords.longitude - state.lastPos.longitude);
      const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(state.lastPos.latitude)) * Math.cos(toRad(coords.latitude)) * Math.sin(dLon / 2) ** 2;
      speed = (2 * R * Math.asin(Math.sqrt(a))) / dt;
    }
  }

  try {
    const res = await fetch(serverBase() + '/api/location', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone,
        lat: coords.latitude,
        lon: coords.longitude,
        acc: coords.accuracy || 0,
        speed: speed && speed > 0 ? speed : 0,
        battery: state.battery,
        ts: now,
      }),
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    state.lastSend = now;
    setServerStat(true);
    return true;
  } catch (e) {
    setServerStat(false);
    return false;
  }
}

/* ---------- GPS ---------- */
function onPosition(pos) {
  state.lastPos = pos.coords;
  state.lastTs = Date.now();
  renderStats();
  if (state.sharing && Date.now() - state.lastSend > 4000) {
    sendPosition(pos);
  }
}

function onError(err) {
  const msg = err.code === 1 ? 'دسترسی به موقعیت رد شد — اجازه‌ی موقعیت را بده.'
    : err.code === 2 ? 'موقعیت یافت نشد — بیرون از ساختمان باش یا GPS را روشن کن.'
    : 'خطای موقعیت‌یابی — دوباره تلاش کن.';
  const el = $('c-status');
  el.textContent = 'خطا: ' + msg;
  el.style.color = '#f87171';
  if (state.sharing) {
    // تلاش دوباره
    setTimeout(() => {
      if (state.sharing && state.watchId == null) startSharing();
    }, 4000);
  }
  renderStats();
}

function startSharing() {
  const phone = normPhone(state.phone);
  if (!phone) {
    $('c-status').textContent = 'شماره وارد کن';
    $('c-status').style.color = '#fbbf24';
    $('c-phone').focus();
    return;
  }
  if (!navigator.geolocation) {
    $('c-status').textContent = 'GPS پشتیبانی نمی‌شود';
    $('c-status').style.color = '#f87171';
    return;
  }
  state.sharing = true;
  $('c-share').textContent = '⏸ توقف اشتراک‌گذاری';
  $('c-share').classList.remove('off');
  $('c-status').textContent = 'در حال دریافت GPS…';
  $('c-status').style.color = '';

  state.watchId = navigator.geolocation.watchPosition(onPosition, onError, {
    enableHighAccuracy: true,
    maximumAge: 5000,
    timeout: 20000,
  });
  // ارسال فوری موقعیت آخر (اگر ذخیره شده)
  if (state.lastPos) sendPosition({ coords: state.lastPos });
}

function stopSharing() {
  state.sharing = false;
  if (state.watchId != null) {
    navigator.geolocation.clearWatch(state.watchId);
    state.watchId = null;
  }
  $('c-share').textContent = '▶️ شروع اشتراک‌گذاری موقعیت';
  $('c-share').classList.add('off');
  $('c-status').textContent = 'خاموش';
  $('c-status').style.color = '';
}

$('c-share').addEventListener('click', () => {
  if (state.sharing) stopSharing();
  else startSharing();
});

/* ---------- وضعیت سرور ---------- */
function setServerStat(ok) {
  state.serverOk = ok;
  const el = $('c-server');
  el.classList.toggle('on', ok === true);
  el.classList.toggle('off', ok === false);
  el.querySelector('span:last-child').textContent =
    ok === true ? 'به سرور والد متصل است' : ok === false ? 'اتصال به سرور قطع شد — شبکه را چک کن' : 'بررسی سرور…';
}

setInterval(async () => {
  try {
    const res = await fetch(serverBase() + '/api/status');
    if (res.ok) setServerStat(true);
    else setServerStat(false);
  } catch (e) {
    setServerStat(false);
  }
}, 5000);

/* ---------- رندر ---------- */
function renderStats() {
  const p = state.lastPos;
  if (p) {
    $('c-coord').textContent = p.latitude.toFixed(5) + ', ' + p.longitude.toFixed(5);
    $('c-acc').textContent = p.accuracy ? '±' + faNum(Math.round(p.accuracy)) + ' متر' : '—';
    const sp = p.speed || 0;
    $('c-speed').textContent = sp > 0 ? faNum((sp * 3.6).toFixed(1)) + ' کیلومتر/ساعت' : 'ایستاده';
  }
  if (state.battery != null) $('c-batt').textContent = faNum(state.battery) + '٪';
  if (state.lastSend) $('c-last').textContent = toFa(new Date(state.lastSend).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
  if (state.sharing && p && !$('c-status').textContent.includes('خطا')) {
    $('c-status').textContent = 'فعال ✅';
    $('c-status').style.color = '#4ade80';
  }
}

initBattery();
renderStats();
