'use strict';
/* ===== Daftar pilihan: ubah di sini bila ada perubahan ===== */
const PENYULANG = ['FK.01','FK.02','FK.03','GB.02','GB.03','GMW.02','GMW.03','GMW.07','GN.02','GN.04','GN.05','GST.01','GST.02','GST.03'];
const KONSTRUKSI = ['C1','C2','C4','C5','C7','C8','C9','C11','B1','B2','B4','B5','B7','B8','B9','B11'];
const KAPASITAS = [16,25,50,100,160,200,250,315,400];
const SECTION = [1,2,3,4,5,6], LAYER = [1,2,3], JURUSAN = [1,2,3,4];
// kode, nama, singkatan di peta, warna, kode di Excel (bila berbeda). Urutan ini dipakai di "Aset lain".
const JENIS = [
  ['jtm_tiang','Tiang','T','#14181f'],
  ['jtm_trafo','Trafo','TRF','#0b5fd0'],
  ['jtm_fco_jar','FCO HAR','FCO','#c62828'],
  ['jtm_fco_lat','FCO Lateral','FCOL','#c62828','jtm_fco_jar'],
  ['jtm_lbs','LBS','LBS','#c62828'],
  ['jtm_lbsm','LBS Motorized','LBSM','#c62828'],
  ['jtm_recloser','Recloser','REC','#c62828'],
  ['jtm_penangkal_petir','Penangkal Petir','LA','#00695c'],
  ['jtm_gsw','GSW','GSW','#00695c'],
  ['jtm_fiohl','FIOHL','FI','#00695c'],
  ['jtm_pmcb','PMCB','PMCB','#c62828'],
  ['jtm_gardu','Gardu','GRD','#0b5fd0'],
  ['jtm_gh','GH','GH','#6b3fa0']
].map(([id, nama, kode, warna, excel = id]) => ({id, nama, kode, warna, excel}));
const BERGARDU = ['jtm_trafo','jtm_gardu']; // jenis yang punya kode gardu dan kapasitas
const BERJURUSAN = ['jtm_gardu'];           // jenis yang ditanya jumlah jurusannya
/* =========================================================== */

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const jenisOf = id => JENIS.find(j => j.id === id) || {id, nama: id, kode: '?', warna: '#555', excel: id};
// Di Excel kedua FCO berkode sama; yang bernama LATERAL dikenali sebagai FCO Lateral.
const jenisDari = (kode, nama) => kode === 'jtm_fco_jar' && /lateral/i.test(nama) ? 'jtm_fco_lat' : kode;
const natural = (a, b) => String(a).localeCompare(String(b), 'id', {numeric: true});
const isGardu = j => BERGARDU.includes(j);

/* ---------- Ikon ---------- */
const IKON = {
  lokasi: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  satelit: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18c-5-5-5-13 0-18"/>',
  peta: '<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/>',
  tandai: '<path d="M12 21s7-6.500 7-12a7 7 0 1 0-14 0c0 5.500 7 12 7 12z"/><circle cx="12" cy="9" r="2.500"/>',
  batal: '<path d="M6 6l12 12M18 6L6 18"/>',
  data: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  ekspor: '<path d="M12 15V3M7 8l5-5 5 5M4 14v6h16v-6"/>',
  bagi: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.600 10.500l6.800-4M8.600 13.500l6.800 4"/>',
  turun: '<path d="M5 9l7 7 7-7"/>',
  naik: '<path d="M5 15l7-7 7 7"/>',
  kecil: '<path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/>',
  excel: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18"/>',
  rute: '<circle cx="6" cy="19" r="3"/><circle cx="18" cy="5" r="3"/><path d="M9 19h8.500a3.500 3.500 0 0 0 0-7h-11a3.500 3.500 0 0 1 0-7H15"/>'
};
const ikon = n => `<svg class="ik" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IKON[n]}</svg>`;
document.querySelectorAll('[data-ikon]').forEach(b => b.insertAdjacentHTML('afterbegin', ikon(b.dataset.ikon)));

/* ---------- Penyimpanan di HP ---------- */
let cfg = {penyulang: '', section: 1, layer: 1, tambahan: [], ekspor: {}, base: 'osm'};
try { Object.assign(cfg, JSON.parse(localStorage.getItem('cfg') || '{}')); } catch {}
const saveCfg = () => { try { localStorage.setItem('cfg', JSON.stringify(cfg)); } catch {} };
let recs = [];
const dbReady = new Promise((ok, no) => {
  const r = indexedDB.open('inspeksi-aset', 2);
  r.onupgradeneeded = () => ['aset', 'foto'].forEach(n => r.result.objectStoreNames.contains(n) || r.result.createObjectStore(n, {keyPath: 'id'}));
  r.onblocked = () => toast('Tutup tab lain yang membuka aplikasi ini.');
  r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); }; r.onerror = () => no(r.error);
});
async function dbDo(fn, store = 'aset') {
  const db = await dbReady;
  return new Promise((ok, no) => {
    const tx = db.transaction(store, 'readwrite'), out = fn(tx.objectStore(store));
    tx.oncomplete = () => ok(out?.result); tx.onerror = tx.onabort = () => no(tx.error);
  });
}

const feeders = () => [...new Set([...PENYULANG, ...cfg.tambahan, ...recs.map(r => r.penyulang)])].filter(Boolean).sort(natural);
const untukEkspor = () => recs.filter(r => r.ubah > (cfg.ekspor[r.penyulang] || 0)).length;

/* ---------- Pesan ---------- */
let toastT;
function toast(msg, label, fn) {
  const t = $('toast'); clearTimeout(toastT);
  if (t.matches(':popover-open')) t.hidePopover();
  t.innerHTML = `<span>${esc(msg)}</span>` + (label ? `<button>${esc(label)}</button>` : '');
  if (label) t.querySelector('button').onclick = () => { t.hidePopover(); fn(); };
  ([...document.querySelectorAll('dialog[open]')].find(d => d.id === 'dForm') || document.querySelector('dialog[open]') || document.body).append(t); // di dalam dialog supaya tombolnya bisa ditekan
  t.showPopover(); toastT = setTimeout(() => t.matches(':popover-open') && t.hidePopover(), label ? 8000 : 4000);
}

/* ---------- GPS ---------- */
let pos = null, gpsErr = '', watch = null, ikut = true; // ikut: peta mengikuti petugas
function startGps() {
  if (!navigator.geolocation) { gpsErr = 'HP ini tidak mendukung GPS di browser.'; return showGps(); }
  if (watch != null) navigator.geolocation.clearWatch(watch);
  watch = navigator.geolocation.watchPosition(gpsMasuk, gpsGagal, GPS_OPSI);
}
const GPS_OPSI = {enableHighAccuracy: true, maximumAge: 1000, timeout: 20000};
function gpsMasuk(p) {
    const first = !pos;
    pos = {lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy, t: Date.now()}; gpsErr = ''; if (cfg.izin?.lokasi !== 'ok') { cfg.izin.lokasi = 'ok'; saveCfg(); }
    showGps(); drawMe(); tampilArea();
    if (first) center();
    else if (map && ikut && !memilih && $('card').hidden && !document.querySelector('dialog[open]')) map.panTo([pos.lat, pos.lon]);
}
function gpsGagal(e) {
    gpsErr = e.code === 1 ? (isSecureContext ? 'Izin lokasi ditolak. Izinkan lokasi untuk situs ini di setelan browser, lalu ketuk lagi.' : 'GPS hanya bisa dipakai lewat alamat https://.') : 'Sinyal GPS belum didapat. Pastikan lokasi HP menyala dan Anda di tempat terbuka.';
    showGps();
}
const gpsFresh = () => pos && Date.now() - pos.t < 20000;
function showGps() {
  const b = $('gps'), a = pos && Math.round(pos.acc);
  b.className = !gpsFresh() ? (gpsErr ? 'poor' : '') : a <= 6 ? 'good' : a <= 15 ? 'mid' : 'poor';
  showLive();
  b.textContent = gpsFresh() ? `GPS ±${a} m` : gpsErr ? 'GPS mati' : watch == null ? 'Nyalakan GPS' : 'Cari GPS…';
}
setInterval(() => {
  showGps();
  // Sebagian HP berhenti mengirim posisi saat petugas diam; minta ulang supaya tetap segar.
  if (watch != null && !document.hidden && (!pos || Date.now() - pos.t > 6000)) navigator.geolocation.getCurrentPosition(gpsMasuk, () => {}, GPS_OPSI);
}, 4000);
$('gps').onclick = () => {
  if (gpsFresh()) return toast(`Akurasi GPS saat ini sekitar ${Math.round(pos.acc)} meter.`);
  toast(gpsErr || 'Sedang mencari sinyal GPS…'); startGps();
};

