const S = {
  mode: localStorage.getItem('mode') || 'auto',
  acc: localStorage.getItem('acc') || '#38BDF8',
  fnt: localStorage.getItem('fnt') || 'sans-serif',
  sc: parseFloat(localStorage.getItem('sc') || '1'),
  dSz: parseInt(localStorage.getItem('dSz') || '60'),
  oSz: parseInt(localStorage.getItem('oSz') || '19'),
  oCol: localStorage.getItem('oCol') || '#38BDF8',
  plate: localStorage.getItem('plate') || '80 J 351 AB',
  carCol: localStorage.getItem('carCol') || '#F8FAFC',
  lim: parseInt(localStorage.getItem('lim') || '60'),
  wOvr: 'auto', wType: 'snow', mute: false, light: false, door: false,
  ang: 0.55, lat: 39.5008, lon: 64.5456, spd: 0, drag: null
};

const cams = [
  { name: "Qorovulbozor kamera", lat: 39.5020, lon: 64.5480, lim: 60 },
  { name: "Buxoro-Qarshi radar", lat: 39.5150, lon: 64.5300, lim: 70 }
];
let lastCam = "";

function applySet() {
  const r = document.documentElement.style;
  r.setProperty('--acc', S.acc);
  r.setProperty('--fnt', S.fnt);
  r.setProperty('--sc', S.sc);
  r.setProperty('--dSz', S.dSz + 'px');
  r.setProperty('--oSz', S.oSz + 'px');
  r.setProperty('--obd', S.oCol);
  const fB64 = localStorage.getItem('fB64');
  if (fB64) document.getElementById('uFont').textContent = `@font-face{font-family:'UserFont';src:url(${fB64});}`;
  const h = new Date().getHours();
  document.body.classList.toggle('day', S.mode === 'day' || (S.mode === 'auto' && h >= 7 && h < 19));
  const mSrc = document.getElementById('mSrc');
  if (mSrc) mSrc.textContent = localStorage.getItem('mName') || 'Yandex Muzika';
}

function setCfg(k, v) {
  S[k] = (k === 'sc') ? parseFloat(v) : (k === 'dSz' || k === 'oSz' || k === 'lim') ? parseInt(v) : v;
  localStorage.setItem(k, S[k]);
  applySet();
}

function upFont(e) {
  const f = e.target.files[0]; if (!f) return;
  const rd = new FileReader();
  rd.onload = () => { localStorage.setItem('fB64', rd.result); setCfg('fnt', "'UserFont',sans-serif"); };
  rd.readAsDataURL(f);
}

const hols = [
  { m: 1, d: 1, n: "Yangi yil", i: "🎄" }, { m: 1, d: 14, n: "Vatan himoyachilari kuni", i: "🎖️" },
  { m: 3, d: 8, n: "Xotin-qizlar kuni", i: "🌷" }, { m: 3, d: 21, n: "Navro'z bayrami", i: "🌸" },
  { m: 5, d: 9, n: "Xotira kuni", i: "🕊️" }, { m: 9, d: 1, n: "Mustaqillik kuni", i: "🇺🇿" },
  { m: 10, d: 1, n: "O'qituvchilar kuni", i: "📚" }, { m: 12, d: 8, n: "Konstitutsiya kuni", i: "📜" }
];
const mos = ["Yanvar","Fevral","Mart","Aprel","May","Iyun","Iyul","Avgust","Sentabr","Oktabr","Noyabr","Dekabr"];

function tick() {
  const now = new Date();
  document.getElementById('clk').textContent = String(now.getHours()).padStart(2,'0') + ':' + String(now.getMinutes()).padStart(2,'0');
  document.getElementById('dt').textContent = `${now.getDate()} ${mos[now.getMonth()]}`;
  const td = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let best = hols[0], minD = 999;
  for (const h of hols) {
    let t = new Date(now.getFullYear(), h.m - 1, h.d);
    if (t < td) t = new Date(now.getFullYear() + 1, h.m - 1, h.d);
    const df = Math.round((t - td) / 86400000);
    if (df < minD) { minD = df; best = h; }
  }
  document.getElementById('hp').textContent = minD === 0 ? `🎉 Bugun ${best.n}!` : `${best.i} ${best.n}ga ${minD} kun qoldi`;
}
setInterval(tick, 1000); tick();

