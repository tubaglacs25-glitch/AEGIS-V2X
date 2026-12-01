/* ==========================================================================
   AEGIS·V2X — Vanilla JavaScript Controller
   Dashboard, Bilingual Toggle, Web Audio SOS, Overpass Discovery & ML Risk Lab
   ========================================================================== */
'use strict';

const state = {
  section: 'Overview',
  dark: false,
  locale: 'EN',
  incident: false,
  responseStage: 'standby', // 'standby' | 'en-route' | 'arrived'
  countdown: null,
  countdownTimer: null,
  arrivalTimer: null,
  gps: [28.6139, 77.2090],
  locationMode: 'demo',
  dashData: null,
  modelMeta: null,
  alarm: null,
  operatorName: document.body.dataset.operator || 'Demo visitor',
  isDemo: document.body.dataset.demo === 'true',
};

const I18N = {
  EN: {
    nav_overview: 'Overview',
    nav_driver: 'Driver',
    nav_authority: 'Authority',
    nav_hospitals: 'Hospitals',
    nav_analytics: 'Analytics',
    nav_ml: 'ML Risk Lab',
    title_overview: 'Good morning, operator.',
    sub_overview: 'Your road network at a glance. Stay ahead of risk.',
    accidents: 'Reported accidents',
    fatalities: 'Road fatalities',
    injuries: 'People injured',
    coverage: 'States & UTs covered',
    trend_title: 'National road safety',
    trend_sub: 'Reported totals · 2020–2024',
    states_title: 'Highest fatality burden',
    cities_title: 'City snapshot',
    sos_btn: 'Trigger demo SOS',
    sos_safe: 'I’m OK — cancel alert',
    footer_source: 'Source: MoRTH annual report, 2024 · No live government feed connected',
  },
  HI: {
    nav_overview: 'अवलोकन',
    nav_driver: 'ड्राइवर',
    nav_authority: 'अधिकारी',
    nav_hospitals: 'अस्पताल',
    nav_analytics: 'विश्लेषण',
    nav_ml: 'ML जोखिम लैब',
    title_overview: 'सुप्रभात, ऑपरेटर।',
    sub_overview: 'सड़क नेटवर्क का हाल। जोखिम से पहले तैयार रहें।',
    accidents: 'दर्ज दुर्घटनाएं',
    fatalities: 'सड़क दुर्घटना मृत्यु',
    injuries: 'घायल लोग',
    coverage: 'कवर किए गए राज्य',
    trend_title: 'राष्ट्रीय सड़क सुरक्षा',
    trend_sub: 'दर्ज कुल · 2020–2024',
    states_title: 'सबसे अधिक मृत्यु वाले राज्य',
    cities_title: 'शहर की स्थिति',
    sos_btn: 'डेमो SOS शुरू करें',
    sos_safe: 'मैं सुरक्षित हूं — रद्द करें',
    footer_source: 'स्रोत: MoRTH वार्षिक रिपोर्ट, 2024 · कोई लाइव सरकारी फ़ीड नहीं',
  },
};

/* ── Intro Product Film ──────────────────────────────────────────────────── */
const INTRO_SCENES = [
  { kicker: 'THE MOMENT BEFORE', title: 'Every second matters.', copy: 'On a road that never sleeps, one moment can change everything.', visual: 'road', duration: 5000 },
  { kicker: 'AWARENESS, IN REAL TIME', title: 'Introducing intelligent road safety.', copy: 'A connected view of risk, road conditions, and what lies ahead.', visual: 'network', duration: 5000 },
  { kicker: 'ONE CONNECTED ECOSYSTEM', title: 'Detect. Predict. Respond.', copy: 'Road intelligence. Vehicle awareness. ML risk scoring. Emergency coordination.', visual: 'ecosystem', duration: 6000 },
  { kicker: 'A CLEARER PATH TO HELP', title: 'From accident detection to emergency response.', copy: 'A simulated SOS shares location and surfaces nearby care — no real dispatch.', visual: 'response', duration: 6000 },
  { kicker: 'INTRODUCING AEGIS·V2X', title: 'AEGIS·V2X', copy: 'INTELLIGENT ROAD SAFETY & EMERGENCY RESPONSE', visual: 'brand', duration: 6000 },
];
let introIdx = 0;
let introTimer = null;

function buildIntroVisual(visual) {
  const mapSvg = `
    <div class="india-map india-map-${visual === 'ecosystem' ? 'ecosystem' : visual === 'response' ? 'response' : 'network'}">
      <svg viewBox="0 0 320 250" role="presentation">
        <path class="india-map-boundary" d="M135 20 L165 26 L178 48 L205 55 L215 80 L195 102 L210 128 L178 152 L170 185 L145 225 L130 185 L120 155 L92 140 L80 112 L94 86 L86 62 L112 52 Z"/>
        <path class="india-route" d="M108 135 L142 78 L158 185 L198 112"/>
        <path class="india-route india-route-secondary" d="M108 135 L145 180 L198 112"/>
        <g class="india-map-point point-bronze"><circle class="india-map-pulse" cx="142" cy="78" r="3"/></g>
        <g class="india-map-point point-red"><circle class="india-map-pulse" cx="108" cy="135" r="3"/></g>
        <g class="india-map-point point-amber"><circle class="india-map-pulse" cx="145" cy="180" r="3"/></g>
        <g class="india-map-point point-red"><circle class="india-map-pulse" cx="198" cy="112" r="3"/></g>
      </svg>
      <span class="india-map-caption">${visual === 'response' ? 'SIMULATED GPS RESPONSE' : 'INDIA ROAD NETWORK'}</span>
    </div>`;

  const base = `<div class="visual-horizon"></div><div class="visual-fog fog-one"></div><div class="visual-fog fog-two"></div><div class="visual-grid"></div>`;
  if (visual === 'road') {
    return `${base}<div class="highway"><i></i><i></i><i></i></div><div class="car car-one"></div><div class="car car-two"></div><div class="risk-flare"></div>`;
  }
  if (visual === 'network') {
    return `${base}${mapSvg}<div class="network-lines"><i></i><i></i><i></i><i></i><i></i><i></i></div><div class="network-node node-a"></div><div class="network-node node-b"></div><div class="network-node node-c"></div><div class="network-label">ROAD NETWORK / INDIA</div><div class="data-signal signal-a"></div><div class="data-signal signal-b"></div>`;
  }
  if (visual === 'ecosystem') {
    return `${base}${mapSvg}<div class="ecosystem-visual"><div class="eco-line"></div><div class="eco-node"><span>01</span><b>ROAD</b><small>INTELLIGENCE</small></div><div class="eco-node"><span>02</span><b>ML RISK</b><small>PREDICTION</small></div><div class="eco-node"><span>03</span><b>RESPONSE</b><small>COORDINATION</small></div></div>`;
  }
  if (visual === 'response') {
    return `${base}${mapSvg}<div class="response-road"></div><div class="response-car"><i></i></div><div class="sos-pulse">SOS</div><div class="response-route route-one"></div><div class="response-route route-two"></div><div class="hospital-mark hospital-one">+</div><div class="hospital-mark hospital-two">+</div><span class="response-caption">SIMULATED RESPONSE NETWORK</span>`;
  }
  return `${base}<div class="brand-emblem"><div class="emblem-ring"><div class="emblem-shield">A<span></span></div></div><div class="brand-light"></div></div>`;
}

