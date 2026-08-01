/*
 * موتور نقشه سبک — بدون هیچ کتابخانه خارجی
 * -----------------------------------------
 * رندر تایل‌های OpenStreetMap + لایه SVG (مسیر و دایره‌ها) + لایه نشانگر
 * پشتیبانی: کشیدن، زوم با اسکرول/دکمه/لمس دوقلو، کاشی نامحدود
 */

(function (global) {
  'use strict';

  const TILE = 256;

  // ---------- ریاضیات وب‌مرکاتور ----------
  function lonLatToWorld(lon, lat, z) {
    const n = Math.pow(2, z);
    const x = ((lon + 180) / 360) * n * TILE;
    const sinLat = Math.sin((lat * Math.PI) / 180);
    const y = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * n * TILE;
    return { x, y };
  }
  function worldToLonLat(x, y, z) {
    const n = Math.pow(2, z);
    const lon = (x / n / TILE) * 360 - 180;
    const lat = (180 / Math.PI) * (2 * Math.atan(Math.exp((0.5 - y / n / TILE) * 2 * Math.PI)) - Math.PI / 2);
    return { lon, lat };
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function haversine(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const toRad = (d) => (d * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(a));
  }

  // ---------- سازنده ----------
  function MapView(container, opts) {
    opts = opts || {};
    this.container = typeof container === 'string' ? document.querySelector(container) : container;
    this.tileUrl = opts.tileUrl || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
    this.minZoom = opts.minZoom || 2;
    this.maxZoom = opts.maxZoom || 19;
    this.listeners = {};

    this.center = { lat: opts.lat || 35.7219, lon: opts.lon || 51.3347 };
    this.zoom = opts.zoom || 15;

    // ساخت DOM
    const el = this.container;
    el.classList.add('mapview');
    el.style.position = 'relative';
    el.style.overflow = 'hidden';
    el.style.touchAction = 'none';
    el.innerHTML = '';

    this.tileLayer = document.createElement('div');
    this.tileLayer.className = 'mapview-tiles';
    this.svgLayer = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.svgLayer.setAttribute('class', 'mapview-svg');
    this.svgLayer.style.position = 'absolute';
    this.svgLayer.style.inset = '0';
    this.svgLayer.style.width = '100%';
    this.svgLayer.style.height = '100%';
    this.svgLayer.style.pointerEvents = 'none';
    this.markerLayer = document.createElement('div');
    this.markerLayer.className = 'mapview-markers';
    this.markerLayer.style.position = 'absolute';
    this.markerLayer.style.inset = '0';
    this.markerLayer.style.pointerEvents = 'none';

    el.appendChild(this.tileLayer);
    el.appendChild(this.svgLayer);
    el.appendChild(this.markerLayer);

    // کنترل‌های زوم
    this.controls = document.createElement('div');
    this.controls.className = 'mapview-controls';
    this.controls.style.position = 'absolute';
    this.controls.style.left = '10px';
    this.controls.style.bottom = '40px';
    this.controls.style.zIndex = '500';
    this.controls.style.display = 'flex';
    this.controls.style.flexDirection = 'column';
    this.controls.style.gap = '4px';
    const mkBtn = (label, dz) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.type = 'button';
      b.style.cssText = 'width:34px;height:34px;border:none;border-radius:8px;background:rgba(255,255,255,.92);color:#111;font-size:18px;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.25);line-height:1;';
      b.addEventListener('click', (e) => { e.stopPropagation(); this.zoomBy(dz, null); });
      b.addEventListener('mousedown', (e) => e.stopPropagation());
      b.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
      return b;
    };
    this.controls.appendChild(mkBtn('+', 1));
    this.controls.appendChild(mkBtn('−', -1));
    el.appendChild(this.controls);

    // اتریبیوشن
    this.attr = document.createElement('div');
    this.attr.className = 'mapview-attr';
    this.attr.style.cssText = 'position:absolute;right:4px;bottom:2px;z-index:500;font-size:10px;background:rgba(255,255,255,.75);padding:1px 5px;border-radius:4px;color:#555;direction:ltr;';
    this.attr.innerHTML = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener" style="color:#555">OpenStreetMap</a>';
    el.appendChild(this.attr);

    // نشانگرهای مدیریت‌شده
    this.markers = new Map();      // id -> {el, lat, lon}
    this.polylines = new Map();    // id -> {path, color, width}
    this.circles = new Map();      // id -> {lat, lon, radius, color, dashed}
    this.labels = new Map();       // id -> {lat, lon, html}

    this.tiles = new Map();        // "z/x/y" -> img

    this._bindEvents();
    if (window.ResizeObserver) {
      this._resizeObs = new ResizeObserver(() => this.render());
      this._resizeObs.observe(el);
    }

    this.render();
  }

  // ---------- رویدادها ----------
  MapView.prototype.on = function (ev, fn) {
    (this.listeners[ev] = this.listeners[ev] || []).push(fn);
  };
  MapView.prototype._emit = function (ev, arg) {
    (this.listeners[ev] || []).forEach((f) => f(arg));
  };

  MapView.prototype._bindEvents = function () {
    const el = this.container;
    let dragging = false, moved = false;
    let startX = 0, startY = 0;
    let downTarget = null;
    let touches = new Map(); // id -> {x,y}

    const onDown = (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      downTarget = e.target;
      // کلیک روی کنترل‌ها یا نشانگرها نباید نقشه را بکشد یا کلیک محسوب شود
      if (downTarget && downTarget.closest && downTarget.closest('.mapview-controls, .mapview-markers')) return;
      touches = new Map();
      for (const t of e.touches || [{ identifier: 0, clientX: e.clientX, clientY: e.clientY }]) {
        touches.set(t.identifier, { x: t.clientX, y: t.clientY });
      }
      if (touches.size === 1) {
        dragging = true; moved = false;
        startX = e.clientX; startY = e.clientY;
        this._emit('dragstart', {});
      }
    };
    const onMove = (e) => {
      if (e.touches) {
        const nt = new Map();
        for (const t of e.touches) nt.set(t.identifier, { x: t.clientX, y: t.clientY });
        if (nt.size === 2) {
          // پینچ‌زوم
          const [a, b] = [...nt.values()];
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          const prev = [...touches.values()];
          const prevDist = prev.length === 2 ? Math.hypot(prev[0].x - prev[1].x, prev[0].y - prev[1].y) : dist;
          const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
          if (prevDist > 0 && Math.abs(dist - prevDist) > 8) {
            this.zoomAt(mid.x, mid.y, Math.log2(dist / prevDist));
          }
          touches = nt;
          return;
        }
        touches = nt;
      }
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
      if (moved) {
        this._panByPx(dx, dy);
        startX = e.clientX; startY = e.clientY;
      }
      if (e.touches && e.cancelable) e.preventDefault();
    };
    const onUp = () => {
      if (dragging) { dragging = false; this._emit('dragend', {}); }
      const isMapHit = downTarget && downTarget.closest && !downTarget.closest('.mapview-controls, .mapview-markers');
      if (!moved && isMapHit) this._emit('click', this._eventLonLat({ clientX: lastUpX, clientY: lastUpY }));
      downTarget = null;
    };
    let lastUpX = 0, lastUpY = 0;

    el.addEventListener('mousedown', (e) => { onDown(e); lastUpX = e.clientX; lastUpY = e.clientY; });
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', (e) => { lastUpX = e.clientX; lastUpY = e.clientY; onUp(); });

    el.addEventListener('touchstart', (e) => { onDown(e); }, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: false });
    el.addEventListener('touchend', (e) => {
      const t = e.changedTouches[0];
      if (t) { lastUpX = t.clientX; lastUpY = t.clientY; }
      onUp();
    }, { passive: true });

    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      this.zoomAt(e.clientX - rect.left, e.clientY - rect.top, -e.deltaY / 120);
    }, { passive: false });

    el.addEventListener('dblclick', (e) => {
      const rect = el.getBoundingClientRect();
      this.zoomAt(e.clientX - rect.left, e.clientY - rect.top, 1);
    });
  };

  MapView.prototype._eventLonLat = function (e) {
    const rect = this.container.getBoundingClientRect();
    const cssX = e.clientX - rect.left, cssY = e.clientY - rect.top;
    const w = this._cssToWorld(cssX, cssY);
    const g = worldToLonLat(w.x, w.y, this._zInt());
    return { lat: g.lat, lon: g.lon };
  };

  // ---------- تبدیل‌ها ----------
  MapView.prototype._zInt = function () { return Math.floor(this.zoom); };
  MapView.prototype._scale = function () { return Math.pow(2, this.zoom - this._zInt()); };

  MapView.prototype._offset = function () {
    const W = this.container.clientWidth, H = this.container.clientHeight;
    const c = lonLatToWorld(this.center.lon, this.center.lat, this._zInt());
    const s = this._scale();
    return { ox: W / 2 - c.x * s, oy: H / 2 - c.y * s, s, W, H };
  };
  MapView.prototype._cssToWorld = function (cssX, cssY) {
    const { ox, oy, s } = this._offset();
    return { x: (cssX - ox) / s, y: (cssY - oy) / s };
  };
  MapView.prototype._worldToCss = function (wx, wy) {
    const { ox, oy, s } = this._offset();
    return { x: wx * s + ox, y: wy * s + oy };
  };

  MapView.prototype._panByPx = function (dx, dy) {
    const z = this._zInt();
    const c = lonLatToWorld(this.center.lon, this.center.lat, z);
    const { s } = this._offset();
    const g = worldToLonLat(c.x - dx / s, c.y - dy / s, z);
    this.center = { lat: g.lat, lon: g.lon };
    this.render();
  };

  // ---------- زوم ----------
  MapView.prototype.zoomBy = function (dz, at) {
    const z = clamp(this.zoom + dz, this.minZoom, this.maxZoom);
    if (z === this.zoom) return;
    if (at) this.zoomAt(at.x, at.y, dz);
    else this.zoomAt(this.container.clientWidth / 2, this.container.clientHeight / 2, dz);
  };
  MapView.prototype.zoomAt = function (cssX, cssY, dz) {
    const zNew = clamp(this.zoom + dz, this.minZoom, this.maxZoom);
    if (zNew === this.zoom) return;
    const zIntOld = this._zInt();
    const wOld = this._cssToWorld(cssX, cssY);
    const zIntNew = Math.floor(zNew);
    // نقطه زیر نشانگر در زوم جدید
    const factor = Math.pow(2, zIntNew - zIntOld);
    const wNew = { x: wOld.x * factor, y: wOld.y * factor };
    const sNew = Math.pow(2, zNew - zIntNew);
    const W = this.container.clientWidth, H = this.container.clientHeight;
    // مرکز جدید طوری که نقطه زیر نشانگر ثابت بماند
    const cNew = { x: wNew.x - (cssX - W / 2) / sNew, y: wNew.y - (cssY - H / 2) / sNew };
    const g = worldToLonLat(cNew.x, cNew.y, zIntNew);
    this.center = { lat: g.lat, lon: g.lon };
    this.zoom = zNew;
    this.render();
  };

  MapView.prototype.setView = function (lat, lon, zoom) {
    this.center = { lat, lon };
    if (zoom != null) this.zoom = clamp(zoom, this.minZoom, this.maxZoom);
    this.render();
  };

  MapView.prototype.fitBounds = function (latLons) {
    if (!latLons || !latLons.length) return;
    let minLat = 90, maxLat = -90, minLon = 180, maxLon = -180;
    for (const [lat, lon] of latLons) {
      minLat = Math.min(minLat, lat); maxLat = Math.max(maxLat, lat);
      minLon = Math.min(minLon, lon); maxLon = Math.max(maxLon, lon);
    }
    const W = this.container.clientWidth, H = this.container.clientHeight;
    const dLat = Math.max(maxLat - minLat, 0.0005);
    const dLon = Math.max(maxLon - minLon, 0.0005);
    this.center = { lat: (minLat + maxLat) / 2, lon: (minLon + maxLon) / 2 };
    // برآورد زوم مناسب
    let z = this.zoom;
    while (z < this.maxZoom) {
      const c = lonLatToWorld(this.center.lon, this.center.lat, Math.floor(z));
      const s = Math.pow(2, z - Math.floor(z));
      const p1 = lonLatToWorld(minLon, maxLat, Math.floor(z));
      const p2 = lonLatToWorld(maxLon, minLat, Math.floor(z));
      const wPx = Math.abs(p2.x - p1.x) * s;
      const hPx = Math.abs(p2.y - p1.y) * s;
      if (wPx <= W * 0.8 && hPx <= H * 0.8) break;
      z += 0.6;
    }
    this.zoom = clamp(z, this.minZoom, this.maxZoom);
    this.render();
  };

  // ---------- رندر ----------
  MapView.prototype.render = function () {
    const W = this.container.clientWidth || 300;
    const H = this.container.clientHeight || 300;
    const zInt = this._zInt();
    const s = this._scale();
    const c = lonLatToWorld(this.center.lon, this.center.lat, zInt);
    const ox = W / 2 - c.x * s;
    const oy = H / 2 - c.y * s;

    // تایل‌ها
    const worldW = TILE * Math.pow(2, zInt);
    const x0 = Math.max(0, Math.floor(-ox / s / TILE));
    const y0 = Math.max(0, Math.floor(-oy / s / TILE));
    const x1 = Math.min(Math.pow(2, zInt) - 1, Math.floor((W - ox) / s / TILE));
    const y1 = Math.min(Math.pow(2, zInt) - 1, Math.floor((H - oy) / s / TILE));
    const maxTiles = 64;
    const wanted = new Set();
    for (let ty = y0; ty <= y1 && ty >= 0; ty++) {
      for (let tx = x0; tx <= x1 && tx >= 0; tx++) {
        if (wanted.size >= maxTiles) break;
        wanted.add(`${zInt}/${tx}/${ty}`);
      }
    }
    // حذف تایل‌های خارج از دید
    for (const key of this.tiles.keys()) {
      if (!wanted.has(key)) {
        const t = this.tiles.get(key);
        t.el.remove();
        this.tiles.delete(key);
      }
    }
    // افزودن تایل‌های جدید
    for (const key of wanted) {
      if (this.tiles.has(key)) continue;
      const [z, tx, ty] = key.split('/').map(Number);
      const img = document.createElement('img');
      img.draggable = false;
      img.alt = '';
      img.style.cssText = `position:absolute;left:${tx * TILE}px;top:${ty * TILE}px;width:${TILE}px;height:${TILE}px;user-select:none;`;
      img.src = this.tileUrl.replace('{z}', z).replace('{x}', tx).replace('{y}', ty);
      img.addEventListener('error', () => { img.style.background = '#d9d4ca'; img.style.opacity = '.35'; });
      this.tileLayer.appendChild(img);
      this.tiles.set(key, { el: img });
    }
    this.tileLayer.style.transform = `translate(${ox}px, ${oy}px) scale(${s})`;
    this.tileLayer.style.transformOrigin = '0 0';

    // SVG: دایره‌ها و خطوط
    const svg = this.svgLayer;
    svg.innerHTML = '';
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const NS = 'http://www.w3.org/2000/svg';

    for (const [id, circle] of this.circles) {
      const p = this._worldToCss(lonLatToWorld(circle.lon, circle.lat, zInt).x, lonLatToWorld(circle.lon, circle.lat, zInt).y);
      const rPx = Math.max(3, circle.radius / (156543.03392 * Math.cos(circle.lat * Math.PI / 180) / Math.pow(2, this.zoom)));
      const cEl = document.createElementNS(NS, 'circle');
      cEl.setAttribute('cx', p.x); cEl.setAttribute('cy', p.y); cEl.setAttribute('r', rPx);
      cEl.setAttribute('fill', circle.color || '#22c55e');
      cEl.setAttribute('fill-opacity', '0.12');
      cEl.setAttribute('stroke', circle.color || '#22c55e');
      cEl.setAttribute('stroke-width', '1.6');
      if (circle.dashed) cEl.setAttribute('stroke-dasharray', '6 4');
      svg.appendChild(cEl);
    }

    for (const [id, pl] of this.polylines) {
      if (!pl.path || pl.path.length < 2) continue;
      let d = '';
      let first = true;
      for (const [lat, lon] of pl.path) {
        const p = this._worldToCss(lonLatToWorld(lon, lat, zInt).x, lonLatToWorld(lon, lat, zInt).y);
        d += (first ? 'M' : 'L') + p.x.toFixed(1) + ' ' + p.y.toFixed(1);
        first = false;
      }
      const pEl = document.createElementNS(NS, 'path');
      pEl.setAttribute('d', d);
      pEl.setAttribute('fill', 'none');
      pEl.setAttribute('stroke', pl.color || '#3b82f6');
      pEl.setAttribute('stroke-width', String(pl.width || 3));
      pEl.setAttribute('stroke-linecap', 'round');
      pEl.setAttribute('stroke-linejoin', 'round');
      pEl.setAttribute('stroke-opacity', '0.85');
      svg.appendChild(pEl);
    }

    // نشانگرها
    for (const [id, mk] of this.markers) {
      const p = this._worldToCss(lonLatToWorld(mk.lon, mk.lat, zInt).x, lonLatToWorld(mk.lon, mk.lat, zInt).y);
      mk.el.style.transform = `translate(${p.x}px, ${p.y}px)`;
    }

    // برچسب‌ها
    for (const [id, lb] of this.labels) {
      const p = this._worldToCss(lonLatToWorld(lb.lon, lb.lat, zInt).x, lonLatToWorld(lb.lon, lb.lat, zInt).y);
      lb.el.style.transform = `translate(${p.x}px, ${p.y}px)`;
    }
  };

  // ---------- عناصر ----------
  MapView.prototype.addMarker = function (id, lat, lon, el, opts) {
    opts = opts || {};
    if (el && el.__mapviewMounted !== this) {
      if (!(el instanceof HTMLElement)) {
        const d = document.createElement('div');
        d.innerHTML = el;
        el = d.firstChild || d;
      }
      el.__mapviewMounted = this;
      el.style.position = 'absolute';
      el.style.left = '0';
      el.style.top = '0';
      el.style.willChange = 'transform';
      el.style.pointerEvents = opts.clickable ? 'auto' : 'none';
      el.style.cursor = opts.clickable ? 'pointer' : 'default';
      el.style.zIndex = String(opts.zIndex || 10);
      if (opts.clickable) {
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          this._emit('markerclick', { id, lonLat: { lat, lon }, event: e });
        });
      }
      this.markerLayer.appendChild(el);
    }
    this.markers.set(id, { el, lat, lon });
    this.render();
    return el;
  };
  MapView.prototype.removeMarker = function (id) {
    const m = this.markers.get(id);
    if (m) m.el.remove();
    this.markers.delete(id);
  };
  MapView.prototype.setMarkerPos = function (id, lat, lon) {
    const m = this.markers.get(id);
    if (!m) return;
    m.lat = lat; m.lon = lon;
    this.render();
  };

  MapView.prototype.addPolyline = function (id, path, opts) {
    opts = opts || {};
    this.polylines.set(id, { path, color: opts.color, width: opts.width });
    this.render();
  };
  MapView.prototype.setPolyline = function (id, path) {
    const p = this.polylines.get(id);
    if (p) { p.path = path; this.render(); }
  };
  MapView.prototype.removePolyline = function (id) { this.polylines.delete(id); this.render(); };

  MapView.prototype.addCircle = function (id, lat, lon, radius, opts) {
    opts = opts || {};
    this.circles.set(id, { lat, lon, radius, color: opts.color, dashed: opts.dashed });
    this.render();
  };
  MapView.prototype.removeCircle = function (id) { this.circles.delete(id); this.render(); };

  MapView.prototype.addLabel = function (id, lat, lon, html, cls) {
    const d = document.createElement('div');
    d.className = 'mapview-label ' + (cls || '');
    d.innerHTML = html;
    d.style.position = 'absolute';
    d.style.left = '0';
    d.style.top = '0';
    d.style.pointerEvents = 'none';
    this.markerLayer.appendChild(d);
    this.labels.set(id, { el: d, lat, lon });
    this.render();
  };
  MapView.prototype.removeLabel = function (id) {
    const l = this.labels.get(id);
    if (l) l.el.remove();
    this.labels.delete(id);
  };

  global.MapView = MapView;
  global.mapMath = { lonLatToWorld, worldToLonLat, haversine, TILE };
})(window);