async function getWeather(lat, lon) {
  try {
    const apiUrl = "https://api.open-meteo" + `.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`;
    const r = await fetch(apiUrl);
    const d = await r.json();
    const t = Math.round(d.current_weather.temperature), c = d.current_weather.weathercode;
    let ic = "☀️", tp = "clear";
    if ([71,73,75,77,85,86].includes(c)) { ic = "❄️"; tp = "snow"; }
    else if ([51,53,55,61,63,65,80,81,82,95].includes(c)) { ic = "🌧️"; tp = "rain"; }
    else if ([1,2,3,45,48].includes(c)) { ic = "☁️"; tp = "clouds"; }
    S.wType = tp;
    document.getElementById('wb').textContent = `${ic} ${t > 0 ? '+'+t : t}°C`;
  } catch (e) {}
}
getWeather(S.lat, S.lon);

const nC = document.getElementById('navC'), nX = nC.getContext('2d');
const wC = document.getElementById('wC'), wX = wC.getContext('2d');
const cC = document.getElementById('carC'), cX = cC.getContext('2d');
let pts = Array.from({length: 65}, () => ({ x: Math.random()*1600, y: Math.random()*900, r: Math.random()*3+1.5, s: Math.random()*2+1 }));
let rOff = 0, drag = false, px = 0;

function rsz() {
  nC.width = wC.width = window.innerWidth;
  nC.height = wC.height = window.innerHeight;
  cC.width = cC.clientWidth || window.innerWidth;
  cC.height = cC.clientHeight || 250;
}
window.addEventListener('resize', rsz); rsz();

cC.addEventListener('pointerdown', e => { drag = true; px = e.clientX; });
window.addEventListener('pointerup', () => drag = false);
window.addEventListener('pointermove', e => { if (drag) { S.ang += (e.clientX - px) * 0.015; px = e.clientX; } });