function renderIntroScene(idx) {
  introIdx = idx;
  const sc = INTRO_SCENES[idx];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const vis = document.getElementById('intro-visual');
  vis.className = `intro-visual visual-${sc.visual}`;
  vis.innerHTML = buildIntroVisual(sc.visual);

  document.getElementById('scene-num').textContent = String(idx + 1).padStart(2, '0');
  document.getElementById('scene-kicker').textContent = sc.kicker;
  document.getElementById('scene-title').textContent = sc.title;
  const copyEl = document.getElementById('scene-copy');
  copyEl.textContent = sc.copy;
  copyEl.className = `intro-description ${sc.visual === 'brand' ? 'intro-brand-description' : ''}`;
  document.getElementById('scene-tagline').style.display = idx === INTRO_SCENES.length - 1 ? 'block' : 'none';
  document.getElementById('intro-next-label').textContent = idx === INTRO_SCENES.length - 1 ? 'Enter AEGIS' : 'Continue';

  const dur = reduced ? 1800 : sc.duration;
  document.querySelectorAll('#intro-progress > span').forEach((sp, i) => {
    sp.classList.toggle('is-active', i <= idx);
    const bar = sp.querySelector('i');
    if (bar) {
      bar.style.animation = 'none';
      if (i === idx) {
        void bar.offsetHeight;
        bar.style.animation = `progress-fill ${dur}ms linear both`;
      } else if (i < idx) {
        bar.style.transform = 'scaleX(1)';
      } else {
        bar.style.transform = 'scaleX(0)';
      }
    }
  });

  clearTimeout(introTimer);
  introTimer = setTimeout(() => {
    if (idx < INTRO_SCENES.length - 1) renderIntroScene(idx + 1);
    else closeIntro();
  }, dur);
}

function openIntro() {
  const el = document.getElementById('aegis-intro');
  el.classList.remove('is-exiting');
  el.style.display = 'flex';
  renderIntroScene(0);
}

function closeIntro() {
  clearTimeout(introTimer);
  const el = document.getElementById('aegis-intro');
  el.classList.add('is-exiting');
  setTimeout(() => { el.style.display = 'none'; }, 600);
}

/* ── Helpers ─────────────────────────────────────────────────────────────── */
function fmt(n) { return Number(n).toLocaleString('en-IN'); }
function pct(v) { return v != null ? `${(v * 100).toFixed(1)}%` : '—'; }

function showNotice(msg) {
  document.getElementById('notice-text').textContent = msg;
  document.getElementById('notice-bar').style.display = 'flex';
}

function setAvatar() {
  const initials = state.operatorName
    .trim().split(/\s+/).slice(0, 2).map((p) => p[0] || '').join('').toUpperCase() || 'DV';
  document.getElementById('user-avatar').textContent = initials;
}

function applyLocale() {
  const dict = I18N[state.locale];
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (dict[key]) el.textContent = dict[key];
  });
  document.getElementById('lang-label').textContent = state.locale === 'EN' ? 'EN' : 'हि';
  if (state.section === 'Overview') {
    document.getElementById('heading-title').textContent = dict.title_overview;
    document.getElementById('heading-sub').textContent = dict.sub_overview;
  }
  renderOverview();
}

/* ── Metric & Chart Renderers ────────────────────────────────────────────── */
function metricIconSvg(kind) {
  if (kind === 'activity') return '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>';
  if (kind === 'heart') return '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>';
  if (kind === 'shield') return '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>';
  if (kind === 'alert') return '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>';
  if (kind === 'cpu') return '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/></svg>';
  return '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>';
}

function renderMetricGrid(containerId, cards) {
  const el = document.getElementById(containerId);
  if (!el) return;
  el.innerHTML = cards.map((c) => `
    <div class="metric-card">
      <div class="metric-top">
        <span class="metric-icon ${c.tone}">${metricIconSvg(c.icon)}</span>
        ${c.delta ? `<span class="metric-delta">${c.delta}</span>` : ''}
      </div>
      <div class="metric-value">${c.value}</div>
      <div class="metric-label">${c.label}</div>
      <div class="metric-note">${c.note}</div>
    </div>
  `).join('');
}

