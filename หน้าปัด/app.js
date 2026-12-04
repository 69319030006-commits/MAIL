/* Honda Accord Gen 11 – Digital Cluster Simulator
   ค่าทั้งหมดเป็นการจำลอง ไม่ได้เชื่อมต่อกับรถจริง */
(() => {
'use strict';

const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const NS = 'http://www.w3.org/2000/svg';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const root = document.documentElement;

/* ---------- SVG helpers ---------- */
const pol = (cx, cy, r, a) => { const t = a * Math.PI / 180; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; };
const arc = (cx, cy, r, a0, a1) => {
  const [x0, y0] = pol(cx, cy, r, a0), [x1, y1] = pol(cx, cy, r, a1);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${(a1 - a0) > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
};
const mk = (tag, attrs, parent, text) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text != null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
};

/* ---------- Build static gauge graphics ---------- */
// Speed ring: 0-240 km/h over 270deg (135 -> 405)
const SPD = { x: 800, y: 450, r: 255, a0: 135, a1: 405, max: 240 };
$('#speedTrack').setAttribute('d', arc(SPD.x, SPD.y, SPD.r, SPD.a0, SPD.a1));
$('#speedArc').setAttribute('d', arc(SPD.x, SPD.y, SPD.r, SPD.a0, SPD.a1));
{
  const g = $('#speedTicks');
  for (let v = 0; v <= 240; v += 10) {
    const a = SPD.a0 + 270 * v / 240, major = v % 20 === 0;
    const [x0, y0] = pol(SPD.x, SPD.y, major ? 227 : 234, a), [x1, y1] = pol(SPD.x, SPD.y, 243, a);
    mk('line', { x1: x0, y1: y0, x2: x1, y2: y1, class: 'tick' + (major ? ' major' : '') }, g);
    if (v % 40 === 0) {
      const [tx, ty] = pol(SPD.x, SPD.y, 204, a);
      mk('text', { x: tx, y: ty + 7, 'text-anchor': 'middle', class: 'tlabel' }, g, v);
    }
  }
}

// RPM: 0-7 (x1000) over 240deg (150 -> 390)
const RPM = { x: 290, y: 470, r: 200, a0: 150, a1: 390, max: 7000 };
$('#rpmTrack').setAttribute('d', arc(RPM.x, RPM.y, RPM.r, RPM.a0, RPM.a1));
$('#rpmRed').setAttribute('d', arc(RPM.x, RPM.y, RPM.r, RPM.a0 + 240 * 6 / 7, RPM.a1));
{
  const g = $('#rpmTicks');
  for (let i = 0; i <= 14; i++) {
    const a = RPM.a0 + 240 * (i * 500) / RPM.max, major = i % 2 === 0;
    const [x0, y0] = pol(RPM.x, RPM.y, major ? 170 : 178, a), [x1, y1] = pol(RPM.x, RPM.y, 188, a);
    mk('line', { x1: x0, y1: y0, x2: x1, y2: y1, class: 'tick' + (major ? ' major' : '') }, g);
    if (major) {
      const [tx, ty] = pol(RPM.x, RPM.y, 146, a);
      mk('text', { x: tx, y: ty + 7, 'text-anchor': 'middle', class: 'tlabel' }, g, i / 2);
    }
  }
}

// Fuel (outer) / Battery (inner)
const FUEL_R = 200, BATT_R = 164, RG = { x: 1310, y: 470, a0: 150, a1: 390 };
$('#fuelTrack').setAttribute('d', arc(RG.x, RG.y, FUEL_R, RG.a0, RG.a1));
$('#fuelArc').setAttribute('d', arc(RG.x, RG.y, FUEL_R, RG.a0, RG.a1));
$('#battTrack').setAttribute('d', arc(RG.x, RG.y, BATT_R, RG.a0, RG.a1));
$('#battArc').setAttribute('d', arc(RG.x, RG.y, BATT_R, RG.a0, RG.a1));
{
  const g = $('#rightTicks');
  for (let p = 0; p <= 100; p += 25) {
    const a = RG.a0 + 240 * p / 100;
    const [x0, y0] = pol(RG.x, RG.y, 212, a), [x1, y1] = pol(RG.x, RG.y, 222, a);
    mk('line', { x1: x0, y1: y0, x2: x1, y2: y1, class: 'tick major' }, g);
  }
  let [ex, ey] = pol(RG.x, RG.y, 244, RG.a0); mk('text', { x: ex, y: ey + 6, 'text-anchor': 'middle', class: 'tlabel s' }, g, 'E');
  [ex, ey] = pol(RG.x, RG.y, 244, RG.a1);     mk('text', { x: ex, y: ey + 6, 'text-anchor': 'middle', class: 'tlabel s' }, g, 'F');
  [ex, ey] = pol(RG.x, RG.y, 244, RG.a0 + 120); mk('text', { x: ex, y: ey + 6, 'text-anchor': 'middle', class: 'tlabel s' }, g, 'FUEL');
}

// Warning lamps
const LAMP_DEFS = [
  ['check', 'CHECK', 'amber'], ['abs', 'ABS', 'amber'], ['brake', 'BRAKE', 'red'], ['oil', 'OIL', 'red'],
  ['tpms', 'TPMS', 'amber'], ['fuel', 'LOW FUEL', 'amber'], ['batt', 'LOW BATT', 'amber'], ['temp', 'TEMP', 'red']
];
const lampEls = {};
{
  const g = $('#lamps'), w = 118, gap = 10, total = LAMP_DEFS.length * w + (LAMP_DEFS.length - 1) * gap;
  LAMP_DEFS.forEach(([id, label, color], i) => {
    const x = 800 - total / 2 + i * (w + gap);
    const lg = mk('g', { class: 'lamp ' + color }, g);
    mk('rect', { x, y: 735, width: w, height: 30, rx: 7 }, lg);
    mk('text', { x: x + w / 2, y: 756 }, lg, label);
    lampEls[id] = lg;
  });
}

/* ---------- Element refs ---------- */
const E = {
  clock: $('#clock'), date: $('#date'), outTemp: $('#outTemp'),
  turnL: $('#turnL'), turnR: $('#turnR'), high: $('#highbeam'), hazard: $('#hazard'),
  belt: $('#belt'), doors: { FL: $('#dFL'), FR: $('#dFR'), RL: $('#dRL'), RR: $('#dRR') },
  speed: $('#speed'), speedArc: $('#speedArc'), modeLabel: $('#modeLabel'), ecoDot: $('#ecoDot'),
  gears: $$('#gears text'), gearBox: $('#gearBox'), msg: $('#msg'),
  rpmNeedle: $('#rpmNeedle'), rpmVal: $('#rpmVal'), hyState: $('#hyState'), hySub: $('#hySub'),
  fuelArc: $('#fuelArc'), battArc: $('#battArc'), fuelTxt: $('#fuelTxt'), battTxt: $('#battTxt'),
  range: $('#range'), tempBar: $('#tempBar'),
  odo: $('#odo'), tripA: $('#tripA'), tripB: $('#tripB'), avg: $('#avg'), sess: $('#sess')
};

/* ---------- Simulation state ---------- */
const S = {
  v: 0, rpm: 0, th: 0, br: 0,
  gear: 'P', mode: 'normal',
  fuel: 68, batt: 62, temp: 62,
  odo: 12345.6, tripA: 0, tripB: 0, session: 0,
  avgDist: 320, avgFuel: 15,
  engineOn: false, engineSince: 0,
  left: false, right: false, hazard: false, high: false,
  belt: true, doors: { FL: false, FR: false, RL: false, RR: false },
  lamps: { check: false, abs: false, brake: false, oil: false, tpms: false, overheat: false },
  cruise: false, cruiseV: 80, drain: 10,
  hy: 'READY', toast: null, bulbUntil: 0
};
try {
  const saved = JSON.parse(localStorage.getItem('accordCluster') || 'null');
  if (saved) { S.odo = saved.odo ?? S.odo; S.tripA = saved.tripA ?? 0; S.tripB = saved.tripB ?? 0; }
} catch (e) {}
const saveState = () => { try { localStorage.setItem('accordCluster', JSON.stringify({ odo: S.odo, tripA: S.tripA, tripB: S.tripB })); } catch (e) {} };

const hold = { accel: false, brake: false };
const keys = { accel: false, brake: false };
const MODE = {
  econ:   { vmax: 170, acc: 6.5,  fuel: 0.9,  name: 'ECON' },
  normal: { vmax: 210, acc: 9.5,  fuel: 1.0,  name: 'NORMAL' },
  sport:  { vmax: 240, acc: 14,   fuel: 1.15, name: 'SPORT' }
};

/* ---------- Sound ---------- */
let actx = null;
const ensureAudio = () => {
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
  if (actx && actx.state === 'suspended') actx.resume();
};
const soundOn = () => $('#soundOn').checked;
function tone(freq, dur, type = 'sine', vol = 0.08, when = 0) {
  if (!soundOn() || !actx) return;
  const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + when;
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(actx.destination);
  o.start(t); o.stop(t + dur + 0.03);
}
const snd = {
  warn:   () => { tone(880, .22, 'sine', .10); tone(660, .32, 'sine', .10, .2); },
  denied: () => { tone(200, .25, 'square', .05); },
  tick:   () => tone(2000, .03, 'square', .025),
  tock:   () => tone(1500, .03, 'square', .025),
  mode:   () => { tone(520, .12, 'sine', .06); tone(780, .16, 'sine', .06, .1); }
};

/* ---------- Actions ---------- */
function toast(text, lvl = 'a', secs = 2.6) { S.toast = { text, lvl, until: performance.now() / 1000 + secs }; }

function setGear(g) {
  ensureAudio();
  if (g === S.gear) return;
  const stopped = S.v < 3;
  if ((g === 'P' || g === 'R') && !stopped) { snd.denied(); toast('ลดความเร็วจนรถหยุดก่อนเปลี่ยนเกียร์'); return; }
  if (S.gear === 'R' && g === 'D' && !stopped) { snd.denied(); toast('ลดความเร็วจนรถหยุดก่อนเปลี่ยนเกียร์'); return; }
  if (S.gear === 'D' && g === 'R') { snd.denied(); return; }
  S.gear = g;
  if (g === 'P') S.v = 0;
  if (g === 'P' || g === 'N') setCruise(false);
  syncUI();
}
function setMode(m) {
  ensureAudio();
  if (m === S.mode) return;
  S.mode = m; root.dataset.mode = m; snd.mode(); syncUI();
}
function setCruise(on) {
  if (on && !(S.gear === 'D' || S.gear === 'R')) { toast('ต้องอยู่เกียร์ D เพื่อใช้ Cruise'); on = false; }
  S.cruise = on; $('#cruiseOn').checked = on;
}
function toggle(k) {
  ensureAudio();
  if (k === 'left')  { S.left = !S.left; if (S.left) { S.right = false; S.hazard = false; } }
  if (k === 'right') { S.right = !S.right; if (S.right) { S.left = false; S.hazard = false; } }
  if (k === 'hazard') { S.hazard = !S.hazard; if (S.hazard) { S.left = false; S.right = false; } }
  if (k === 'high') S.high = !S.high;
  syncUI();
}

/* ---------- Controls binding ---------- */
$$('[data-hold]').forEach(b => {
  const k = b.dataset.hold;
  b.addEventListener('pointerdown', e => { e.preventDefault(); ensureAudio(); hold[k] = true; b.classList.add('active'); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, () => { hold[k] = false; b.classList.remove('active'); }));
});
$$('[data-gear]').forEach(b => b.addEventListener('click', () => setGear(b.dataset.gear)));
$$('#modeBtns [data-mode]').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
$$('[data-toggle]').forEach(b => b.addEventListener('click', () => toggle(b.dataset.toggle)));
$$('[data-lamp]').forEach(c => c.addEventListener('change', () => { ensureAudio(); S.lamps[c.dataset.lamp] = c.checked; }));
$$('[data-door]').forEach(c => c.addEventListener('change', () => { ensureAudio(); S.doors[c.dataset.door] = c.checked; }));
$('#beltOk').addEventListener('change', e => { ensureAudio(); S.belt = e.target.checked; });
$('#bulbTest').addEventListener('click', () => { ensureAudio(); S.bulbUntil = performance.now() / 1000 + 2.5; snd.warn(); });

$('#fuelSl').addEventListener('input', e => { S.fuel = +e.target.value; });
$('#battSl').addEventListener('input', e => { S.batt = +e.target.value; });
$('#drain').addEventListener('change', e => { S.drain = +e.target.value; });
$('#cruiseOn').addEventListener('change', e => { ensureAudio(); setCruise(e.target.checked); });
$('#cruiseSpeed').addEventListener('input', e => { S.cruiseV = +e.target.value; $('#cruiseOut').textContent = S.cruiseV + ' km/h'; });
$$('[data-cruise]').forEach(b => b.addEventListener('click', () => {
  ensureAudio();
  S.cruiseV = clamp(S.cruiseV + +b.dataset.cruise, 0, 240);
  $('#cruiseSpeed').value = S.cruiseV; $('#cruiseOut').textContent = S.cruiseV + ' km/h';
  setCruise(true);
}));
$('#resetA').addEventListener('click', () => { S.tripA = 0; saveState(); });
$('#resetB').addEventListener('click', () => { S.tripB = 0; saveState(); });
$('#theme').addEventListener('change', e => { root.dataset.theme = e.target.value; });
$('#soundOn').addEventListener('change', e => { if (e.target.checked) { ensureAudio(); snd.mode(); } });
$('#testSound').addEventListener('click', () => { ensureAudio(); snd.warn(); });
$('#fs').addEventListener('click', () => {
  const st = $('#stage');
  if (document.fullscreenElement) document.exitFullscreen();
  else if (st.requestFullscreen) st.requestFullscreen();
});
$('#jump').addEventListener('click', () => $('#panel').scrollIntoView({ behavior: 'smooth' }));

window.addEventListener('keydown', e => {
  const tg = e.target.tagName;
  if (tg === 'INPUT' && e.target.type === 'range') { if (e.key.startsWith('Arrow')) return; }
  if (tg === 'SELECT') return;
  const k = e.key.toLowerCase();
  ensureAudio();
  if (k === 'arrowup' || k === 'w') { keys.accel = true; e.preventDefault(); }
  else if (k === 'arrowdown' || k === 's') { keys.brake = true; e.preventDefault(); }
  else if (e.repeat) return;
  else if (k === 'q') toggle('left');
  else if (k === 'e') toggle('right');
  else if (k === 'h') toggle('hazard');
  else if (k === 'l') toggle('high');
  else if (k === '1') setMode('econ');
  else if (k === '2') setMode('normal');
  else if (k === '3') setMode('sport');
  else if ('prnd'.includes(k) && k.length === 1) setGear(k.toUpperCase());
});
window.addEventListener('keyup', e => {
  const k = e.key.toLowerCase();
  if (k === 'arrowup' || k === 'w') keys.accel = false;
  if (k === 'arrowdown' || k === 's') keys.brake = false;
});
window.addEventListener('blur', () => { keys.accel = keys.brake = hold.accel = hold.brake = false; });

function syncUI() {
  $$('[data-gear]').forEach(b => b.classList.toggle('sel', b.dataset.gear === S.gear));
  $$('#modeBtns [data-mode]').forEach(b => b.classList.toggle('sel', b.dataset.mode === S.mode));
  $$('[data-toggle]').forEach(b => b.classList.toggle('on', !!S[b.dataset.toggle]));
}

/* ---------- Simulation step ---------- */
function step(dt, t) {
  const M = MODE[S.mode];
  const drive = S.gear === 'D' || S.gear === 'R';
  const powerOk = S.fuel > 0 || S.batt > 3;

  // inputs
  let thT = 0, brT = 0;
  const acc = hold.accel || keys.accel, brk = hold.brake || keys.brake;
  if (brk) { brT = 1; if (S.cruise) setCruise(false); }
  else if (acc) { thT = 1; }
  else if (S.cruise && drive) {
    const err = S.cruiseV - S.v;
    if (err > 0) thT = clamp(0.08 + err * 0.06, 0, 1);
    else if (err < -6) brT = clamp((-err - 6) * 0.03, 0, 0.5);
  }
  S.th += (thT - S.th) * Math.min(1, dt * (thT > S.th ? 4 : 8));
  S.br += (brT - S.br) * Math.min(1, dt * 10);
  if (S.th < 0.002) S.th = 0;
  if (S.br < 0.002) S.br = 0;

  // vehicle dynamics (km/h)
  const vmax = S.gear === 'R' ? 25 : M.vmax;
  let a = 0;
  if (drive && powerOk) a += M.acc * S.th * Math.max(0, 1 - Math.pow(S.v / vmax, 3));
  a -= 0.5 + 0.00007 * S.v * S.v;
  if (drive && S.th < 0.02) a -= 1.2;
  if (S.v > vmax) a -= 6;
  a -= 30 * S.br;
  if (S.gear === 'P') a -= 40;
  const prevV = S.v;
  S.v = Math.max(0, S.v + a * dt);
  const dd = (prevV + S.v) / 2 * dt / 3600; // km
  S.odo += dd; S.tripA += dd; S.tripB += dd; S.session += dd; S.avgDist += dd;

  // engine on/off (hybrid logic)
  let want;
  if (!drive) want = S.th > 0.05;
  else if (S.mode === 'sport') want = true;
  else want = S.engineOn ? (S.v > 52 || S.th > 0.5 || S.batt < 40) : (S.v > 68 || S.th > 0.7 || S.batt < 22);
  if (S.fuel <= 0) want = false;
  else if (S.batt < 8) want = true;
  if (want && !S.engineOn) { S.engineOn = true; S.engineSince = t; }
  else if (!want && S.engineOn && (t - S.engineSince > 4 || S.fuel <= 0)) S.engineOn = false;

  // rpm
  let rpmT = 0;
  if (S.engineOn) {
    if (!drive) rpmT = 900 + S.th * 5600;
    else {
      const f = S.mode === 'sport' ? 1.25 : S.mode === 'econ' ? 0.85 : 1;
      rpmT = (1000 + S.v * 12.5 + S.th * 1500) * f + (S.mode === 'sport' ? S.th * 500 : 0);
    }
  }
  rpmT = clamp(rpmT, 0, 6600);
  S.rpm += (rpmT - S.rpm) * Math.min(1, dt * 5);
  if (rpmT === 0 && S.rpm < 20) S.rpm = 0;

  // fuel
  let lph = 0;
  if (S.engineOn && S.fuel > 0) {
    lph = (S.th < 0.02 && S.v > 5) ? 0.05 : (0.4 + 3 * S.th + 0.03 * S.v) * M.fuel;
    S.fuel = Math.max(0, S.fuel - (lph * dt / 3600) * S.drain / 48 * 100);
    S.avgFuel += lph * dt / 3600;
  }

  // battery (%/s)
  let db = 0;
  const moving = S.v > 0.5;
  const regen = S.br > 0.05 || (drive && S.th < 0.02 && S.v > 5);
  if (!S.engineOn) {
    if (moving || S.th > 0) db -= (0.03 + S.v * 0.0009 + S.th * 0.12) * 1.5;
    else db -= 0.002;
  } else {
    if (S.batt < 55) db += 0.05 + (S.batt < 30 ? 0.08 : 0);
    if (S.th > 0.75 && S.batt > 20) db -= 0.05;
  }
  if (regen) db += S.v * 0.0016 * (0.3 + S.br * 1.2) * 1.5;
  S.batt = clamp(S.batt + db * dt, 0, 100);

  // engine temperature
  let tT = S.engineOn ? 90 + S.th * 8 + S.v / 240 * 6 : 58;
  if (S.lamps.overheat) tT = 114;
  S.temp += (tT - S.temp) * Math.min(1, dt * 0.08);

  // hybrid status
  if (!S.engineOn) {
    if (S.v < 0.5 && S.th === 0) S.hy = 'READY';
    else if (regen) S.hy = 'REGEN';
    else S.hy = 'EV';
  } else if (!drive) S.hy = 'ENGINE';
  else if (S.batt < 35 && S.th < 0.6) S.hy = 'CHARGE';
  else if (S.th > 0.75) S.hy = 'ASSIST';
  else S.hy = 'HYBRID';

  return { lph, regen, powerOk };
}

/* ---------- Alerts ---------- */
const seen = {}, lastBeep = {};
function alertList() {
  const L = [];
  if (S.fuel <= 0 && S.batt <= 3) L.push({ k: 'nopow', t: 'ไม่มีพลังงานขับเคลื่อน', lv: 'r', rep: 4 });
  if (S.fuel < 15 && S.fuel > 0) L.push({ k: 'fuel', t: 'น้ำมันเหลือน้อย', lv: 'a' });
  if (S.fuel <= 0) L.push({ k: 'fuel0', t: 'น้ำมันหมด', lv: 'r' });
  if (S.batt < 15) L.push({ k: 'batt', t: 'แบตเตอรี่ไฮบริดต่ำ', lv: 'a' });
  if (S.temp > 105) L.push({ k: 'temp', t: 'เครื่องยนต์ร้อนเกินไป', lv: 'r', rep: 4 });
  if (Object.values(S.doors).some(Boolean)) L.push({ k: 'door', t: 'ประตูเปิดอยู่', lv: 'r', rep: S.v > 5 ? 3 : 0 });
  if (!S.belt && S.v > 10) L.push({ k: 'belt', t: 'โปรดคาดเข็มขัดนิรภัย', lv: 'r', rep: 3.5 });
  if (S.lamps.check) L.push({ k: 'check', t: 'ตรวจสอบระบบเครื่องยนต์', lv: 'a' });
  if (S.lamps.abs) L.push({ k: 'abs', t: 'ระบบ ABS ผิดปกติ', lv: 'a' });
  if (S.lamps.brake) L.push({ k: 'brake', t: 'ตรวจสอบระบบเบรก', lv: 'r' });
  if (S.lamps.oil) L.push({ k: 'oil', t: 'แรงดันน้ำมันเครื่องต่ำ', lv: 'r' });
  if (S.lamps.tpms) L.push({ k: 'tpms', t: 'แรงดันลมยางผิดปกติ', lv: 'a' });
  return L;
}
function runAlerts(list, t) {
  const keysNow = new Set(list.map(a => a.k));
  for (const a of list) {
    if (!seen[a.k]) { seen[a.k] = true; lastBeep[a.k] = t; snd.warn(); }
    else if (a.rep && t - lastBeep[a.k] > a.rep) { lastBeep[a.k] = t; snd.warn(); }
  }
  for (const k in seen) if (!keysNow.has(k)) delete seen[k];
}

/* ---------- Render ---------- */
let lastPhase = null;
const fmt = (n, d = 1) => n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });

function render(t, info) {
  const now = new Date();
  E.clock.textContent = now.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', hour12: false });
  E.date.textContent = now.toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  E.outTemp.textContent = Math.round(27 + Math.sin(t / 90)) + '°C';

  // speed
  E.speed.textContent = Math.round(S.v);
  E.speedArc.setAttribute('stroke-dasharray', `${Math.max(0.001, S.v / SPD.max * 1000).toFixed(2)} 1000`);
  E.modeLabel.textContent = MODE[S.mode].name;
  E.ecoDot.setAttribute('cx', (720 + clamp(S.th, 0, 1) * 160).toFixed(1));

  // gear
  E.gears.forEach(g => {
    const on = g.dataset.g === S.gear;
    g.classList.toggle('on', on);
    if (on) E.gearBox.setAttribute('x', (+g.getAttribute('x') - 18));
  });

  // rpm
  const ra = RPM.a0 + 240 * clamp(S.rpm, 0, RPM.max) / RPM.max;
  E.rpmNeedle.setAttribute('transform', `rotate(${ra.toFixed(2)} ${RPM.x} ${RPM.y})`);
  E.rpmVal.textContent = Math.round(S.rpm / 10) * 10;
  E.hyState.textContent = S.hy;
  E.hySub.textContent = ({
    READY: 'ระบบไฮบริดพร้อมใช้งาน', EV: 'ขับเคลื่อนด้วยมอเตอร์ไฟฟ้า', REGEN: 'คืนพลังงานจากการเบรก',
    HYBRID: 'เครื่องยนต์ + มอเตอร์', CHARGE: 'เครื่องยนต์ชาร์จแบตเตอรี่', ASSIST: 'มอเตอร์ช่วยเร่ง', ENGINE: 'เครื่องยนต์ทำงาน'
  })[S.hy];

  // fuel / battery / temp / range
  E.fuelArc.setAttribute('stroke-dasharray', `${Math.max(0.001, S.fuel * 10).toFixed(1)} 1000`);
  E.battArc.setAttribute('stroke-dasharray', `${Math.max(0.001, S.batt * 10).toFixed(1)} 1000`);
  E.fuelArc.classList.toggle('low', S.fuel < 15);
  E.battArc.classList.toggle('low', S.batt < 15);
  E.fuelTxt.textContent = 'FUEL ' + Math.round(S.fuel) + '%';
  E.battTxt.textContent = 'BATT ' + Math.round(S.batt) + '%';
  const kmL = S.avgDist / Math.max(S.avgFuel, 0.01);
  E.range.textContent = Math.round(S.fuel / 100 * 48 * kmL + S.batt / 100 * 3);
  const tp = clamp((S.temp - 50) / 70, 0, 1);
  E.tempBar.setAttribute('width', (tp * 200).toFixed(1));
  E.tempBar.style.fill = S.temp > 105 ? 'var(--red)' : 'var(--accent)';

  // odometer
  E.odo.textContent = fmt(S.odo, 1);
  E.tripA.textContent = fmt(S.tripA, 1);
  E.tripB.textContent = fmt(S.tripB, 1);
  E.avg.textContent = fmt(kmL, 1);
  E.sess.textContent = fmt(S.session, 1);

  // blinkers
  const phase = Math.floor(t * 1.6) % 2 === 0;
  const anySig = S.left || S.right || S.hazard;
  E.turnL.classList.toggle('on', (S.left || S.hazard) && phase);
  E.turnR.classList.toggle('on', (S.right || S.hazard) && phase);
  E.hazard.classList.toggle('on', S.hazard && phase);
  E.high.classList.toggle('on', S.high);
  if (anySig && phase !== lastPhase) (phase ? snd.tick : snd.tock)();
  lastPhase = phase;

  // body
  const anyDoor = Object.values(S.doors).some(Boolean);
  for (const k in E.doors) {
    const open = S.doors[k];
    E.doors[k].classList.toggle('open', open);
    E.doors[k].setAttribute('transform', open ? `translate(${k[1] === 'L' ? -6 : 6} 0)` : '');
  }
  const beltBad = !S.belt;
  E.belt.classList.toggle('bad', beltBad);
  E.belt.classList.toggle('blink', beltBad && S.v > 10);
  E.belt.classList.toggle('ok', S.belt);
  $('#doors').classList.toggle('bad', anyDoor);

  // lamps
  const bulb = t < S.bulbUntil;
  const on = {
    check: S.lamps.check, abs: S.lamps.abs, brake: S.lamps.brake, oil: S.lamps.oil, tpms: S.lamps.tpms,
    fuel: S.fuel < 15, batt: S.batt < 15, temp: S.temp > 105
  };
  for (const k in lampEls) lampEls[k].classList.toggle('on', bulb || on[k]);

  // message
  const list = alertList();
  runAlerts(list, t);
  let txt = '', lvl = '';
  if (S.toast && t < S.toast.until) { txt = S.toast.text; lvl = S.toast.lvl; }
  else if (list.length) {
    const a = list[Math.floor(t / 2.6) % list.length];
    txt = a.t; lvl = a.lv;
  }
  E.msg.textContent = txt;
  E.msg.setAttribute('class', 't-msg ' + lvl);
}

/* ---------- Main loop ---------- */
let last = performance.now(), saveAt = 0;
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  const t = nowMs / 1000;
  const info = step(dt, t);
  render(t, info);
  if (t - saveAt > 5) { saveAt = t; saveState(); }
  // keep sliders in sync with simulated drain / regen
  const fs = $('#fuelSl'), bs = $('#battSl');
  if (document.activeElement !== fs) { fs.value = Math.round(S.fuel); }
  if (document.activeElement !== bs) { bs.value = Math.round(S.batt); }
  $('#fuelOut').textContent = Math.round(S.fuel) + '%';
  $('#battOut').textContent = Math.round(S.batt) + '%';
  requestAnimationFrame(frame);
}

window.addEventListener('beforeunload', saveState);
syncUI();
requestAnimationFrame(frame);
})();