function loop() {
  nX.clearRect(0, 0, nC.width, nC.height);
  nX.strokeStyle = S.acc; nX.lineWidth = 1;
  rOff = (rOff + (S.spd > 0 ? S.spd * 0.08 : 0.6)) % 60;
  for (let x = 0; x < nC.width; x += 90) { nX.beginPath(); nX.moveTo(x, 0); nX.lineTo(x, nC.height); nX.stroke(); }
  for (let y = rOff; y < nC.height; y += 60) { nX.beginPath(); nX.moveTo(0, y); nX.lineTo(nC.width, y); nX.stroke(); }

  wX.clearRect(0, 0, wC.width, wC.height);
  const wt = S.wOvr === 'auto' ? S.wType : S.wOvr;
  if (wt === 'snow') {
    wX.fillStyle = 'rgba(255,255,255,0.8)';
    for (const p of pts) { wX.beginPath(); wX.arc(p.x, p.y, p.r, 0, 6.28); wX.fill(); p.y += p.s*0.8; if (p.y > wC.height) p.y = -5; }
  } else if (wt === 'rain') {
    wX.strokeStyle = 'rgba(147,197,253,0.6)'; wX.lineWidth = 1.5;
    for (const p of pts) { wX.beginPath(); wX.moveTo(p.x, p.y); wX.lineTo(p.x-4, p.y+14); wX.stroke(); p.y += p.s*5.5; if (p.y > wC.height) p.y = -15; }
  } else if (wt === 'clouds') {
    wX.fillStyle = 'rgba(255,255,255,0.07)';
    for (let i = 0; i < 5; i++) { const cx = ((Date.now()*0.015 + i*320) % (wC.width+400)) - 200; wX.beginPath(); wX.arc(cx, 90+(i%3)*50, 85, 0, 6.28); wX.fill(); }
  }

  cX.clearRect(0, 0, cC.width, cC.height);
  const cx = cC.width / 2, cy = cC.height * 0.56, sc = Math.min(cC.width / 5.4, cC.height / 2.5);
  const ca = Math.cos(S.ang), sa = Math.sin(S.ang);
  cX.strokeStyle = S.acc; cX.lineWidth = 3;
  cX.beginPath(); cX.ellipse(cx, cy + sc*0.42, sc*1.9, sc*0.45, 0, 0, 6.28); cX.stroke();

  const pr = (x, y, z) => { const rx = x*ca - z*sa, rz = x*sa + z*ca, f = 5/(5+rz*0.35); return [cx + rx*sc*f, cy - (y - rz*0.16)*sc*f]; };
  const v = [
    [-0.85,0.1,2.1],[0.85,0.1,2.1],[0.85,0.1,-2.1],[-0.85,0.1,-2.1],
    [-0.82,0.55,2.05],[0.82,0.55,2.05],[0.82,0.62,-2.05],[-0.82,0.62,-2.05],
    [-0.68,1.05,0.75],[0.68,1.05,0.75],[0.68,1.05,-0.95],[-0.68,1.05,-0.95]
  ].map(p => pr(p[0], p[1], p[2]));

  const fc = [[0,1,5,4],[2,3,7,6],[1,2,6,5],[3,0,4,7],[4,5,9,8],[6,7,11,10],[5,6,10,9],[7,4,8,11],[8,9,10,11]];
  fc.forEach((f, idx) => {
    cX.beginPath(); cX.moveTo(v[f[0]][0], v[f[0]][1]);
    f.slice(1).forEach(i => cX.lineTo(v[i][0], v[i][1]));
    cX.closePath();
    cX.fillStyle = (idx >= 4 && idx <= 7) ? 'rgba(15,23,42,0.85)' : S.carCol;
    cX.strokeStyle = '#64748B'; cX.lineWidth = 2; cX.fill(); cX.stroke();
  });

  [[-0.84,0.12,1.25],[0.84,0.12,1.25],[-0.84,0.12,-1.25],[0.84,0.12,-1.25]].forEach(w => {
    const wp = pr(w[0], w[1], w[2]);
    cX.fillStyle = '#0F172A'; cX.beginPath(); cX.arc(wp[0], wp[1], sc*0.24, 0, 6.28); cX.fill();
    cX.strokeStyle = '#CBD5E1'; cX.lineWidth = 2; cX.beginPath(); cX.arc(wp[0], wp[1], sc*0.12, 0, 6.28); cX.stroke();
  });

  if (S.light) {
    [[-0.6,0.42,2.12],[0.6,0.42,2.12]].forEach(h => { const hp = pr(h[0],h[1],h[2]); cX.fillStyle = '#E0F2FE'; cX.beginPath(); cX.arc(hp[0],hp[1],sc*0.11,0,6.28); cX.fill(); });
    [[-0.6,0.48,-2.12],[0.6,0.48,-2.12]].forEach(t => { const tp = pr(t[0],t[1],t[2]); cX.fillStyle = '#FF2A2A'; cX.beginPath(); cX.arc(tp[0],tp[1],sc*0.11,0,6.28); cX.fill(); });
  }
  if (S.door) { const dp = pr(-0.88,0.55,0.1); cX.fillStyle = 'rgba(255,42,42,0.85)'; cX.fillRect(dp[0]-16,dp[1]-12,32,24); }
  const lp = pr(0, 0.28, 2.15);
  cX.fillStyle = '#FFF'; cX.fillRect(lp[0]-46, lp[1]-11, 92, 22);
  cX.strokeStyle = '#000'; cX.lineWidth = 1.5; cX.strokeRect(lp[0]-46, lp[1]-11, 92, 22);
  cX.fillStyle = '#0284C7'; cX.fillRect(lp[0]+34, lp[1]-10, 11, 20);
  cX.fillStyle = '#000'; cX.font = 'bold 11px sans-serif'; cX.fillText(S.plate, lp[0]-41, lp[1]+4);

  requestAnimationFrame(loop);
}
loop();

function togLight() { S.light = !S.light; document.getElementById('bLight').classList.toggle('on', S.light); }
function togDoor() { S.door = !S.door; document.getElementById('bDoor').classList.toggle('on', S.door); if (S.door && window.AndroidBridge) AndroidBridge.speak("Diqqat! Eshik ochiq"); }

function updSpd(v) {
  S.spd = v; document.getElementById('sVal').textContent = v;
  document.getElementById('sRing').classList.toggle('over', v > S.lim);
  if (v === 0) S.drag = null;
  else if (v > 2 && !S.drag) S.drag = Date.now();
  else if (v >= 100 && S.drag) { document.getElementById('dTag').textContent = `0-100: ${((Date.now()-S.drag)/1000).toFixed(1)}s`; S.drag = null; }
}