function renderOverview() {
  const d = state.dashData;
  if (!d) return;
  const dict = I18N[state.locale];
  const nat = d.national;

  renderMetricGrid('metric-grid-overview', [
    { icon: 'activity', label: dict.accidents, value: fmt(nat.accidents), delta: '+1.5%', note: 'vs. 2023 · reported', tone: 'amber' },
    { icon: 'heart', label: dict.fatalities, value: fmt(nat.fatalities), delta: '+2.5%', note: 'vs. 2023 · reported', tone: 'red' },
    { icon: 'shield', label: dict.injuries, value: fmt(nat.injuries), delta: '+1.9%', note: 'vs. 2023 · reported', tone: 'sage' },
    { icon: 'pin', label: dict.coverage, value: `${nat.coverage} / 36`, delta: '2024', note: 'national coverage', tone: 'stone' },
  ]);

  const trendEl = document.getElementById('trend-chart');
  trendEl.innerHTML = d.trend.map((t) => `
    <div class="trend-column">
      <div class="bar-pair">
        <div class="bar accidents-bar" style="height:${t.accidents_k / 5.2}%" title="${t.accidents_k} thousand accidents"></div>
        <div class="bar fatalities-bar" style="height:${t.fatalities_k / 5.2}%" title="${t.fatalities_k} thousand fatalities"></div>
      </div>
      <span>${t.year}</span>
    </div>
  `).join('');

  const maxKilled = d.states[0]?.killed || 24118;
  document.getElementById('state-list-overview').innerHTML = d.states.slice(0, 5).map((s, i) => `
    <div class="state-row">
      <span class="state-rank">0${i + 1}</span>
      <span class="state-name">${s.name}</span>
      <div class="state-bar-track"><div style="width:${(s.killed / maxKilled) * 100}%"></div></div>
      <b>${fmt(s.killed)}</b>
      <span class="change ${s.delta < 0 ? 'down' : ''}">${s.delta > 0 ? '+' : ''}${s.delta}%</span>
    </div>
  `).join('');

  document.getElementById('city-grid-overview').innerHTML = d.cities.slice(0, 4).map((c) => `
    <div class="city-item">
      <span>${c.name}</span>
      <b>${fmt(c.crashes)}</b>
      <small>crashes · ${fmt(c.fatalities)} fatalities</small>
    </div>
  `).join('');
}

function renderAnalytics() {
  const d = state.dashData;
  if (!d) return;
  const nat = d.national;
  const rate = ((nat.fatalities / nat.accidents) * 100).toFixed(1);

  renderMetricGrid('metric-grid-analytics', [
    { icon: 'activity', label: 'Reported accidents', value: fmt(nat.accidents), note: 'India · 2024', tone: 'amber' },
    { icon: 'heart', label: 'Reported fatalities', value: fmt(nat.fatalities), note: 'India · 2024', tone: 'red' },
    { icon: 'shield', label: 'Fatalities per 100 crashes', value: rate, note: 'Derived from national totals', tone: 'sage' },
    { icon: 'pin', label: 'Geographic resolution', value: 'State / city', note: 'No event coordinates supplied', tone: 'stone' },
  ]);

  const maxKilled = d.states[0]?.killed || 24118;
  document.getElementById('state-list-analytics').innerHTML = d.states.map((s, i) => `
    <div class="state-row">
      <span class="state-rank">${String(i + 1).padStart(2, '0')}</span>
      <span class="state-name">${s.name}</span>
      <div class="state-bar-track"><div style="width:${(s.killed / maxKilled) * 100}%"></div></div>
      <b>${fmt(s.killed)}</b>
      <span class="change ${s.delta < 0 ? 'down' : ''}">${s.delta > 0 ? '+' : ''}${s.delta}%</span>
    </div>
  `).join('');

  document.getElementById('city-ranking-analytics').innerHTML = d.cities.map((c, i) => `
    <div>
      <span class="state-rank">${String(i + 1).padStart(2, '0')}</span>
      <span>${c.name}</span>
      <b>${fmt(c.crashes)}</b>
      <small>${fmt(c.fatalities)} killed</small>
    </div>
  `).join('');

  const imuEl = document.getElementById('imu-analytics-body');
  if (imuEl) {
    const imu = d.imu_analytics;
    if (imu && imu.available) {
      imuEl.innerHTML = `
        <div class="imu-stat-grid">
          <div class="imu-stat-card"><small>Total IMU Rows</small><b>${fmt(imu.total_records)}</b></div>
          <div class="imu-stat-card"><small>Crash Events (${imu.crash_rate_pct}%)</small><b style="color:#b64c3f">${fmt(imu.crash_events)}</b></div>
          <div class="imu-stat-card"><small>Normal Motion Mean</small><b>${imu.normal_stats.mean_motion} m/s²</b></div>
          <div class="imu-stat-card"><small>Crash Impact Mean</small><b style="color:#b64c3f">${imu.crash_stats.mean_motion} m/s²</b></div>
        </div>
        <ul>
          <li><strong>Speed profile:</strong> Normal cruising averages <b>${imu.normal_stats.mean_speed} km/h</b>; post-impact crash records average <b>${imu.crash_stats.mean_speed} km/h</b>.</li>
          <li><strong>MPU-6050 peak shock:</strong> Up to <b>${imu.crash_stats.max_motion} m/s²</b> (mean Acc_X ${imu.crash_stats.mean_acc_x}, Acc_Y ${imu.crash_stats.mean_acc_y}, Acc_Z ${imu.crash_stats.mean_acc_z}).</li>
          <li><strong>NEO-6M GPS corridor:</strong> Centered at <code>${imu.gps_center.lat}°N, ${imu.gps_center.lon}°E</code> (Hyderabad).</li>
        </ul>`;
    } else {
      imuEl.innerHTML = `<div class="empty-feed"><b>IMU dataset not loaded</b></div>`;
    }
  }
}