/* ---------- Peta ---------- */
let map, layers, me, meRing, marks, labels;
function initMap() {
  if (!window.L) { $('tools').hidden = true; return; }
  $('nomap').hidden = true; $('map').hidden = false;
  map = L.map('map', {preferCanvas: true, zoomControl: false, maxZoom: 20}).setView([1.288, 97.615], 14);
  map.attributionControl.setPrefix(false).setPosition('bottomleft');
  layers = {
    osm: L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom: 20, maxNativeZoom: 19, crossOrigin: 'anonymous', attribution: '© OpenStreetMap'}),
    sat: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {maxZoom: 20, maxNativeZoom: 17, crossOrigin: 'anonymous', attribution: 'Citra © Esri'})
  };
  marks = L.layerGroup().addTo(map); labels = L.layerGroup().addTo(map);
  setBase(); map.on('moveend', () => { drawLabels(); if (memilih) tampilArea(); }); map.on('move', () => memilih && showLive()); map.on('dragstart', () => ikut = false);
  const far = () => $('map').classList.toggle('far', map.getZoom() < 17); map.on('zoomend', far); far();
  $('base').onclick = () => { cfg.base = cfg.base === 'osm' ? 'sat' : 'osm'; saveCfg(); setBase(); };
  $('loc').onclick = () => pos ? (ikut = true, center()) : toast(gpsErr || 'Sedang mencari sinyal GPS…');
}
function setBase() {
  for (const k in layers) k === cfg.base ? layers[k].addTo(map) : layers[k].remove();
  $('base').innerHTML = cfg.base === 'osm' ? ikon('satelit') + 'Satelit' : ikon('peta') + 'Peta jalan';
}
const center = () => map && pos && map.setView([pos.lat, pos.lon], Math.max(map.getZoom(), 18));
function drawMe() {
  if (!map) return;
  const ll = [pos.lat, pos.lon];
  if (!me) {
    meRing = L.circle(ll, {radius: pos.acc, color: '#0b5fd0', weight: 1, fillOpacity: .12, interactive: false}).addTo(map);
    me = L.circleMarker(ll, {radius: 8, color: '#fff', weight: 3, fillColor: '#0b5fd0', fillOpacity: 1, interactive: false}).addTo(map);
  }
  me.setLatLng(ll); meRing.setLatLng(ll).setRadius(pos.acc);
}
function drawMarks() {
  if (!map) return;
  marks.clearLayers();
  const stack = {};
  for (const r of recs) {
    const dim = r.penyulang !== cfg.penyulang ? .45 : 1, ll = [r.lat, r.lon], j = jenisOf(r.jenis);
    let m;
    if (r.jenis === 'jtm_tiang') m = L.circleMarker(ll, {radius: 8, color: '#14181f', weight: 3, fillColor: '#ffd21f', fillOpacity: dim, opacity: dim});
    else {
      const k = ll.join(), n = stack[k] = (stack[k] || 0) + 1, w = 16 + j.kode.length * 8;
      m = L.marker(ll, {opacity: dim, icon: L.divIcon({className: '', iconSize: [w, 22], iconAnchor: [w / 2, 10 + n * 24], html: `<div class="pin" style="background:${j.warna};height:22px">${esc(j.kode)}</div>`})});
    }
    m.on('click', () => showCard(r)).addTo(marks);
  }
  drawLabels();
}
function drawLabels() {
  labels.clearLayers();
  if (map.getZoom() < 18) return;
  const b = map.getBounds();
  recs.filter(r => r.jenis === 'jtm_tiang' && b.contains([r.lat, r.lon])).slice(0, 150).forEach(r =>
    L.tooltip({permanent: true, direction: 'bottom', offset: [0, 8], className: 'lbl'}).setLatLng([r.lat, r.lon]).setContent(esc(r.nama) + (r.kon.length ? ' · ' + esc(r.kon.join(', ')) : '')).addTo(labels));
}

/* ---------- Kartu aset terpilih ---------- */
const CEPAT = ['jtm_trafo','jtm_fco_jar','jtm_lbs'];
const ringkas = r => [jenisOf(r.jenis).nama, r.kon.join(', '), r.kap && r.kap + ' kVA', 'Section ' + r.section, r.foto?.length && r.foto.length + ' foto'].filter(Boolean).join(' · ');
function showCard(r) {
  $('card').hidden = false;
  $('card').innerHTML = `<div class="top"><div><b>${esc(r.nama)}</b><br><small>${esc(ringkas(r))}</small></div><button data-a="edit">Ubah</button><button data-a="x" aria-label="Tutup kartu">✕</button></div>${thumbs(r.foto)}
  <p>Tambah aset di titik yang sama</p><div class="g" style="--c:4">${CEPAT.map(j => `<button data-a="${j}">${jenisOf(j).nama}</button>`).join('')}<button data-a="lain">Lainnya</button></div>`;
  isiThumb($('card'));
  $('card').onclick = e => {
    const a = e.target.closest('button')?.dataset.a; if (!a) return;
    $('card').hidden = true;
    if (a === 'edit') openForm(r, true);
    else if (a !== 'x') openForm({lat: r.lat, lon: r.lon, acc: r.acc, penyulang: r.penyulang, section: r.section, layer: r.layer, kon: [...r.kon], jenis: a === 'lain' ? '' : a, menumpang: r.nama});
  };
}