window.onGpsUpdate = (lat, lon, spd, addr) => { S.lat = lat; S.lon = lon; updSpd(spd); if (addr) document.getElementById('addr').textContent = addr; chkRadar(lat, lon); };
window.onObdStatus = (ok, nm) => { document.getElementById('cTag').textContent = ok ? `OBD: ${nm}` : 'GPS'; };
window.onObdData = (v, t, s) => {
  document.getElementById('vVal').textContent = v + ' V';
  document.getElementById('vBox').classList.toggle('warn', parseFloat(v) < 11.8);
  if (t > 0) { document.getElementById('tVal').textContent = t + '°C'; const w = t >= 98; document.getElementById('tBox').classList.toggle('warn', w); if (w && window.AndroidBridge) AndroidBridge.speak("Diqqat! Dvigatel harorati oshmoqda"); }
  if (s >= 0) updSpd(s);
};

function chkRadar(lat, lon) {
  const bx = document.getElementById('rBox'), bd = document.getElementById('rBadge');
  let nr = null, md = 99999;
  for (const c of cams) {
    const dLat = (c.lat-lat)*Math.PI/180, dLon = (c.lon-lon)*Math.PI/180;
    const a = Math.sin(dLat/2)**2 + Math.cos(lat*Math.PI/180)*Math.cos(c.lat*Math.PI/180)*Math.sin(dLon/2)**2;
    const d = 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    if (d < md) { md = d; nr = c; }
  }
  if (nr && md <= 600) {
    const m = Math.round(md); bx.classList.add('alert'); bd.textContent = `🚨 KAMERA ${m}m | LIMIT ${nr.lim}`;
    if (!S.mute && lastCam !== nr.name && window.AndroidBridge) { lastCam = nr.name; AndroidBridge.speak(`Oldinda ${m} metrda kamera, limit ${nr.lim}`); }
  } else { bx.classList.remove('alert'); bd.textContent = S.mute ? '🔇 RADAR (OVOZ O\'CHIQ)' : '🛡️ RADAR FAOL'; lastCam = ""; }
}
function togMute() { S.mute = !S.mute; document.getElementById('bMute').textContent = S.mute ? '🔇' : '🔊'; chkRadar(S.lat, S.lon); }

const defDock = [
  { name: 'Navigator', bg: '#22C55E', pkg: 'ru.yandex.yandexnavi', ic: '🧭' },
  { name: 'Telefon', bg: '#10B981', pkg: 'com.android.dialer', ic: '📞' },
  { name: 'Muzika', bg: '#F43F5E', pkg: 'ru.yandex.music', ic: '🎵' },
  { name: 'USB Kamera', bg: '#0EA5E9', pkg: '__cam__', ic: '📹' },
  { name: 'Sozlamalar', bg: '#64748B', pkg: '__set__', ic: '⚙️' },
  { name: 'Ilovalar', bg: '#8B5CF6', pkg: '__all__', ic: '📱' }
];
let dock = JSON.parse(localStorage.getItem('dock') || 'null') || defDock, repIdx = -1;

function drawDock() {
  const b = document.getElementById('dock'); b.innerHTML = '';
  dock.forEach((it, i) => {
    const el = document.createElement('div'); el.className = 'ditem'; el.style.background = it.bg || '#334155';
    el.innerHTML = it.b64 ? `<img src="${it.b64}">` : it.ic;
    let tm; el.onpointerdown = () => { tm = setTimeout(() => pickSlot(i), 700); }; el.onpointerup = () => clearTimeout(tm);
    el.onclick = () => {
      if (it.pkg === '__all__') openAll();
      else if (it.pkg === '__set__') openSet();
      else if (it.pkg === '__cam__') openCam();
      else if (window.AndroidBridge) AndroidBridge.launchApp(it.pkg);
    };
    b.appendChild(el);
  });
}