function renderAuthority() {
  const d = state.dashData;
  if (!d) return;

  renderMetricGrid('metric-grid-authority', [
    { icon: 'alert', label: 'Open demo incidents', value: state.incident ? '01' : '00', note: 'Shared event feed', tone: state.incident ? 'red' : 'stone' },
    { icon: 'pin', label: 'Vehicle nodes', value: '12', note: 'Simulated sensor units', tone: 'sage' },
    { icon: 'shield', label: 'Road interventions', value: '03', note: 'Approval required', tone: 'amber' },
    { icon: 'activity', label: 'Response time', value: '—', note: 'No live agency connection', tone: 'stone' },
  ]);

  const maxKilled = d.states[0]?.killed || 24118;
  document.getElementById('state-list-authority').innerHTML = d.states.slice(0, 8).map((s, i) => `
    <div class="state-row">
      <span class="state-rank">${String(i + 1).padStart(2, '0')}</span>
      <span class="state-name">${s.name}</span>
      <div class="state-bar-track"><div style="width:${(s.killed / maxKilled) * 100}%"></div></div>
      <b>${fmt(s.killed)}</b>
      <span class="change ${s.delta < 0 ? 'down' : ''}">${s.delta > 0 ? '+' : ''}${s.delta}%</span>
    </div>
  `).join('');

  const feed = document.getElementById('authority-feed');
  if (state.incident) {
    feed.innerHTML = `
      <div class="feed-event">
        <div class="feed-icon">${metricIconSvg('alert')}</div>
        <div>
          <b>AG-24-118 · Crash alert</b>
          <small>${state.locationMode === 'gps' ? 'Device location' : 'Demo location · New Delhi'} · Severity: simulated</small>
          <small>Authority and hospital dashboards updated</small>
        </div>
        <span class="incident-status">OPEN</span>
      </div>`;
  } else {
    feed.innerHTML = `<div class="empty-feed"><b>No active incidents</b><span>Trigger a demo SOS from Overview or Driver to test the shared workflow.</span></div>`;
  }
}

function renderResponseStatus() {
  const el = document.getElementById('response-status');
  if (!state.incident) {
    el.innerHTML = `<div class="empty-feed"><b>No active response</b><span>Generated demo SOS incidents will appear here.</span></div>`;
    return;
  }
  const enRouteOrArrived = state.responseStage !== 'standby';
  const arrived = state.responseStage === 'arrived';
  el.innerHTML = `
    <div class="case-id">INCIDENT <b>AG-24-118</b><span class="incident-status">OPEN</span></div>
    <div class="timeline">
      <div class="timeline-item done"><i></i><div><b>Impact alert detected</b><small>Demo incident AG-24-118 · New Delhi</small></div></div>
      <div class="timeline-item done"><i></i><div><b>Family alert</b><small>Simulated notification logged</small></div></div>
      <div class="timeline-item done"><i></i><div><b>Nearby hospitals</b><small>Demo notification logged · no real facility contacted</small></div></div>
      <div class="timeline-item ${enRouteOrArrived ? 'done' : ''}"><i></i><div><b>Ambulance ${arrived ? 'arrived' : 'en route'}</b><small>${arrived ? 'Arrived at demo location · simulated' : 'ETA 6 min · simulated vehicle'}</small></div></div>
    </div>
    <div class="demo-response-note"><span>Response timeline is a visual demo. No contacts, hospitals or ambulance services receive this event.</span></div>`;
}

let driverMap = null;
let driverMarker = null;
let driverRouteLayer = null;
let driverDestMarker = null;
let hospitalsMap = null;
let hospitalsLayerGroup = null;