/* ---------- Formulir ---------- */
let f = null, editing = false;
function nextName(p) {
  const max = recs.reduce((m, r) => r.jenis === 'jtm_tiang' && r.penyulang === p && r.nama.startsWith(p + '.') ? Math.max(m, parseInt(r.nama.slice(p.length + 1)) || 0) : m, 0);
  return `${p}.${String(max + 1).padStart(2, '0')}`;
}
function openForm(r, edit) {
  if (!cfg.penyulang && !r.penyulang) { openCtx(); return toast('Pilih penyulang dulu.'); }
  editing = !!edit;
  f = {id: '', penyulang: cfg.penyulang, section: cfg.section, layer: cfg.layer, jenis: 'jtm_tiang', kode: '', nama: '', kon: [], kap: '', jur: '', tgl: '', merk: '', vendor: '', seri: '', ket: '', foto: [], acc: null, ...structuredClone(r)};
  f.dua = !!f.dua || f.kon.length > 1; f.err = ''; f.detail = false;
  f.ringkas = !edit && !!r.jenis; // jenis sudah dipilih lewat tombol: langsung ke pertanyaannya
  if (!edit && f.jenis === 'jtm_tiang') f.nama = nextName(f.penyulang);
  $('fDel').hidden = !edit; renderForm(); $('dForm').showModal(); $('fB').scrollTop = 0; saranNama(); muatContoh();
}
/* Tombol konstruksi, dipakai di layar depan dan di isian aset. s = {kon: [..], dua} */
const konKurang = s => s.dua && s.kon.length < 2;
const konTombol = (s, tombol, daftar) => daftar.map(k => {
  const n = s.kon.filter(x => x === k).length;
  return `<button ${tombol(k)} class="${n ? 'on' : ''}" aria-pressed="${!!n}">${esc(k)}${n > 1 ? '×2' : ''}</button>`;
}).join('');
const duaTombol = (s, tombol) => `<button ${tombol('dua')} class="${konKurang(s) ? 'kedip' : s.dua ? 'on' : ''}" aria-pressed="${!!s.dua}" aria-label="2P, tiang double pole">2P</button>`;
const konHTML = (s, tombol) => konTombol(s, tombol, [...new Set([...KONSTRUKSI, ...s.kon])]) + duaTombol(s, tombol);
// 2P memakai dua ketukan terakhir: C1 lalu C2 = C1,C2; ketuk C2 sekali lagi = C2,C2.
function tekanKon(s, k) {
  if (k === 'dua') { s.dua = !s.dua; s.kon = s.kon.slice(0, 1); }
  else s.kon = s.dua ? [...s.kon, k].slice(-2) : [k];
}
const grid = (key, vals, cur, cols) => `<div class="g" style="--c:${cols}">${vals.map(v => `<button data-k="${key}" data-v="${esc(v)}" class="${String(cur) === String(v) ? 'on' : ''}" aria-pressed="${String(cur) === String(v)}">${esc(v)}</button>`).join('')}</div>`;
// Nilai yang pernah diketik muncul sebagai tombol, yang terbaru lebih dulu.
function recent(key) {
  const same = recs.filter(r => r[key] && (key !== 'nama' || r.jenis === f.jenis)).sort((a, b) => b.ubah - a.ubah);
  const v = [...new Set(same.map(r => r[key]))].filter(x => x !== f[key]).slice(0, 6);
  return v.length ? `<div class="chips">${v.map(x => `<button data-k="${key}" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>` : '';
}
const text = (key, label, attr = '') => `<label for="i_${key}">${label}</label><input id="i_${key}" data-i="${key}" value="${esc(f[key])}" autocomplete="off" ${attr}>${['nama','merk','vendor','ket'].includes(key) && f.jenis !== 'jtm_tiang' || ['merk','vendor','ket'].includes(key) ? recent(key) : ''}`;
const withCur = (list, cur) => cur && !list.map(String).includes(String(cur)) ? [...list, cur] : list;

function renderForm() {
  const tiang = f.jenis === 'jtm_tiang', gardu = isGardu(f.jenis), j = f.jenis && jenisOf(f.jenis);
  $('fT').textContent = editing ? 'Ubah ' + (f.nama || j.nama) : tiang ? f.nama : j ? j.nama + ' baru' : 'Pilih jenis aset';
  const kon = `<h3>Konstruksi tiang${gardu ? ' penyangga' : ''} <small>${konKurang(f) ? 'pilih tiang kedua' : esc(f.kon.join(', '))}</small></h3><div class="kongrid">${konHTML(f, k => `data-k="kon" data-v="${esc(k)}"`)}</div>`;
  const lewat = f.acc > 15 ? `<br><span class="warn">Akurasi rendah, coba perbarui GPS</span>` : '';
  $('fB').innerHTML = `
  <div class="pos"><div>${f.lat.toFixed(7)}, ${f.lon.toFixed(7)}<br><small>${f.menumpang ? 'Titik sama dengan ' + esc(f.menumpang) : f.acc != null ? 'Akurasi GPS ±' + Math.round(f.acc) + ' m' : 'Titik dari peta atau file'}</small>${lewat}</div><button data-k="gps">${f.menumpang ? 'Pakai GPS' : 'Perbarui GPS'}</button></div>
  ${f.ringkas ? '<div class="chips"><button data-k="ganti">Ganti jenis aset</button></div>' : `<h3>Jenis aset</h3><div class="g jenis">${JENIS.map(x => `<button data-k="jenis" data-v="${x.id}" class="${x.id === f.jenis ? 'on' : ''}" aria-pressed="${x.id === f.jenis}">${x.nama}</button>`).join('')}</div>`}
  ${!j ? '' : `
  ${gardu ? text('kode', 'Kode gardu <small>2 huruf + 3 angka, contoh GS 167</small>', 'maxlength="6" autocapitalize="characters" placeholder="GS 167"') + `<h3>Kapasitas <small>(kVA)</small></h3>${grid('kap', withCur(KAPASITAS, f.kap), f.kap, 5)}` : ''}${BERJURUSAN.includes(f.jenis) ? `<h3>Jumlah jurusan</h3>${grid('jur', withCur(JURUSAN, f.jur), f.jur, 4)}` : ''}
  ${!tiang && !gardu ? text('nama', 'Nama', `placeholder="${esc(contohNama())}"`) : ''}
  ${kon}
  ${fotoForm()}
  <h3>Section</h3>${grid('section', withCur(SECTION, f.section), f.section, 6)}
  <h3>Layer</h3>${grid('layer', withCur(LAYER, f.layer), f.layer, 6)}
  <details ${f.detail ? 'open' : ''}><summary>Detail lain (merk, nomor seri, keterangan)</summary>
  ${tiang ? text('nama', 'Nama tiang <small>nomor otomatis, boleh diubah</small>') : gardu ? text('nama', 'Nama <small>kosongkan bila sama dengan kode gardu</small>') : ''}
  ${text('merk', 'Merk')}${text('vendor', 'Vendor')}${text('seri', 'Nomor seri')}${text('tgl', 'Tanggal operasi', 'type="date"')}${text('ket', 'Keterangan')}</details>`}
  ${f.err ? `<p class="err" role="alert">${esc(f.err)}</p>` : ''}`;
  $('fB').querySelector('details')?.addEventListener('toggle', e => f.detail = e.target.open);
  isiThumb($('fB')); simpanDraf();
  $('fSave').disabled = $('fFoto').disabled = !j;
  $('fTanpa').hidden = editing; // saat mengubah, foto lama tetap ada
}
// "gs36" menjadi "GS 036"
function formatKode(s, done) {
  const m = s.toUpperCase().replace(/[^A-Z0-9]/g, '').match(/^([A-Z]{0,2})(\d{0,3})/);
  if (!m) return '';
  return m[2] ? (m[1].length === 2 ? `${m[1]} ${done ? m[2].padStart(3, '0') : m[2]}` : m[1]) : m[1];
}
$('fB').addEventListener('click', e => {
  const b = e.target.closest('button[data-k]'); if (!b) return;
  const {k, v} = b.dataset;
  if (k === 'ganti') { f.ringkas = false; return renderForm(); }
  f.dirty = true;
  if (k === 'jenis') {
    if (f.namaAuto || f.nama === nextName(f.penyulang)) { f.nama = ''; f.namaAuto = false; }
    f.jenis = v;
    if (v === 'jtm_tiang' && !f.nama) f.nama = nextName(f.penyulang);
  }
  else if (k === 'kon') tekanKon(f, v);
  else if (k === 'gps') {
    if (!gpsFresh()) return toast(gpsErr || 'Sinyal GPS belum didapat.');
    Object.assign(f, {lat: +pos.lat.toFixed(7), lon: +pos.lon.toFixed(7), acc: pos.acc, menumpang: ''});
  }
  else if (['section', 'layer'].includes(k)) f[k] = +v;
  else if (['kap', 'jur'].includes(k)) f[k] = String(f[k]) === v ? '' : +v; // ketuk lagi untuk mengosongkan
  else { f[k] = v; if (k === 'nama') f.namaAuto = false; }
  f.err = ''; renderForm();
  if (k === 'jenis' || k === 'gps') { saranNama(); muatContoh(); }
});
$('fB').addEventListener('input', e => {
  const k = e.target.dataset.i; if (!k) return;
  if (k === 'kode') e.target.value = formatKode(e.target.value);
  f[k] = e.target.value; f.dirty = true; if (k === 'nama') f.namaAuto = false; simpanDraf();
});
$('fB').addEventListener('change', e => { if (e.target.dataset.i === 'kode') e.target.value = f.kode = formatKode(f.kode, true); });

const gagalIsi = m => { f.err = m; renderForm(); $('fB').scrollTop = 1e6; return false; };
function isianBenar() {
  const gardu = isGardu(f.jenis), fail = gagalIsi;
  if (gardu) f.kode = formatKode(f.kode, true);
  f.nama = f.nama.trim();
  f.kon = f.kon.filter(Boolean);
  if (konKurang(f)) return fail('2P aktif: pilih konstruksi tiang kedua, atau ketuk 2P untuk membatalkan.');
  if (f.jenis === 'jtm_tiang' && !f.kon.length) return fail('Pilih konstruksi tiang dulu.');
  if (gardu && f.kode && !/^[A-Z]{2} \d{3}$/.test(f.kode)) return fail('Kode gardu harus 2 huruf dan 3 angka, contoh GS 167.');
  if (gardu && !f.nama) f.nama = f.kode;
  if (!f.nama) return fail(gardu ? 'Isi kode gardu. Bila gardu belum berkode, isi Nama di Detail lain.' : 'Isi nama aset dulu.');
  if (f.jenis === 'jtm_tiang' && recs.some(r => r.id !== f.id && r.jenis === f.jenis && r.penyulang === f.penyulang && r.nama === f.nama)) return fail(`Nama ${f.nama} sudah dipakai. Ganti nomornya di Detail lain.`);
  return true;
}
async function simpanForm(foto) { // foto: janji berisi gambar, atau kosong
  foto?.catch(() => {});
  const fail = gagalIsi, {dua, err, detail, menumpang, dirty, namaAuto, ringkas: _, ...r} = f;
  // Sisa isian dari jenis lain tidak ikut tersimpan.
  if (!isGardu(r.jenis) && !editing) r.kode = r.kap = '';
  if (!BERJURUSAN.includes(r.jenis) && !editing) r.jur = '';
  const now = Date.now();
  r.id ||= crypto.randomUUID(); r.buat ||= now; r.ubah = now;
  $('fSave').disabled = $('fFoto').disabled = true;
  try { await dbDo(s => s.put(r)); } catch (e) { return fail('Gagal menyimpan di HP: ' + (e?.message || e)); }
  kunci = Date.now() + 1000; navigator.vibrate?.(60); // ketukan ganda tidak tembus ke tombol di layar depan
  const i = recs.findIndex(x => x.id === r.id); i < 0 ? recs.push(r) : recs[i] = r;
  if (r.jenis === 'jtm_tiang' && !editing) { cfg.section = r.section; cfg.layer = r.layer; saveCfg(); }
  if (!editing) cepat = {kon: [KON_AWAL], dua: false};
  terakhir = r.id; f = null; $('dForm').close(); refresh();
  if (foto) pasangFoto(r, foto);
}
const pasangFoto = (r, foto) => foto.then(blob => lampirkan(r.id, blob)).catch(() => recs.some(x => x.id === r.id) && toast(`${r.nama} tersimpan, tetapi fotonya gagal. Tambahkan lewat Ubah.`));
$('fSave').onclick = () => isianBenar() && simpanForm();
$('fFoto').onclick = () => {
  if (!isianBenar()) return;
  if (f.foto.length >= MAX_FOTO) return toast(`Paling banyak ${MAX_FOTO} foto per aset. Hapus salah satu dulu.`);
  if (kamTolak) { f.dirty = true; simpanDraf(); return $('inForm').click(); } // pakai kamera bawaan HP
  const foto = jepret(); if (foto) simpanForm(foto);
};
$('inForm').onchange = e => {
  const file = e.target.files[0]; e.target.value = '';
  if (file && f && isianBenar()) simpanForm(kecilkan(file, SISI_SIMPAN, MUTU_SIMPAN).then(x => x.blob));
};
$('fDel').onclick = () => hapus(recs.find(x => x.id === f.id));
async function hapus(r) {
  try { await dbDo(s => s.delete(r.id)); } catch { return toast('Gagal menghapus.'); }
  recs = recs.filter(x => x !== r); f = null; if ($('dForm').open) $('dForm').close(); $('card').hidden = true; refresh();
  toast(r.nama + ' dihapus.', 'Urungkan', async () => { await dbDo(s => s.put(r)); recs.push(r); recs.sort((a, b) => a.buat - b.buat); refresh(); });
}

// Tertutup tanpa disimpan (tombol Tutup atau tombol kembali): isian masih bisa dibuka lagi.
$('dForm').addEventListener('close', () => {
  hapusDraf();
  const d = f && {f, editing}; f = null;
  if (d?.f.dirty) toast('Isian belum disimpan.', 'Buka lagi', () => bukaDraf(d));
});

/* ---------- Simpan cepat: satu ketukan atau satu jepretan ---------- */
const KON_AWAL = 'C1';        // konstruksi yang paling sering; kembali ke sini setelah setiap simpan
const JARAK_TIANG = 15;       // meter; "Aset lain" menempel ke tiang terdekat dalam jarak ini
let cepat = {kon: [KON_AWAL], dua: false}, memilih = false, terakhir = '', kunci = 0, bukaB = false;

// Titik yang akan disimpan: tengah peta saat memilih di peta, selain itu GPS terbaru.
function titik() {
  if (memilih) { const c = map.getCenter(); return {lat: +c.lat.toFixed(7), lon: +c.lng.toFixed(7), acc: null}; }
  return gpsFresh() ? {lat: +pos.lat.toFixed(7), lon: +pos.lon.toFixed(7), acc: pos.acc} : null;
}
function showLive() {
  const t = memilih ? titik() : pos;
  for (const e of document.querySelectorAll('[data-live]')) {
    e.textContent = t ? t[e.dataset.live].toFixed(7) : '–';
    e.classList.toggle('basi', !memilih && !gpsFresh());
  }
}
function renderCepat() {
  // Konstruksi B jarang dipakai: tersembunyi di balik tombol "B ^", yang menyala selama kelompok B terbuka
  const t = k => `data-c="${k}"`;
  $('konpad').innerHTML = konTombol(cepat, t, KONSTRUKSI.filter(k => k[0] !== 'B')) +
    `<button data-c="panah" class="${bukaB ? 'on' : ''}" aria-expanded="${bukaB}" aria-controls="konB" aria-label="${bukaB ? 'Sembunyikan' : 'Tampilkan'} B1 sampai B11">B${ikon(bukaB ? 'turun' : 'naik')}</button>` +
    duaTombol(cepat, t) + '<button data-c="trafo" class="trafo">Trafo</button>';
  $('konB').hidden = !bukaB; $('konB').innerHTML = konTombol(cepat, t, KONSTRUKSI.filter(k => k[0] === 'B'));
  const kon = cepat.kon.join(', ') + (konKurang(cepat) ? ' + …' : '');
  document.querySelectorAll('[data-kon]').forEach(e => e.textContent = kon);
  const r = recs.find(x => x.id === terakhir);
  $('akhir').classList.toggle('kosong', !r);
  $('akhirTeks').textContent = r ? [r.nama, r.jenis === 'jtm_tiang' ? '' : jenisOf(r.jenis).nama, r.kon.join(', '), r.foto?.length ? r.foto.length + ' foto' : ''].filter(Boolean).join(' · ') : 'Belum ada yang disimpan';
}
document.addEventListener('click', e => {
  const k = e.target.closest('[data-c]')?.dataset.c; if (!k) return;
  if (k === 'trafo') return asetLain('jtm_trafo');
  if (k === 'panah') { bukaB = !bukaB; return renderCepat(); }
  tekanKon(cepat, k); renderCepat();
});
const konSiap = () => !konKurang(cepat) || (toast('2P aktif: pilih konstruksi tiang kedua dulu.'), false);

// Titik langsung masuk daftar dan penyimpanan; foto (bila ada) menyusul.
function simpanCepat(t, foto) {
  if (Date.now() < kunci) return; // ketukan ganda
  kunci = Date.now() + 1000;
  const now = Date.now(), r = {id: crypto.randomUUID(), penyulang: cfg.penyulang, section: cfg.section, layer: cfg.layer, jenis: 'jtm_tiang', kode: '', nama: nextName(cfg.penyulang), kon: [...cepat.kon], kap: '', jur: '', tgl: '', merk: '', vendor: '', seri: '', ket: '', foto: [], lat: t.lat, lon: t.lon, acc: t.acc, buat: now, ubah: now};
  recs.push(r); terakhir = r.id; cepat = {kon: [KON_AWAL], dua: false};
  $('card').hidden = true; refresh(); navigator.vibrate?.(60);
  $('akhir').classList.remove('baru'); void $('akhir').offsetWidth; $('akhir').classList.add('baru');
  const tulis = dbDo(s => s.put(r)).catch(e => {
    recs = recs.filter(x => x !== r); refresh();
    toast(`${r.nama} GAGAL disimpan: ${e?.message || e}`); throw e;
  });
  if (foto) pasangFoto(r, tulis.then(() => foto));
  else tulis.catch(() => {});
}
async function lampirkan(id, blob) {
  const fid = crypto.randomUUID();
  await dbDo(s => s.put({id: fid, blob, t: Date.now()}), 'foto');
  const r = recs.find(x => x.id === id); if (!r) return;
  r.foto = [...(r.foto || []), fid]; r.ubah = Date.now();
  if (f?.id === id) { f.foto.push(fid); renderForm(); } // sedang diubah: jangan sampai fotonya tertimpa
  await dbDo(s => s.put(r)); renderCepat();
}
function siap() {
  if (!cfg.penyulang) { openCtx(); return false; }
  if (titik()) return true;
  startGps(); toast((gpsErr || 'Sinyal GPS belum didapat, tunggu sebentar.') + (map ? ' Bisa juga pakai "Tandai di peta".' : ''));
  return false;
}
$('mark').onclick = () => siap() && konSiap() && simpanCepat(titik());

function meter(a, b) { const k = Math.PI / 180, x = (b.lon - a.lon) * k * Math.cos(a.lat * k), y = (b.lat - a.lat) * k; return Math.hypot(x, y) * 6371000; }
$('lain').onclick = $('lainpick').onclick = () => asetLain('');
function asetLain(jenis) {
  if (!siap()) return;
  const t = titik(), dariPeta = memilih; if (dariPeta) picking(false);
  const [d, tiang] = recs.filter(r => r.jenis === 'jtm_tiang' && r.penyulang === cfg.penyulang).map(r => [meter(t, r), r]).reduce((m, x) => x[0] < m[0] ? x : m, [Infinity]);
  $('card').hidden = true;
  const pilihan = {kon: [...cepat.kon], dua: cepat.dua}, diubah = cepat.dua || cepat.kon[0] !== KON_AWAL; // pilihan petugas menang atas konstruksi tiang terdekat
  if (d <= JARAK_TIANG) openForm({lat: tiang.lat, lon: tiang.lon, acc: tiang.acc, section: tiang.section, layer: tiang.layer, ...(diubah ? pilihan : {kon: [...tiang.kon]}), jenis, menumpang: tiang.nama});
  else openForm({...t, ...pilihan, jenis});
}
$('akhirUbah').onclick = () => { const r = recs.find(x => x.id === terakhir); if (r) openForm(r, true); };
$('akhirHapus').onclick = () => { const r = recs.find(x => x.id === terakhir); if (r) hapus(r); };

/* Titik dari peta */
const picking = on => { memilih = on; $('pick').innerHTML = on ? ikon('batal') + 'Batal tandai' : ikon('tandai') + 'Tandai di peta'; $('pick').classList.toggle('on', on); $('cross').toggleAttribute('hidden', !on); $('aksiPick').hidden = !on; $('aksi').hidden = on; $('card').hidden = true; if (!on) ikut = true; showLive(); tampilArea(); aturKamera(); };
$('pick').onclick = () => { if (memilih) return picking(false); if (!cfg.penyulang) return openCtx(); picking(true); };
$('nopick').onclick = () => picking(false);
$('usepick').onclick = () => { if (!konSiap()) return; const t = titik(); picking(false); simpanCepat(t); };

/* Izin: diminta otomatis hanya pada pemakaian pertama. Setelah itu aplikasi hanya
   memakai izin yang sudah ada; bila belum ada, izin baru diminta saat petugas menekan tombol. */
cfg.izin ||= {}; // {lokasi, kamera}: 'diminta' = pernah diminta otomatis, 'ok' = pernah berhasil
async function bolehOtomatis(name, k) {
  const s = await statusIzin(name);
  if (s === 'granted') return true;
  if (s === 'denied') return false;
  if (s === 'prompt') return !cfg.izin[k];                // belum pernah ditanya: tanya sekali
  return !cfg.izin[k] || cfg.izin[k] === 'ok';             // browser tanpa info izin (mis. iPhone)
}
function catatIzin(k, v) { if (cfg.izin[k] !== v && cfg.izin[k] !== 'ok') { cfg.izin[k] = v; saveCfg(); } }
async function gpsOtomatis() { if (await bolehOtomatis('geolocation', 'lokasi')) { catatIzin('lokasi', 'diminta'); startGps(); } }

/* Kamera selalu siap di layar utama: satu ketukan Foto = jepret + simpan titik */
const KAMERA_TIDUR = 180000;  // milidetik tanpa sentuhan sebelum kamera dimatikan, untuk hemat baterai
let aliran = null, posKlik = null, membuka = false, kamTolak = !navigator.mediaDevices?.getUserMedia, sentuh = Date.now();
const kameraPerlu = () => !kamTolak && !!cfg.penyulang && !document.hidden && !memilih && Date.now() - sentuh < KAMERA_TIDUR;
// Gambar kamera yang sama tampil di layar depan dan di isian aset.
function pasangAliran(s) { aliran = s; for (const v of [$('video'), $('videoForm')]) { if (v.srcObject !== s) v.srcObject = s; if (s) v.play().catch(() => {}); } }
async function aturKamera(paksa) { // paksa: dipicu tombol, boleh memunculkan permintaan izin
  $('kamBox').hidden = kamTolak || memilih || !cfg.penyulang; $('kamForm').hidden = kamTolak; ukuranKamera();
  const mati = () => ['kamBox', 'kamForm'].forEach(i => $(i).classList.toggle('mati', !aliran));
  if (!kameraPerlu()) { aliran?.getTracks().forEach(t => t.stop()); pasangAliran(null); }
  else if (!aliran?.active && !membuka) {
    membuka = true;
    try {
      if (!paksa && !(await bolehOtomatis('camera', 'kamera'))) { membuka = false; return mati(); }
      if (!paksa) catatIzin('kamera', 'diminta');
      const s = await navigator.mediaDevices.getUserMedia({audio: false, video: {facingMode: {ideal: 'environment'}, width: {ideal: 1920}, height: {ideal: 1440}}});
      if (cfg.izin.kamera !== 'ok') { cfg.izin.kamera = 'ok'; saveCfg(); }
      if (kameraPerlu()) pasangAliran(s);
      else s.getTracks().forEach(t => t.stop());
    } catch (e) { if (['NotAllowedError', 'NotFoundError', 'OverconstrainedError'].includes(e?.name)) { kamTolak = true; $('kamBox').hidden = $('kamForm').hidden = true; ukuranKamera(); } }
    membuka = false;
  }
  mati();
}
const bangun = () => { sentuh = Date.now(); if (!aliran) aturKamera(); };
document.addEventListener('pointerdown', bangun);
setInterval(() => aturKamera(), 5000);
new MutationObserver(() => { $('kamForm').classList.remove('besar'); if (aliran) pasangAliran(aliran); aturKamera(); }).observe($('dForm'), {attributeFilter: ['open']});
document.addEventListener('visibilitychange', () => { if (!document.hidden) { sentuh = Date.now(); gpsOtomatis(); mintaIzin(); } aturKamera(); });
$('kamBox').onclick = () => { if (!aliran) { sentuh = Date.now(); return aturKamera(true); } cfg.kamBesar = !cfg.kamBesar; saveCfg(); ukuranKamera(); };
let ukurKini = null;
function ukuranKamera() {
  $('kiri').classList.toggle('besar', !!cfg.kamBesar && !$('kamBox').hidden);
  if (ukurKini === !!cfg.kamBesar) return; ukurKini = !!cfg.kamBesar;
  $('kamUkur').innerHTML = ukurKini ? ikon('kecil') + 'Kecilkan/Lihat peta' : 'Besarkan';
  $('kamBox').setAttribute('aria-label', ukurKini ? 'Kecilkan kamera, lihat peta' : 'Besarkan kamera');
}
ukuranKamera();
$('kamForm').onclick = () => { if (!aliran) { sentuh = Date.now(); return aturKamera(true); } $('kamForm').classList.toggle('besar'); };

function jepret() { // janji berisi foto, atau null bila kamera belum siap
  const v = $('dForm').open && $('videoForm').videoWidth ? $('videoForm') : $('video');
  if (!aliran || !v.videoWidth) { sentuh = Date.now(); aturKamera(true); toast('Kamera sedang dinyalakan. Tekan Foto lagi.'); return null; }
  const k = Math.min(1, SISI_SIMPAN / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement('canvas');
  c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
  c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(Error('foto')), 'image/jpeg', MUTU_SIMPAN));
}

$('kamera').onclick = () => {
  if (Date.now() < kunci || !siap() || !konSiap()) return;
  const t = titik();
  if (kamTolak) { posKlik = t; return $('inCepat').click(); } // pakai kamera bawaan HP
  const foto = jepret(); if (!foto) return;
  simpanCepat(t, foto);
  $('kamBox').classList.remove('kilat'); void $('kamBox').offsetWidth; $('kamBox').classList.add('kilat');
};
$('inCepat').onchange = e => {
  const file = e.target.files[0]; e.target.value = '';
  if (file) simpanCepat(titik() || posKlik, kecilkan(file, SISI_SIMPAN, MUTU_SIMPAN).then(x => x.blob));
};

/* ---------- Penyulang, section, layer ---------- */
function renderCtx() {
  const n = recs.filter(r => r.penyulang === cfg.penyulang && r.jenis === 'jtm_tiang').length;
  $('ctxP').textContent = cfg.penyulang || 'Pilih penyulang';
  $('ctxS').textContent = cfg.penyulang ? `Section ${cfg.section} · Layer ${cfg.layer} · ${n} tiang` : 'Ketuk di sini untuk mulai';
  $('cB').innerHTML = `<div id="pasang"></div><h3>Penyulang</h3>${grid('penyulang', feeders(), cfg.penyulang, 3)}
  <div class="chips"><button data-k="tambah">+ Penyulang lain</button></div><div id="baru" hidden><label for="pBaru">Nama penyulang <small>contoh GMW.06</small></label><div class="row"><input id="pBaru" autocapitalize="characters" autocomplete="off"><button data-k="simpanP">Tambahkan</button></div></div>
  <h3>Section</h3>${grid('section', withCur(SECTION, cfg.section), cfg.section, 6)}<h3>Layer</h3>${grid('layer', withCur(LAYER, cfg.layer), cfg.layer, 6)}`;
  tampilPasang(); renderCepat();
}
function openCtx() { renderCtx(); if (!$('dCtx').open) $('dCtx').showModal(); }
$('ctx').onclick = openCtx;
$('cB').onclick = e => {
  const b = e.target.closest('button[data-k]'); if (!b) return;
  const {k, v} = b.dataset;
  if (k === 'pasang') { const a = ajakan; ajakan = null; a?.prompt(); return tampilPasang(); }
  if (k === 'tambah') { $('baru').hidden = false; return $('pBaru').focus(); }
  if (k === 'simpanP') {
    const p = $('pBaru').value.trim().toUpperCase().replace(/^([A-Z]+)[\s.]*(\d+)$/, (_, a, d) => `${a}.${d.padStart(2, '0')}`);
    if (!/^[A-Z]+\.\d{2,}$/.test(p)) return toast('Tulis seperti GMW.06.');
    if (!feeders().includes(p)) cfg.tambahan.push(p);
    cfg.penyulang = p;
  } else cfg[k] = k === 'penyulang' ? v : +v;
  saveCfg(); renderCtx(); drawMarks(); aturKamera(); mintaIzin();
};

/* ---------- Daftar data ---------- */
let filter = '', limit = 200;
const cocok = () => { const q = $('q').value.trim().toLowerCase(); return r => (!filter || r.penyulang === filter) && (!q || [r.nama, r.kode, r.kon.join(', '), r.ket, jenisOf(r.jenis).nama].join(' ').toLowerCase().includes(q)); };
function renderData() {
  const ps = [...new Set(recs.map(r => r.penyulang))].sort(natural);
  if (filter && !ps.includes(filter)) filter = '';
  $('dF').innerHTML = ps.length > 1 ? ['', ...ps].map(p => `<button data-p="${esc(p)}" class="${p === filter ? 'on' : ''}">${esc(p || 'Semua')}</button>`).join('') : '';
  const rows = recs.filter(cocok()).reverse();
  $('dXlsx').disabled = $('dKmz').disabled = !rows.length;
  const count = JENIS.map(j => [j.nama, rows.filter(r => r.jenis === j.id).length]).filter(x => x[1]);
  $('dS').textContent = rows.length ? count.map(([n, c]) => `${c} ${n}`).join(', ') : recs.length ? 'Tidak ada data yang cocok.' : 'Belum ada data. Tekan Foto atau Simpan untuk mencatat aset pertama.';
  $('dL').innerHTML = rows.slice(0, limit).map(r => { const j = jenisOf(r.jenis); return `<button data-id="${esc(r.id)}"><span class="pin" style="background:${j.warna}">${esc(j.kode)}</span><span><b>${esc(r.nama || '(tanpa nama)')}</b><small>${esc(r.penyulang + ' · ' + ringkas(r))}</small></span></button>`; }).join('') + (rows.length > limit ? `<button data-more>Tampilkan lebih banyak (${rows.length - limit} lagi)</button>` : '');
}
$('data').onclick = () => { limit = 200; renderData(); $('dData').showModal(); };
// Yang diekspor = yang sedang tampil di daftar (sesuai penyulang dan pencarian).
for (const [id, fmt] of [['dXlsx', 'xlsx'], ['dKmz', 'kmz']]) $(id).onclick = async e => {
  const t = Date.now(), cari = $('q').value.trim(), p = filter;
  if (await ekspor(fmt, recsFor(p).filter(cocok()), p, e.currentTarget) && fmt === 'xlsx' && !cari) exported(t, p);
};
$('q').oninput = () => { limit = 200; renderData(); };
$('dF').onclick = e => { const b = e.target.closest('button'); if (b) { filter = b.dataset.p; renderData(); } };
$('dL').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if ('more' in b.dataset) { limit += 200; return renderData(); }
  openForm(recs.find(r => r.id === b.dataset.id), true);
};

/* ---------- Ekspor (Excel, KMZ, GPX) dan impor Excel ---------- */
let pilih = '';
function recsFor(p) {
  const ord = id => JENIS.findIndex(j => j.id === id);
  return recs.filter(r => !p || r.penyulang === p).sort((a, b) => natural(a.penyulang, b.penyulang) || ord(a.jenis) - ord(b.jenis) || (a.jenis === 'jtm_tiang' ? natural(a.nama, b.nama) : a.buat - b.buat));
}
const toRow = r => [r.penyulang, r.kode, r.nama, jenisOf(r.jenis).excel, r.section, r.layer, r.lat, r.lon, r.kon.join(', '), /^\d{4}-\d\d-\d\d$/.test(r.tgl) ? {date: r.tgl} : r.tgl, r.kap, r.jur, r.merk, r.vendor, r.seri, r.ket];
function namaFile(awal, ext, p = pilih) {
  const d = new Date(), tgl = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  return `${awal} ${p || 'semua penyulang'} ${tgl}.${ext}`;
}
async function makeFile(fmt, daftar, p, lapor = () => {}) {
  const nama = namaFile(fmt === 'zip' ? 'Foto aset' : fmt === 'xlsx' ? 'template-aset' : 'Aset JTM', fmt, p), judul = nama.slice(0, -fmt.length - 1);
  const isi = fmt === 'kmz' ? await buatKmz(daftar, judul, lapor) : fmt === 'gpx' ? buatGpx(daftar, judul) : fmt === 'zip' ? await fotoZip(daftar, lapor)
    : writeXlsx(daftar.map(toRow), await fotoExcel(daftar, lapor), !cfg.fotoSel);
  return new File([isi], nama, {type: isi.type});
}
async function ekspor(fmt, daftar, p, b) { // b: tombol yang ditekan, menampilkan kemajuan
  const isi = b.innerHTML; b.disabled = true;
  try {
    const file = await makeFile(fmt, daftar, p, (i, n) => { b.textContent = `Foto ${i} dari ${n}`; });
    unduh(file, file.name); bagikan(file); return true;
  } catch (x) { toast('Gagal membuat file. ' + (x?.message || '')); return false; }
  finally { b.disabled = false; b.innerHTML = isi; }
}
// Setelah export: dialog bagikan. Chrome Android menolak berbagi xlsx, kmz, gpx, dan zip langsung dari web,
// jadi di sana petugas diarahkan ke WhatsApp dan melampirkan file yang baru diunduh.
function bagikan(file) {
  const android = /Android/.test(navigator.userAgent);
  let bisa = false; try { bisa = !android && !!navigator.canShare?.({files: [file]}); } catch {}
  const cara = '<p>Untuk mengirim filenya: buka chat, ketuk ikon lampiran, pilih <b>Dokumen</b>, lalu pilih file ini. Biasanya ada di urutan teratas.</p>';
  const isi = (tombol, petunjuk) => {
    $('gB').innerHTML = `<p>File sudah diunduh ke HP:<br><b class="nama">${esc(file.name)}</b></p>${petunjuk}`;
    $('gKirim').hidden = !tombol; $('gKirim').innerHTML = tombol ? ikon('bagi') + tombol : '';
  };
  const lewatWa = () => {
    isi(android ? 'Buka WhatsApp' : '', cara);
    $('gKirim').onclick = () => { location.href = 'whatsapp://send?text=' + encodeURIComponent(file.name); };
  };
  if (bisa) {
    isi('Bagikan', '<p>Kirim ke WhatsApp, email, atau aplikasi lain.</p>');
    $('gKirim').onclick = async () => {
      try { await navigator.share({files: [file]}); $('dBagi').close(); }
      catch (e) { if (e?.name !== 'AbortError') lewatWa(); } // AbortError: pengguna menutup sendiri
    };
  } else lewatWa();
  if (!$('dBagi').open) $('dBagi').showModal();
}
function unduh(blob, nama) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
function renderExp() {
  const ps = [...new Set(recs.map(r => r.penyulang))].sort(natural), b = untukEkspor();
  if (pilih && !ps.includes(pilih)) pilih = '';
  const dipilih = recs.filter(r => !pilih || r.penyulang === pilih), n = dipilih.length, nf = dipilih.reduce((s, r) => s + (r.foto?.length || 0), 0);
  $('eB').innerHTML = `${recs.length ? `<h3>Data yang diekspor</h3><div class="g" style="--c:2"><button data-p="" class="${pilih ? '' : 'on'}">Semua (${recs.length})</button>${ps.map(p => `<button data-p="${esc(p)}" class="${p === pilih ? 'on' : ''}">${esc(p)} (${recs.filter(r => r.penyulang === p).length})</button>`).join('')}</div>` : '<p>Belum ada data untuk diekspor.</p>'}
  <h3>Pilih format${nf ? ` <small>(${nf} foto)</small>` : ''}</h3><div class="g format" style="--c:3">${[['xlsx', 'excel', 'Excel', 'format template'], ['kmz', 'satelit', 'KMZ', 'Google Earth, ada foto'], ['gpx', 'rute', 'GPX', 'aplikasi GPS, tanpa foto']].map(([k, i, t, s]) => `<button class="go" data-a="${k}" ${n ? '' : 'disabled'}>${ikon(i)}<b>${t}</b><small>${s}</small></button>`).join('')}</div>
  <p><b>Buka file Excel dengan aplikasi Microsoft Excel.</b> Google Spreadsheet tidak menampilkan fotonya.</p>
  <p>${b ? `<span class="warn">${b} data belum diekspor ke Excel.</span> ` : ''}Data hanya tersimpan di HP ini. Export ke Excel setiap selesai kerja sebagai cadangan, karena hanya Excel yang bisa dimuat kembali.</p>
  ${nf ? `<h3>Letak foto di Excel</h3><div class="g" style="--c:2"><button data-sel="0" class="${cfg.fotoSel ? '' : 'on'}">Di atas sel<br><small>disarankan</small></button><button data-sel="1" class="${cfg.fotoSel ? 'on' : ''}">Di dalam sel<br><small>khusus Microsoft Excel</small></button></div><div class="chips"><button data-a="zip">Unduh semua foto asli (zip)</button></div>` : ''}
  <h3>Muat data dari Excel</h3><p>Pilih file berformat template aset untuk melanjutkan penomoran tiang dan melihat titik lama di peta. Baris yang sudah ada dilewati. Foto di dalam Excel tidak ikut dimuat.</p><button data-a="muat">Pilih file Excel</button>`;
}
const exported = (t, p) => { (p ? [p] : feeders()).forEach(x => cfg.ekspor[x] = t); saveCfg(); renderExp(); };
$('exp').onclick = () => { renderExp(); $('dExp').showModal(); };
$('eB').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return;
  if ('p' in b.dataset) { pilih = b.dataset.p; return renderExp(); }
  if ('sel' in b.dataset) { cfg.fotoSel = b.dataset.sel === '1'; saveCfg(); return renderExp(); }
  if (b.dataset.a === 'muat') return $('file').click();
  const t = Date.now(), p = pilih;
  if (await ekspor(b.dataset.a, recsFor(p), p, b) && b.dataset.a === 'xlsx') exported(t, p);
};
async function importFile(file) {
  const key = r => [r.penyulang, jenisOf(r.jenis).excel, r.nama, r.lat, r.lon].join('|'), have = new Set(recs.map(key)), add = [];
  let skip = 0, bad = 0;
  const num = s => s === '' || isNaN(s) ? s : +s;
  for (const o of await readXlsx(file)) {
    if (!Object.values(o).some(Boolean)) continue;
    const lat = parseFloat(o.Latitude), lon = parseFloat(o.Longitude);
    if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180) || !o['Jenis Aset']) { bad++; continue; }
    const t = o['Tanggal Operasi'] || '';
    const r = {id: crypto.randomUUID(), penyulang: o.Penyulang.replace(/^([A-Z]+)(\d+)$/, '$1.$2'), kode: o.Kode || '', nama: o.Nama || '', jenis: jenisDari(o['Jenis Aset'], o.Nama), section: num(o.Section || ''), layer: num(o.Layer || ''), lat: +lat.toFixed(7), lon: +lon.toFixed(7), acc: null,
      kon: (o.Konstruksi || '').split(',').map(s => s.trim()).filter(Boolean), tgl: /^\d{5}(\.\d+)?$/.test(t) ? new Date((parseInt(t) - 25569) * 864e5).toISOString().slice(0, 10) : t, kap: num(o.Kapasitas || ''), jur: num(o['Jumlah Jurusan'] || ''), merk: o.Merk || '', vendor: o.Vendor || '', seri: o['Nomor Seri'] || '', ket: o.Keterangan || '', buat: Date.now() + add.length / 1000, ubah: Date.now()};
    // Nama lama "GST03.01" disamakan dengan penyulang "GST.03"
    const lama = r.penyulang.replace('.', '');
    if (r.jenis === 'jtm_tiang' && r.nama.startsWith(lama + '.')) r.nama = r.penyulang + r.nama.slice(lama.length);
    if (have.has(key(r))) { skip++; continue; }
    have.add(key(r)); add.push(r);
  }
  if (add.length) await dbDo(s => { add.forEach(r => s.put(r)); });
  recs.push(...add); refresh();
  if (map && add.length) map.fitBounds(add.map(r => [r.lat, r.lon]), {padding: [30, 30], maxZoom: 18});
  return {add: add.length, skip, bad};
}
$('file').onchange = async e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  try { const r = await importFile(file); toast(`${r.add} data dimuat` + (r.skip ? `, ${r.skip} sudah ada` : '') + (r.bad ? `, ${r.bad} baris tanpa koordinat atau jenis dilewati` : '') + '.'); }
  catch (x) { toast('File tidak bisa dibaca. ' + x.message); }
};

/* ---------- Pasang sebagai aplikasi ---------- */
let ajakan = null;
const terpasang = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
function tampilPasang() {
  const d = $('pasang'); if (!d) return;
  d.innerHTML = terpasang() ? '' : ajakan
    ? '<div class="ajak"><img src="icon-192.png" alt="" width="48" height="48"><div><b>Pasang di HP</b><br><small>Buka dari layar utama, bisa tanpa sinyal</small></div><button class="go" data-k="pasang">Pasang</button></div>'
    : /Android/.test(navigator.userAgent) ? '<p><small>Untuk memasang di HP: buka menu titik tiga di Chrome, lalu pilih Instal aplikasi atau Tambahkan ke layar utama.</small></p>' : '';
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ajakan = e; tampilPasang(); });
addEventListener('appinstalled', () => { ajakan = null; tampilPasang(); toast('Aplikasi terpasang. Buka lewat ikon Tagging Aset di HP.'); });
/* ---------- Izin kamera dan lokasi: minta otomatis, pandu bila ditolak ---------- */
async function statusIzin(name) { try { return (await navigator.permissions.query({name})).state; } catch { return 'unknown'; } }
async function mintaIzin() {
  if (watch == null) gpsOtomatis();          // hanya pertama kali, atau bila izin sudah ada
  if (cfg.penyulang) aturKamera();           // idem untuk kamera
  const g = await statusIzin('geolocation'), c = await statusIzin('camera');
  const tolak = [];
  if (g === 'denied') tolak.push('Lokasi');
  if (c === 'denied' || (kamTolak && navigator.mediaDevices?.getUserMedia)) tolak.push('Kamera');
  const el = $('izin');
  if (!tolak.length) { el.hidden = true; return; }
  const apa = tolak.join(' dan ');
  el.hidden = false;
  el.innerHTML = `<b>Izin ${apa} belum aktif</b><span>Ketuk ikon gembok/info di sebelah alamat situs (atau Setelan aplikasi), nyalakan ${apa}, lalu tekan Coba lagi.</span><button id="izinCoba">Coba lagi</button>`;
  $('izinCoba').onclick = () => {
    kamTolak = !navigator.mediaDevices?.getUserMedia; // beri kesempatan meminta kamera lagi
    startGps(); aturKamera(true);
    setTimeout(mintaIzin, 1200);
  };
}
// Bila izin diubah di setelan lalu kembali ke aplikasi, perbarui tanpa perlu muat ulang.
['geolocation', 'camera'].forEach(async name => {
  try { const s = await navigator.permissions.query({name}); s.onchange = () => { if (s.state === 'granted' && name === 'camera') kamTolak = false; mintaIzin(); }; } catch {}
});

/* ---------- Mulai ---------- */
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
function refresh() { renderCtx(); drawMarks(); if ($('dData').open) renderData(); if ($('dExp').open) renderExp(); }
(async () => {
  initMap();
  try { recs = (await dbDo(s => s.getAll())).sort((a, b) => a.buat - b.buat); }
  catch { toast('Penyimpanan HP tidak bisa dibuka. Jangan pakai mode penyamaran (incognito).'); }
  mulaiFoto();
  if (!cfg.fcoLateral) { // sekali saja: FCO lama yang bernama LATERAL menjadi FCO Lateral
    const ubah = recs.filter(r => jenisDari(r.jenis, r.nama) !== r.jenis); ubah.forEach(r => r.jenis = 'jtm_fco_lat');
    if (ubah.length) dbDo(s => { ubah.forEach(r => s.put(r)); }).catch(() => {});
    cfg.fcoLateral = true; saveCfg();
  }
  const draf = bacaDraf();
  bersihkanFoto(draf?.f).catch(() => {});
  refresh(); aturKamera(); mintaIzin();
  if (map && recs.length) { const mine = recs.filter(r => r.penyulang === cfg.penyulang); map.fitBounds((mine.length ? mine : recs).map(r => [r.lat, r.lon]), {padding: [30, 30], maxZoom: 18}); }
  const buka = new URLSearchParams(location.search).get('buka');
  if (draf) { bukaDraf(draf); toast('Isian yang belum disimpan dibuka lagi.'); }
  else if (!cfg.penyulang) openCtx();
  else if (buka === 'data') $('data').click();
  else if (buka === 'excel') $('exp').click();
  navigator.storage?.persist?.();
  if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