function openSet() {
  document.getElementById('sBody').innerHTML = `
    <div class="sgrp"><div class="stitle">1. Rejim va Ranglar</div>
      <div class="rbet"><span>Rejim:</span><div class="chips"><button class="chip" onclick="setCfg('mode','auto')">🌓 Avto</button><button class="chip" onclick="setCfg('mode','day')">☀️ Kunduz</button><button class="chip" onclick="setCfg('mode','night')">🌙 Tungi</button></div></div>
      <div class="rbet"><span>Urg'u rangi:</span><div class="chips"><button class="chip" onclick="setCfg('acc','#38BDF8')">Ko'k</button><button class="chip" onclick="setCfg('acc','#22C55E')">Yashil</button><button class="chip" onclick="setCfg('acc','#F59E0B')">Oltin</button><button class="chip" onclick="setCfg('acc','#EF4444')">Qizil</button><button class="chip" onclick="setCfg('acc','#FFFFFF')">Oq</button></div></div>
    </div>
    <div class="sgrp"><div class="stitle">2. Shrift va O'lchamlar</div>
      <div class="rbet"><span>Shrift:</span><select onchange="setCfg('fnt',this.value)"><option value="sans-serif">Modern</option><option value="monospace">Sport Digital</option><option value="serif">Classic</option><option value="'UserFont',sans-serif">Yuklangan (.ttf/.otf)</option></select></div>
      <div class="rbet"><span>Shrift yuklash:</span><input type="file" accept=".ttf,.otf" onchange="upFont(event)"></div>
      <div class="rbet"><span>Matn o'lchami:</span><input type="range" min="0.8" max="1.35" step="0.05" value="${S.sc}" oninput="setCfg('sc',this.value)"></div>
      <div class="rbet"><span>Pastki ikonkalar:</span><input type="range" min="48" max="90" step="2" value="${S.dSz}" oninput="setCfg('dSz',this.value)"></div>
      <div class="rbet"><span>OBD2 o'lchami:</span><input type="range" min="14" max="32" step="1" value="${S.oSz}" oninput="setCfg('oSz',this.value)"></div>
      <div class="rbet"><span>OBD2 rangi:</span><div class="chips"><button class="chip" onclick="setCfg('oCol','#38BDF8')">Ko'k</button><button class="chip" onclick="setCfg('oCol','#22C55E')">Yashil</button><button class="chip" onclick="setCfg('oCol','#FACC15')">Sariq</button><button class="chip" onclick="setCfg('oCol','#FFFFFF')">Oq</button></div></div>
    </div>
    <div class="sgrp"><div class="stitle">3. Gentra, Raqam, Limit va Ob-havo</div>
      <div class="rbet"><span>Davlat raqami:</span><div><input type="text" id="pInp" value="${S.plate}" style="width:130px"> <button class="chip on" onclick="setCfg('plate',document.getElementById('pInp').value)">Saqlash</button></div></div>
      <div class="rbet"><span>Gentra rangi:</span><div class="chips"><button class="chip" onclick="setCfg('carCol','#F8FAFC')">Oq</button><button class="chip" onclick="setCfg('carCol','#1E293B')">Qora</button><button class="chip" onclick="setCfg('carCol','#64748B')">Kulrang</button></div></div>
      <div class="rbet"><span>Tezlik limiti (km/h):</span><input type="number" value="${S.lim}" style="width:80px" onchange="setCfg('lim',this.value)"></div>
      <div class="rbet"><span>Ob-havo:</span><div class="chips"><button class="chip" onclick="S.wOvr='auto'">Avto</button><button class="chip" onclick="S.wOvr='snow'">❄️ Qor</button><button class="chip" onclick="S.wOvr='rain'">🌧️ Yomg'ir</button><button class="chip" onclick="S.wOvr='clouds'">☁️ Bulut</button></div></div>
    </div>
    <div class="sgrp"><div class="stitle">4. OBD2 Bluetooth (ELM327)</div><div class="chips" id="btList">Yuklanmoqda...</div></div>
    <div class="sgrp"><div class="stitle">5. Avto-Musiqa</div>
      <div class="rbet"><span>O't olganda Play:</span><input type="checkbox" id="amChk" ${localStorage.getItem('aMus')==='true'?'checked':''} onchange="saveAM()" style="width:20px;height:20px"></div>
      <div class="rbet"><span>Pleyer:</span><select id="mpSel" onchange="saveAM()"><option value="ru.yandex.music">Yandex Muzika</option><option value="bt_music">Bluetooth Muzika</option><option value="com.spotify.music">Spotify</option></select></div>
    </div>`;
  document.getElementById('sModal').classList.add('open');
  loadBT();
}