function ensureDriverMap() {
  if (typeof L === 'undefined') return null;
  const el = document.getElementById('driver-osm-map');
  if (!el) return null;
  if (!driverMap) {
    driverMap = L.map(el, { zoomControl: true }).setView(state.gps, 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(driverMap);
    driverMarker = L.marker(state.gps).addTo(driverMap).bindPopup('Current Origin');
  }
  setTimeout(() => driverMap.invalidateSize(), 120);
  return driverMap;
}

function ensureHospitalsMap() {
  if (typeof L === 'undefined') return null;
  const el = document.getElementById('hospitals-osm-map');
  if (!el) return null;
  if (!hospitalsMap) {
    hospitalsMap = L.map(el, { zoomControl: true }).setView(state.gps, 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(hospitalsMap);
    hospitalsLayerGroup = L.layerGroup().addTo(hospitalsMap);
    L.circleMarker(state.gps, { radius: 8, color: '#2563eb', fillColor: '#3b82f6', fillOpacity: 0.9 })
      .addTo(hospitalsLayerGroup)
      .bindPopup('Your Location');
  }
  setTimeout(() => hospitalsMap.invalidateSize(), 120);
  return hospitalsMap;
}

async function searchOsmRoute() {
  const dest = document.getElementById('destination').value.trim();
  if (!dest) {
    showNotice('Enter a destination first.');
    return;
  }
  const btn = document.getElementById('search-route-btn');
  btn.disabled = true;
  btn.textContent = 'Routing…';
  const [lat, lon] = state.gps;
  try {
    const res = await fetch(`/api/route?from_lat=${lat}&from_lon=${lon}&destination=${encodeURIComponent(dest)}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Routing failed');

    document.getElementById('driver-route-dist').textContent = `${data.distance_km} km`;
    document.getElementById('driver-route-eta').textContent = `~${data.duration_min} min`;
    document.getElementById('driver-map-caption').textContent = `OSM Route · ${data.distance_km} km (${data.duration_min} min)`;

    const map = ensureDriverMap();
    if (map) {
      if (driverRouteLayer) map.removeLayer(driverRouteLayer);
      if (driverDestMarker) map.removeLayer(driverDestMarker);
      driverMarker.setLatLng([lat, lon]);
      driverDestMarker = L.marker(data.to).addTo(map).bindPopup(data.destination_name).openPopup();
      driverRouteLayer = L.polyline(data.geometry, { color: '#c2673d', weight: 4, opacity: 0.9 }).addTo(map);
      map.fitBounds(driverRouteLayer.getBounds(), { padding: [24, 24] });
    }
    showNotice(`OpenStreetMap route loaded: ${data.distance_km} km (~${data.duration_min} min).`);
  } catch (err) {
    showNotice(err.message || 'OpenStreetMap routing unavailable.');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Search';
  }
}

async function discoverHospitals() {
  const container = document.getElementById('hospitals-container');
  container.innerHTML = `<div class="empty-feed"><div class="loading-ring"></div><b>Searching OpenStreetMap…</b><span>Querying nearby hospitals &amp; clinics within 5 km.</span></div>`;
  const [lat, lon] = state.gps;
  const map = ensureHospitalsMap();
  try {
    const res = await fetch(`/api/nearby-hospitals?lat=${lat}&lon=${lon}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Discovery unavailable');
    const list = data.facilities || [];
    if (!list.length) {
      container.innerHTML = `<div class="empty-feed"><b>No named facilities found</b><span>Try again later or test from another coordinate.</span></div>`;
      return;
    }
    document.getElementById('facility-source-tag').textContent = (data.provider || 'OPENSTREETMAP').toUpperCase();
    if (map && hospitalsLayerGroup) {
      hospitalsLayerGroup.clearLayers();
      const bounds = [[lat, lon]];
      L.circleMarker([lat, lon], { radius: 8, color: '#2563eb', fillColor: '#3b82f6', fillOpacity: 0.9 })
        .addTo(hospitalsLayerGroup)
        .bindPopup('Origin Location');
      list.forEach((h) => {
        bounds.push([h.lat, h.lon]);
        L.marker([h.lat, h.lon])
          .addTo(hospitalsLayerGroup)
          .bindPopup(`<b>${h.name}</b><br/>${h.type} · ${h.distance_km} km<br/><a href="https://www.openstreetmap.org/directions?from=${lat},${lon}&to=${h.lat},${h.lon}" target="_blank" rel="noreferrer">Directions ↗</a>`);
      });
      map.fitBounds(bounds, { padding: [24, 24] });
    }
    container.innerHTML = `<div class="facility-list">${list.map((h) => `
      <div class="facility-row">
        <div class="facility-icon">${metricIconSvg('heart')}</div>
        <div><b>${h.name}</b><small>${h.type} · ${h.distance_km} km · ${h.lat.toFixed(4)}, ${h.lon.toFixed(4)}</small></div>
        <a href="https://www.openstreetmap.org/directions?from=${lat},${lon}&to=${h.lat},${h.lon}" target="_blank" rel="noreferrer">Directions ↗</a>
      </div>`).join('')}</div>`;
  } catch {
    container.innerHTML = `<div class="empty-feed"><b>Live discovery unavailable</b><span>OpenStreetMap search may be rate-limited or offline.</span><button class="outline-button" id="retry-hosp" type="button">Retry search</button></div>`;
    document.getElementById('retry-hosp')?.addEventListener('click', discoverHospitals);
  }
}

/* ── SOS Alarm & Countdown ───────────────────────────────────────────────── */
function stopAlarm() {
  if (!state.alarm) return;
  clearInterval(state.alarm.interval);
  try { state.alarm.osc.stop(); void state.alarm.ctx.close(); } catch {}
  state.alarm = null;
}

function startAlarm() {
  stopAlarm();
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 720;
    gain.gain.value = 0.075;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    let high = false;
    const interval = setInterval(() => {
      high = !high;
      osc.frequency.setTargetAtTime(high ? 920 : 620, ctx.currentTime, 0.04);
    }, 420);
    state.alarm = { ctx, osc, interval };
    void ctx.resume();
  } catch {
    showNotice('Alarm sound is unavailable in this browser. The on-screen countdown still works.');
  }
}

function beginDemoSOS() {
  clearTimeout(state.countdownTimer);
  clearTimeout(state.arrivalTimer);
  state.incident = false;
  state.responseStage = 'standby';
  state.countdown = 10;
  document.getElementById('sos-overlay').style.display = 'flex';
  document.getElementById('sos-count').textContent = '10';
  document.getElementById('sos-safe-btn').focus();
  startAlarm();
  tickCountdown();
}

function tickCountdown() {
  if (state.countdown === null) return;
  if (state.countdown <= 0) {
    stopAlarm();
    state.countdown = null;
    state.incident = true;
    state.responseStage = 'en-route';
    document.getElementById('sos-overlay').style.display = 'none';
    document.getElementById('incident-banner').style.display = 'flex';
    document.getElementById('incident-status-text').textContent = 'Simulated response in progress';
    document.getElementById('incident-badge').textContent = 'EN ROUTE';
    document.getElementById('hospital-notice').style.display = '';
    showNotice('DEMO ONLY: simulated family and nearby-hospital alerts sent. Ambulance is en route.');
    switchSection('Hospitals');
    renderResponseStatus();
    renderAuthority();

    state.arrivalTimer = setTimeout(() => {
      state.responseStage = 'arrived';
      document.getElementById('incident-status-text').textContent = 'Ambulance arrived at the demo location';
      document.getElementById('incident-badge').textContent = 'ARRIVED';
      renderResponseStatus();
      showNotice('DEMO ONLY: ambulance arrived at the demo location. No real response was dispatched.');
    }, 18000);
    return;
  }
  document.getElementById('sos-count').textContent = String(state.countdown);
  state.countdown -= 1;
  state.countdownTimer = setTimeout(tickCountdown, 1000);
}

function cancelDemoSOS() {
  stopAlarm();
  clearTimeout(state.countdownTimer);
  state.countdown = null;
  document.getElementById('sos-overlay').style.display = 'none';
  showNotice('You confirmed you are OK. The demo alert was cancelled; no one was contacted.');
}

/* ── ML Risk Lab ─────────────────────────────────────────────────────────── */
function populateStateDropdown() {
  const sel = document.getElementById('ml-state');
  if (!sel || !state.dashData) return;
  state.dashData.states.forEach((s) => {
    const opt = document.createElement('option');
    opt.value = s.name;
    opt.textContent = `${s.name} (${fmt(s.killed)} killed in 2024)`;
    sel.appendChild(opt);
  });
}

async function loadMLMetadata() {
  try {
    const res = await fetch('/api/model-info');
    state.modelMeta = await res.json();
  } catch {
    state.modelMeta = { available: false };
  }
  renderMLOverviewCards();
  renderMLBenchmark();
  renderMLExplainability();
}

function renderMLOverviewCards() {
  const m = state.modelMeta || {};
  const badge = document.getElementById('ml-status-badge');
  const pill = document.getElementById('sidebar-ml-pill');
  const topStatus = document.getElementById('ml-topbar-status');

  if (m.available) {
    badge.textContent = 'MODEL LOADED';
    if (pill) pill.textContent = `AUC ${(m.auc_roc * 100).toFixed(0)}%`;
    if (topStatus) topStatus.textContent = 'ML Pipeline Active';
  } else {
    badge.textContent = 'FALLBACK';
    if (topStatus) topStatus.textContent = 'Heuristic Fallback';
  }

  renderMetricGrid('metric-grid-ml', [
    { icon: 'cpu', label: 'Active estimator', value: m.available ? 'GradBoost' : 'Fallback', delta: m.available ? `Thresh ${m.optimal_threshold}` : 'Offline', note: m.algorithm || 'Run ml/train.py', tone: 'sage' },
    { icon: 'shield', label: 'Held-out ROC-AUC', value: m.available ? m.auc_roc.toFixed(4) : '—', note: '5-fold GridSearchCV tuned', tone: 'amber' },
    { icon: 'activity', label: 'Test Accuracy', value: m.available ? pct(m.accuracy) : '—', note: `${m.test_size || 0} unseen samples`, tone: 'stone' },
    { icon: 'alert', label: 'Test F1 Score', value: m.available ? m.f1.toFixed(4) : '—', note: 'OOF threshold calibrated', tone: 'red' },
  ]);
}

function renderMLBenchmark() {
  const el = document.getElementById('ml-benchmark-container');
  const m = state.modelMeta;
  if (!m || !m.available || !m.benchmark?.length) {
    el.innerHTML = `<div class="empty-feed"><b>No benchmark data</b><span>Run python ml/train.py to train and benchmark all 4 models.</span></div>`;
    return;
  }
  el.innerHTML = `
    <table class="ml-bench-table">
      <thead>
        <tr><th>Algorithm</th><th>CV Acc</th><th>CV AUC</th><th>Test F1</th><th>Test AUC</th><th>Time</th></tr>
      </thead>
      <tbody>
        ${m.benchmark.map((r, i) => `
          <tr class="${i === 0 ? 'is-best' : ''}">
            <td>${r.model}</td>
            <td>${r.cv_accuracy.toFixed(1)}%</td>
            <td>${r.cv_roc_auc.toFixed(3)}</td>
            <td>${r.test_f1.toFixed(3)}</td>
            <td>${r.test_roc_auc.toFixed(3)}</td>
            <td>${r.fit_sec}s</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
    <p class="panel-footnote">Best tuned hyperparameters: learning_rate=${m.best_params?.learning_rate}, max_depth=${m.best_params?.max_depth}, n_estimators=${m.best_params?.n_estimators}, subsample=${m.best_params?.subsample}</p>`;
}

function renderMLExplainability() {
  const el = document.getElementById('ml-explain-container');
  const m = state.modelMeta;
  if (!m || !m.available || !m.feature_importance?.length) {
    el.innerHTML = `<div class="empty-feed"><b>No feature importance data</b><span>Run python ml/train.py first.</span></div>`;
    return;
  }
  const top = m.feature_importance.slice(0, 6);
  const maxImp = Math.max(...top.map((i) => i.importance), 0.001);
  const cm = m.confusion_matrix || [[0, 0], [0, 0]];
  el.innerHTML = `
    <div class="ml-imp-list">
      ${top.map((item) => `
        <div class="ml-imp-row">
          <span>${item.feature}</span>
          <div class="ml-imp-bar"><div style="width:${Math.max(4, (item.importance / maxImp) * 100)}%"></div></div>
          <b>${item.importance.toFixed(3)}</b>
        </div>
      `).join('')}
    </div>
    <div class="ml-cm-grid">
      <div class="ml-cm-cell"><small>True Safe (TN)</small><strong>${cm[0][0]}</strong></div>
      <div class="ml-cm-cell"><small>False Alarm (FP)</small><strong>${cm[0][1]}</strong></div>
      <div class="ml-cm-cell"><small>Missed Risk (FN)</small><strong>${cm[1][0]}</strong></div>
      <div class="ml-cm-cell"><small>Detected Risk (TP)</small><strong>${cm[1][1]}</strong></div>
    </div>`;
}

async function predictML(payload, updateSidebarCards = false) {
  const res = await fetch('/api/predict-risk', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (updateSidebarCards) {
    const ov = document.getElementById('overview-ml-badge');
    const ds = document.getElementById('driver-ml-score');
    const dv = document.getElementById('driver-ml-verdict');
    if (ov) { ov.textContent = `${data.risk_score}/100 (${data.risk_label})`; ov.style.color = data.risk_color; }
    if (ds) { ds.textContent = `${data.risk_score}/100 · ${data.risk_label}`; ds.style.color = data.risk_color; }
    if (dv) { dv.textContent = `${data.risk_label} (${data.confidence_pct}% conf.)`; dv.style.color = data.risk_color; }
  }
  return data;
}

async function runInteractivePrediction() {
  const btn = document.getElementById('ml-predict-btn');
  btn.disabled = true;
  btn.textContent = 'Running ML inference…';

  const payload = {
    speed: Number(document.getElementById('ml-speed').value),
    visibility: Number(document.getElementById('ml-vis').value),
    time_hour: Number(document.getElementById('ml-hour').value),
    road_type: document.getElementById('ml-road').value,
    traffic_level: document.getElementById('ml-traffic').value,
    state: document.getElementById('ml-state').value,
    motion_intensity: Number(document.getElementById('ml-motion')?.value || 9.73),
    rain: document.getElementById('ml-rain').checked,
    fog: document.getElementById('ml-fog').checked,
    fatigue: document.getElementById('ml-fatigue').checked,
  };

  try {
    const d = await predictML(payload);
    document.getElementById('ml-verdict-tag').textContent = d.at_risk ? 'AT-RISK CLASS' : 'SAFE CLASS';
    document.getElementById('ml-result-container').innerHTML = `
      <div class="ml-result-box">
        <div class="ml-risk-ring" style="border-color:${d.risk_color}">
          <strong style="color:${d.risk_color}">${d.risk_score}</strong>
          <small>/ 100 RISK</small>
        </div>
        <div class="ml-risk-label" style="color:${d.risk_color}">${d.risk_label} RISK</div>
        <div class="ml-sub-meta">Model: ${d.model_used} · Confidence: ${d.confidence_pct}% · Threshold: ${d.threshold}</div>
        <div class="ml-pill-row">
          <span class="ml-mini-pill">P(High-Risk) = ${(d.probability * 100).toFixed(1)}%</span>
          ${d.state_context ? `<span class="ml-mini-pill">${d.state_context.name}: ${fmt(d.state_context.killed)} killed (Rank #${d.state_context.rank})</span>` : ''}
        </div>
        <div class="ml-list-heading">Key Risk Drivers</div>
        <ul class="ml-advice">${d.drivers.map((x) => `<li>${x}</li>`).join('')}</ul>
        <div class="ml-list-heading">Recommended Actions</div>
        <ul class="ml-advice">${d.advice.map((x) => `<li>${x}</li>`).join('')}</ul>
      </div>`;
  } catch {
    document.getElementById('ml-result-container').innerHTML = `<div class="empty-feed"><b>Prediction error</b><span>Ensure the Flask server is running.</span></div>`;
  } finally {
    btn.disabled = false;
    btn.textContent = 'Predict Risk Score';
  }
}

async function runBatchScenarios() {
  const btn = document.getElementById('run-batch-btn');
  btn.disabled = true;
  btn.textContent = 'Evaluating…';

  const scenarios = [
    { label: 'Clear daytime city commute', speed: 42, visibility: 650, rain: false, fog: false, time_hour: 10, road_type: 'city', traffic_level: 'moderate', fatigue: false, state: 'Gujarat' },
    { label: 'Expressway twilight moderate fog', speed: 68, visibility: 180, rain: false, fog: false, time_hour: 21, road_type: 'highway', traffic_level: 'moderate', fatigue: false, state: 'Delhi' },
    { label: 'Monsoon highway overtaking', speed: 108, visibility: 130, rain: true, fog: false, time_hour: 18, road_type: 'highway', traffic_level: 'heavy', fatigue: false, state: 'Maharashtra' },
    { label: 'Late-night mountain descent (fatigued)', speed: 74, visibility: 70, rain: false, fog: true, time_hour: 2, road_type: 'mountain', traffic_level: 'low', fatigue: true, state: 'Uttar Pradesh' },
    { label: 'Dense winter fog overspeeding', speed: 122, visibility: 35, rain: false, fog: true, time_hour: 5, road_type: 'highway', traffic_level: 'moderate', fatigue: true, state: 'Madhya Pradesh' },
  ];

  try {
    const res = await fetch('/api/batch-predict', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(scenarios),
    });
    const list = await res.json();
    document.getElementById('batch-results').innerHTML = `
      <div class="batch-list">
        ${list.map((r) => `
          <div class="batch-row">
            <div class="batch-score" style="color:${r.risk_color}">${r.risk_score}</div>
            <div style="flex:1">
              <b>${r.label}</b>
              <small style="display:block;color:var(--muted);font-size:8px;margin-top:2px">${r.inputs.speed} km/h · vis ${r.inputs.visibility}m · ${r.inputs.road_type} · conf ${r.confidence_pct}%</small>
            </div>
            <span class="batch-label-pill" style="border-color:${r.risk_color};color:${r.risk_color}">${r.risk_label}</span>
          </div>
        `).join('')}
      </div>`;
  } catch {
    document.getElementById('batch-results').innerHTML = `<div class="empty-feed"><b>Batch evaluation failed</b></div>`;
  } finally {
    btn.disabled = false;
    btn.textContent = 'Run batch test';
  }
}

/* ── Navigation & Events ─────────────────────────────────────────────────── */
function switchSection(name) {
  state.section = name;
  document.querySelectorAll('.nav-link').forEach((b) => b.classList.toggle('selected', b.dataset.section === name));
  document.querySelectorAll('.section-content').forEach((s) => { s.style.display = 'none'; });
  const target = document.getElementById(`section-${name}`);
  if (target) target.style.display = '';
  document.getElementById('section-label').textContent = name;

  const titles = {
    Overview: [I18N[state.locale].title_overview, I18N[state.locale].sub_overview, 'TUESDAY, 01 DECEMBER 2026'],
    Driver: ['Driver command', 'One shared demo network · reported data and simulated events are clearly distinguished.', 'AEGIS / DRIVER'],
    Authority: ['Authority desk', 'One shared demo network · reported data and simulated events are clearly distinguished.', 'AEGIS / AUTHORITY'],
    Hospitals: ['Hospital response', 'One shared demo network · reported data and simulated events are clearly distinguished.', 'AEGIS / HOSPITALS'],
    Analytics: ['National analytics', 'One shared demo network · reported data and simulated events are clearly distinguished.', 'AEGIS / ANALYTICS'],
    ML: ['ML Risk Lab', 'Real-time crash risk inference & multi-model CV diagnostics powered by Python.', 'AEGIS / ML ENGINE'],
  };
  const t = titles[name] || titles.Overview;
  document.getElementById('heading-title').textContent = t[0];
  document.getElementById('heading-sub').textContent = t[1];
  document.getElementById('heading-eyebrow').textContent = t[2];

  if (name === 'Driver') ensureDriverMap();
  if (name === 'Authority') renderAuthority();
  if (name === 'Hospitals') {
    renderResponseStatus();
    ensureHospitalsMap();
  }
}

async function init() {
  setAvatar();

  // Intro listeners
  document.getElementById('skip-intro').addEventListener('click', closeIntro);
  document.getElementById('intro-next').addEventListener('click', () => {
    if (introIdx < INTRO_SCENES.length - 1) renderIntroScene(introIdx + 1);
    else closeIntro();
  });
  document.getElementById('replay-intro-btn').addEventListener('click', openIntro);

  // Session intro check
  if (!window.sessionStorage.getItem('aegis-intro-seen')) {
    window.sessionStorage.setItem('aegis-intro-seen', 'true');
    openIntro();
  }

  // Nav & section shortcuts
  document.querySelectorAll('[data-section]').forEach((el) => {
    el.addEventListener('click', () => switchSection(el.dataset.section));
  });

  // Topbar actions
  document.getElementById('theme-btn').addEventListener('click', () => {
    state.dark = !state.dark;
    document.getElementById('app-shell').classList.toggle('dark', state.dark);
    document.getElementById('theme-icon-moon').style.display = state.dark ? 'none' : '';
    document.getElementById('theme-icon-sun').style.display = state.dark ? '' : 'none';
  });
  document.getElementById('notif-btn').addEventListener('click', () => showNotice('No new platform notifications.'));
  document.getElementById('lang-btn').addEventListener('click', () => {
    state.locale = state.locale === 'EN' ? 'HI' : 'EN';
    applyLocale();
  });
  document.getElementById('dismiss-notice').addEventListener('click', () => {
    document.getElementById('notice-bar').style.display = 'none';
  });
  document.getElementById('export-btn').addEventListener('click', () => {
    showNotice('Report prepared from the supplied MoRTH annual datasets and ML model summary.');
  });

  // Profile / sign-out
  document.getElementById('profile-btn').addEventListener('click', async () => {
    if (state.isDemo) {
      showNotice('You are exploring AEGIS in guest demo mode. Sign in is optional.');
      return;
    }
    await fetch('/api/auth/sign-out', { method: 'POST' });
    window.location.assign('/sign-in');
  });

  // Driver & Authority & Hospitals
  document.getElementById('search-route-btn').addEventListener('click', searchOsmRoute);
  document.getElementById('use-gps-btn').addEventListener('click', () => {
    navigator.geolocation?.getCurrentPosition(
      (pos) => {
        state.gps = [pos.coords.latitude, pos.coords.longitude];
        state.locationMode = 'gps';
        document.getElementById('location-label').textContent = 'Device GPS · coordinates remain in this session';
        document.getElementById('driver-map-caption').textContent = `Device GPS · ${pos.coords.latitude.toFixed(3)}, ${pos.coords.longitude.toFixed(3)}`;
        document.getElementById('facility-location-label').textContent = 'Device GPS coordinates';
        if (driverMap && driverMarker) {
          driverMarker.setLatLng(state.gps);
          driverMap.setView(state.gps, 13);
        }
        if (hospitalsMap) hospitalsMap.setView(state.gps, 13);
        showNotice('Current location updated from your device.');
      },
      () => showNotice('Location permission unavailable. Showing clearly labelled demo location.')
    );
  });
  document.getElementById('review-approvals-btn').addEventListener('click', () => {
    showNotice('No pending actions. Approval workflow is simulation-only.');
  });
  document.getElementById('discover-btn').addEventListener('click', discoverHospitals);

  // SOS
  document.getElementById('sos-btn-overview').addEventListener('click', beginDemoSOS);
  document.getElementById('sos-btn-driver').addEventListener('click', beginDemoSOS);
  document.getElementById('sos-safe-btn').addEventListener('click', cancelDemoSOS);
  document.addEventListener('keydown', (e) => {
    if (state.countdown !== null) {
      if (e.key === 'Escape') cancelDemoSOS();
      if (e.key === 'Tab') { e.preventDefault(); document.getElementById('sos-safe-btn').focus(); }
    }
  });

  // ML Controls
  document.getElementById('ml-speed').addEventListener('input', (e) => {
    document.getElementById('ml-speed-val').textContent = `${e.target.value} km/h`;
  });
  document.getElementById('ml-vis').addEventListener('input', (e) => {
    document.getElementById('ml-vis-val').textContent = `${e.target.value} m`;
  });
  document.getElementById('ml-hour').addEventListener('input', (e) => {
    document.getElementById('ml-hour-val').textContent = `${String(e.target.value).padStart(2, '0')}:00`;
  });
  document.getElementById('ml-motion')?.addEventListener('input', (e) => {
    document.getElementById('ml-motion-val').textContent = `${Number(e.target.value).toFixed(2)} m/s²`;
  });
  document.getElementById('ml-preset-normal')?.addEventListener('click', () => {
    document.getElementById('ml-speed').value = 50;
    document.getElementById('ml-speed-val').textContent = '50 km/h';
    document.getElementById('ml-motion').value = 9.73;
    document.getElementById('ml-motion-val').textContent = '9.73 m/s²';
    runInteractivePrediction();
  });
  document.getElementById('ml-preset-crash')?.addEventListener('click', () => {
    document.getElementById('ml-speed').value = 12;
    document.getElementById('ml-speed-val').textContent = '12 km/h';
    document.getElementById('ml-motion').value = 13.50;
    document.getElementById('ml-motion-val').textContent = '13.50 m/s²';
    runInteractivePrediction();
  });
  document.getElementById('ml-predict-btn').addEventListener('click', runInteractivePrediction);
  document.getElementById('run-batch-btn').addEventListener('click', runBatchScenarios);

  // Fetch initial dashboard data + ML metadata + Node 07 baseline prediction
  try {
    const res = await fetch('/api/dashboard-data');
    state.dashData = await res.json();
    renderOverview();
    renderAnalytics();
    renderAuthority();
    populateStateDropdown();
  } catch {
    showNotice('Could not load dashboard data from backend.');
  }

  await loadMLMetadata();
  try {
    await predictML({
      speed: 68, visibility: 180, time_hour: 21, road_type: 'highway',
      traffic_level: 'moderate', rain: false, fog: false, fatigue: false, state: 'Delhi',
    }, true);
    await runInteractivePrediction();
  } catch {}
}

document.addEventListener('DOMContentLoaded', init);