function loadBT() {
  const bx = document.getElementById('btList'); bx.innerHTML = '';
  let ls = [];
  if (window.AndroidBridge) { try { ls = JSON.parse(AndroidBridge.getPairedBluetooth()); } catch (e) {} }
  if (ls.length === 0) { bx.innerHTML = 'Juftlangan Bluetooth topilmadi.'; return; }
  ls.forEach(d => {
    const bt = document.createElement('button'); bt.className = 'chip'; bt.textContent = `🔗 ${d.name}`;
    bt.onclick = () => { if (window.AndroidBridge) AndroidBridge.connectObd(d.mac); };
    bx.appendChild(bt);
  });
}

function openAll() { repIdx = -1; document.getElementById('aTitle').textContent = '📱 Barcha ilovalar'; fillApps(); document.getElementById('aModal').classList.add('open'); }
function pickSlot(i) { repIdx = i; document.getElementById('aTitle').textContent = `🔄 ${i+1}-tugma o'rniga tanlang`; fillApps(); document.getElementById('aModal').classList.add('open'); }
function fillApps() {
  const g = document.getElementById('aGrid'); g.innerHTML = '';
  let apps = [];
  if (window.AndroidBridge) { try { apps = JSON.parse(AndroidBridge.getInstalledApps()); } catch (e) {} }
  if (apps.length === 0) apps = [{ name: 'Sozlamalar', pkg: 'settings', icon: '' }];
  apps.forEach(a => {
    const c = document.createElement('div'); c.className = 'acell';
    c.innerHTML = `${a.icon ? `<img src="${a.icon}">` : '<div style="font-size:26px">📦</div>'}<span>${a.name}</span>`;
    c.onclick = () => {
      if (repIdx >= 0) { dock[repIdx] = { name: a.name, pkg: a.pkg, b64: a.icon, bg: '#1e293b', ic: '📦' }; localStorage.setItem('dock', JSON.stringify(dock)); drawDock(); closeM('aModal'); }
      else { closeM('aModal'); if (window.AndroidBridge) AndroidBridge.launchApp(a.pkg); }
    };
    g.appendChild(c);
  });
}

let cStr = null;
async function openCam() {
  document.getElementById('cModal').classList.add('open');

    try {
    cStr = await navigator.mediaDevices.getUserMedia({ video: true });
    document.getElementById('uVid').srcObject = cStr;
    document.getElementById('cSt').textContent = 'Kamera faol';
  } catch (e) {
    document.getElementById('cSt').textContent = 'USB kamera topilmadi';
  }
}
function closeCam() {
  if (cStr) { cStr.getTracks().forEach(t => t.stop()); cStr = null; }
  closeM('cModal');
}

function goGeo(q) {
  location.href = 'geo:' + S.lat + ',' + S.lon + '?q=' + q;
}

function openFuel() {
  document.getElementById('fList').innerHTML = `
    <div class="sgrp"><b>🟢 Metan AGTKSH</b><button class="chip on" onclick="goGeo('Metan')">Xaritada Metan ochish</button></div>
    <div class="sgrp"><b>🔵 Propan AGTKSH</b><button class="chip on" onclick="goGeo('Propan')">Xaritada Propan ochish</button></div>
    <div class="sgrp"><b>🟡 Benzin AZS</b><button class="chip on" onclick="goGeo('AZS')">Xaritada Benzin AZS ochish</button></div>`;
  document.getElementById('fModal').classList.add('open');
}

function mCmd(a) {
  if (window.AndroidBridge) AndroidBridge.mediaControl(a);
}

function saveAM() {
  const en = document.getElementById('amChk').checked;
  const s = document.getElementById('mpSel');
  localStorage.setItem('aMus', en);
  localStorage.setItem('mPkg', s.value);
  localStorage.setItem('mName', s.selectedOptions[0].text);
  document.getElementById('mSrc').textContent = s.selectedOptions[0].text;
  if (window.AndroidBridge) AndroidBridge.setAutoMusic(en, s.value);
}

function closeM(id) {
  document.getElementById(id).classList.remove('open');
}

applySet();
drawDock();

