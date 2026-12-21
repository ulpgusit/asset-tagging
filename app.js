'use strict';
/* ===== Daftar pilihan: ubah di sini bila ada perubahan ===== */
// Penyulang per ULP. Satu penyulang boleh ada di lebih dari satu ULP.
const ULP = {
  'Gunungsitoli': ['FK.01','FK.02','FK.03','GB.02','GB.03','GMW.02','GMW.03','GMW.07','GN.02','GN.04','GN.05','GST.01','GST.02','GST.03'],
  'Nias Barat': ['NS.03','FK.01','GN.01'],
  'Teluk Dalam': ['NS.01','NS.02','NS.03','NS.05','GTD.01','GTD.02']
};
const KONSTRUKSI = ['C1','C2','C4','C5','C7','C8','C9','C11','B1','B2','B4','B5','B7','B8','B9','B11'];
const KAPASITAS = [16,25,50,100,160,200,250,315,400];
const SECTION = [1,2,3,4,5,6,7,8,9], LAYER = [1,2,3], JURUSAN = [1,2,3]; // jurusan lebih dari 3 lewat tombol +
const HANTAR = ['3x150 mm²', '3x95 mm²', '3x70 mm²', '3x35 mm²']; // pilihan cepat penghantar SUTM
const SAKLAR = ['jtm_ds', 'jtm_lbs', 'jtm_lbsm', 'jtm_recloser']; // ditanya statusnya: NC (masuk) atau NO (lepas)
// "3x240" atau "3 x 240 mm2" menjadi "3x240 mm²"; tulisan lain dibiarkan
const rapiHantar = s => { s = String(s || '').trim().replace(/\s+/g, ' '); const m = s.match(/^(.*?)(\d+)\s*[x×]\s*(\d+)\s*(mm2|mm²|mm)?$/i); return m ? `${m[1]}${m[2]}x${m[3]} mm²` : s; };
// kode, nama, singkatan di peta, warna, kode di Excel (bila berbeda). Urutan ini dipakai di "Aset lain".
const JENIS = [
  ['jtm_tiang','Tiang','T','#14181f'],
  ['jtm_gardu','Gardu','GDU','#0b5fd0'],
  ['jtm_fco_jar','FCO HAR','FCO','#c62828'],
  ['jtm_fco_lat','FCO Lateral','FCOL','#c62828','jtm_fco_jar'],
  ['jtm_lbs','LBS','LBS','#c62828'],
  ['jtm_lbsm','LBS Motorized','LBSM','#c62828'],
  ['jtm_ds','DS','DS','#c62828'],
  ['jtm_recloser','Recloser','REC','#c62828'],
  ['jtm_penangkal_petir','Penangkal Petir','LA','#00695c'],
  ['jtm_gsw','GSW','GSW','#00695c'],
  ['jtm_fiohl','FIOHL','FI','#00695c'],
  ['jtm_pmcb','PMCB','PMCB','#c62828'],
  ['jtm_trafo','Trafo','TRF','#0b5fd0'],
  ['jtm_gh','GH','GH','#6b3fa0'],
  ['jtm_gi','GI','GI','#6b3fa0']
].map(([id, nama, kode, warna, excel = id]) => ({id, nama, kode, warna, excel}));
const BERGARDU = ['jtm_trafo','jtm_gardu']; // jenis yang punya kode gardu dan kapasitas
const BERJURUSAN = ['jtm_gardu'];           // jenis yang ditanya jumlah jurusannya
/* =========================================================== */

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const jenisOf = id => JENIS.find(j => j.id === id) || {id, nama: id, kode: '?', warna: '#555', excel: id};
// Di Excel kedua FCO berkode sama; yang bernama LATERAL dikenali sebagai FCO Lateral.
const jenisDari = (kode, nama) => kode === 'jtm_fco_jar' && /\blat(eral)?\b/i.test(nama) ? 'jtm_fco_lat' : kode;
const natural = (a, b) => String(a).localeCompare(String(b), 'id', {numeric: true});
const isGardu = j => BERGARDU.includes(j);

/* ---------- Ikon ---------- */
const IKON = {
  lokasi: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  satelit: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18c-5-5-5-13 0-18"/>',
  peta: '<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/>',
  sld: '<path d="M2 7h20M8 7v12h9M16 7v4"/><circle cx="16" cy="13.500" r="2.500"/><circle cx="19.500" cy="19" r="2"/>',
  tandai: '<path d="M12 21s7-6.500 7-12a7 7 0 1 0-14 0c0 5.500 7 12 7 12z"/><circle cx="12" cy="9" r="2.500"/>',
  batal: '<path d="M6 6l12 12M18 6L6 18"/>',
  balik: '<path d="M4 9a8 8 0 0 1 14-3l2 2M20 3v5h-5M20 15a8 8 0 0 1-14 3l-2-2M4 21v-5h5"/>',
  trafo: '<circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6"/>',
  // Simbol jenis aset (tombol depan dan pilihan Aset lain)
  jtm_tiang: '<path d="M12 3v18M5 7h14M8 7l4 4 4-4M8 21h8"/>',
  jtm_gardu: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M13 6l-3.500 6h5L11 18"/>',
  dua: '<path d="M7 3v18M17 3v18M3 7h18M7 11h10M4 21h6M14 21h6"/>',
  satu: '<path d="M12 3v18M5 7h14M8 11h8M9 21h6"/>',
  jtm_fco_jar: '<path d="M12 2v3M12 19v3M10 5h4M10 19h4"/><rect x="9.500" y="6" width="5" height="12" rx="1.500" transform="rotate(18 12 12)"/>',
  jtm_fco_lat: '<path d="M9 2v3M9 19v3M7 5h4M7 19h4M14 15h7M18 12l3 3-3 3"/><rect x="6.500" y="6" width="5" height="12" rx="1.500" transform="rotate(18 9 12)"/>',
  jtm_lbs: '<path d="M2 16h5M17 16h5M7 16l9-7"/><circle cx="7" cy="16" r="1.500"/><circle cx="17" cy="16" r="1.500"/>',
  jtm_lbsm: '<path d="M2 18h5M17 18h5M7 18l9-6"/><circle cx="7" cy="18" r="1.500"/><circle cx="17" cy="18" r="1.500"/><circle cx="17" cy="6" r="4"/><path d="M15.500 7.500V4.800l1.500 1.700 1.500-1.700v2.700"/>',
  jtm_ds: '<path d="M2 16h5M17 16h5M7 16l8-8M17 13v6"/><circle cx="7" cy="16" r="1.500"/>',
  jtm_recloser: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M16.500 12a4.500 4.500 0 1 1-1.300-3.200M16 5.500v3.500h-3.500"/>',
  jtm_penangkal_petir: '<path d="M13 2L5 13h6l-1 9 8-12h-6z"/>',
  jtm_gsw: '<path d="M2 5h20M12 5v9M6 14h12M8.500 17.500h7M11 21h2"/>',
  jtm_fiohl: '<path d="M2 4h20M12 4v4"/><circle cx="12" cy="14" r="6"/><path d="M12 11v3.500M12 17.500v.01"/>',
  jtm_pmcb: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 15h3l4-5M15 15h1"/><circle cx="11" cy="15" r="1"/>',
  jtm_trafo: '<circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6"/>',
  jtm_gh: '<path d="M3 21V10l9-6 9 6v11M3 21h18M9 21v-6h6v6M11 8l-1.500 2.500h3L11 13"/>',
  jtm_gi: '<path d="M2 21h20M4 21V11h7v10M13 21V5h7v16M6 14h3M6 17h3M15 8h3M15 11h3M15 14h3M15 17h3"/>',
  lain: '<rect x="3" y="3" width="7" height="7" rx="1.500"/><rect x="14" y="3" width="7" height="7" rx="1.500"/><rect x="3" y="14" width="7" height="7" rx="1.500"/><path d="M17.500 14v7M14 17.500h7"/>',
  data: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  ekspor: '<path d="M12 15V3M7 8l5-5 5 5M4 14v6h16v-6"/>',
  unduh: '<path d="M12 3v12M7 10l5 5 5-5M4 14v6h16v-6"/>',
  bagi: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.600 10.500l6.800-4M8.600 13.500l6.800 4"/>',
  turun: '<path d="M5 9l7 7 7-7"/>',
  naik: '<path d="M5 15l7-7 7 7"/>',
  kecil: '<path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/>',
  besar: '<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>',
  excel: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18"/>',
  rute: '<circle cx="6" cy="19" r="3"/><circle cx="18" cy="5" r="3"/><path d="M9 19h8.500a3.500 3.500 0 0 0 0-7h-11a3.500 3.500 0 0 1 0-7H15"/>'
};
const ikon = n => `<svg class="ik" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IKON[n]}</svg>`;
document.querySelectorAll('[data-ikon]').forEach(b => b.insertAdjacentHTML('afterbegin', ikon(b.dataset.ikon)));

/* ---------- Penyimpanan di HP ---------- */
let cfg = {ulp: '', penyulang: '', section: 1, layer: 1, tambahan: [], ulpBaru: [], tambahanUlp: {}, pUlp: {}, sectionMax: 0, ekspor: {}, base: 'osm', bersama: []};
try { Object.assign(cfg, JSON.parse(localStorage.getItem('cfg') || '{}')); } catch {}
const saveCfg = () => { try { localStorage.setItem('cfg', JSON.stringify(cfg)); } catch {} };
// Versi lama hanya untuk ULP Gunungsitoli: penyulang tambahan lama masuk ke sana.
if (cfg.tambahan.length) { const g = cfg.tambahanUlp['Gunungsitoli'] ||= []; cfg.tambahan.forEach(p => g.includes(p) || g.push(p)); cfg.tambahan = []; saveCfg(); }
if (!cfg.ulp && cfg.penyulang) { cfg.ulp = ulpDari(cfg.penyulang); saveCfg(); }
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

const unik = a => [...new Set(a)].filter(Boolean).sort(natural);
const ulpList = () => [...Object.keys(ULP), ...cfg.ulpBaru];
function ulpDari(p, cadangan = 'Gunungsitoli') { return Object.keys(ULP).find(u => ULP[u].includes(p)) || Object.keys(cfg.tambahanUlp).find(u => cfg.tambahanUlp[u].includes(p)) || cadangan; }
const ulpRec = r => r.ulp || ulpDari(r.penyulang);
const penyulangUlp = u => unik([...(ULP[u] || []), ...(cfg.tambahanUlp[u] || []), ...recs.filter(r => ulpRec(r) === u).map(r => r.penyulang)]);
const feeders = () => unik([...Object.values(ULP).flat(), ...Object.values(cfg.tambahanUlp).flat(), ...cfg.tambahan, ...recs.map(r => r.penyulang)]);
// Export selalu per ULP. Penanda "sudah diekspor" disimpan per ULP dan penyulang.
const ulpAda = () => [...new Set([...ulpList(), ...recs.map(ulpRec)])].filter(u => recs.some(r => ulpRec(r) === u));
const pilihUlpAda = u => { const a = ulpAda(); return a.includes(u) ? u : a.includes(cfg.ulp) ? cfg.ulp : a[0] || ''; };
const labelFile = (u, p) => `ULP ${u} ${p || 'semua penyulang'}`;
const untukEkspor = () => recs.filter(r => r.ubah > (cfg.ekspor[ulpRec(r) + '|' + r.penyulang] || cfg.ekspor[r.penyulang] || 0)).length;

/* ---------- Pesan ---------- */
let toastT;
// lama: berapa milidetik tampil (bawaan 4 detik, 8 detik bila ada tombol); tipis: latar semi transparan
function toast(msg, label, fn, lama, tipis) {
  const t = $('toast'); clearTimeout(toastT);
  if (t.matches(':popover-open')) t.hidePopover();
  t.classList.toggle('tipis', !!tipis);
  t.innerHTML = `<span>${esc(msg)}</span>` + (label ? `<button>${esc(label)}</button>` : '');
  if (label) t.querySelector('button').onclick = () => { t.hidePopover(); fn(); };
  ([...document.querySelectorAll('dialog[open]')].find(d => d.id === 'dForm') || document.querySelector('dialog[open]') || document.body).append(t); // di dalam dialog supaya tombolnya bisa ditekan
  t.showPopover(); toastT = setTimeout(() => t.matches(':popover-open') && t.hidePopover(), lama || (label ? 8000 : 4000));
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
    sat: L.tileLayer(ESRI + 'World_Imagery/MapServer/tile/{z}/{y}/{x}', {maxZoom: 20, maxNativeZoom: 17, crossOrigin: 'anonymous', attribution: 'Citra © Esri'})
  };
  // Hybrid: citra satelit ditambah nama jalan dan nama tempat
  layers.hyb = L.layerGroup([L.tileLayer(ESRI + 'World_Imagery/MapServer/tile/{z}/{y}/{x}', {maxZoom: 20, maxNativeZoom: 17, crossOrigin: 'anonymous', attribution: 'Citra dan label © Esri'}),
    ...['Reference/World_Transportation', 'Reference/World_Boundaries_and_Places'].map(n => L.tileLayer(ESRI + n + '/MapServer/tile/{z}/{y}/{x}', {maxZoom: 20, maxNativeZoom: 17, crossOrigin: 'anonymous'}))]);
  marks = L.layerGroup().addTo(map); labels = L.layerGroup().addTo(map);
  setBase(); map.on('moveend', () => { drawLabels(); if (memilih) tampilArea(); }); map.on('move', () => memilih && showLive()); map.on('dragstart', () => ikut = false);
  const far = () => $('map').classList.toggle('far', map.getZoom() < 17); map.on('zoomend', far); far();
  // Tinggi peta berubah saat panel bawah berganti (Tandai di peta, baris B, tiang bersama). Tanpa ini Leaflet
  // masih memakai ukuran lama, sehingga titik tengah peta bergeser dari tanda silang.
  new ResizeObserver(() => map.invalidateSize({pan: false})).observe($('map'));
  $('base').onclick = () => { cfg.base = BERIKUT[cfg.base] || 'osm'; saveCfg(); setBase(); };
  $('loc').onclick = () => pos ? (ikut = true, center()) : toast(gpsErr || 'Sedang mencari sinyal GPS…');
}
// Koordinat tepat di bawah tanda silang, diukur dari letak silang di layar (bukan titik tengah menurut Leaflet)
function titikSilang() {
  map.invalidateSize({pan: false});
  const m = $('map').getBoundingClientRect(), s = $('cross').getBoundingClientRect();
  if (!s.width) return map.getCenter();
  return map.containerPointToLatLng([s.left + s.width / 2 - m.left, s.top + s.height / 2 - m.top]);
}
// Tombol peta berganti urut: Peta jalan → Satelit → Hybrid → Peta jalan. Tulisan tombol = tampilan berikutnya.
const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/';
const BERIKUT = {osm: 'sat', sat: 'hyb', hyb: 'osm'}, NAMA_BASE = {osm: ['peta', 'Peta jalan'], sat: ['satelit', 'Satelit'], hyb: ['satelit', 'Hybrid']};
function setBase() {
  if (!layers[cfg.base]) cfg.base = 'osm';
  for (const k in layers) k === cfg.base ? layers[k].addTo(map) : layers[k].remove();
  const [i, t] = NAMA_BASE[BERIKUT[cfg.base]]; $('base').innerHTML = ikon(i) + t;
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
    const dim = r.penyulang !== cfg.penyulang || ulpRec(r) !== cfg.ulp ? .45 : 1, ll = [r.lat, r.lon], j = jenisOf(r.jenis);
    let m;
    if (r.jenis === 'jtm_tiang') m = L.circleMarker(ll, {radius: 8, color: '#14181f', weight: 3, fillColor: '#ffd21f', fillOpacity: dim, opacity: dim});
    else {
      const kode = r.tanpaKode ? j.kode + '?' : j.kode, warna = r.tanpaKode ? '#e65100' : j.warna; // gardu tanpa kode: oranye, "GDU?"
      const k = ll.join(), n = stack[k] = (stack[k] || 0) + 1, w = 16 + kode.length * 8;
      m = L.marker(ll, {opacity: dim, icon: L.divIcon({className: '', iconSize: [w, 22], iconAnchor: [w / 2, 10 + n * 24], html: `<div class="pin" style="background:${warna};height:22px">${esc(kode)}</div>`})});
    }
    m.on('click', () => showCard(r)).addTo(marks);
  }
  drawLabels();
}
function drawLabels() {
  labels.clearLayers();
  if (map.getZoom() < 18) return;
  const b = map.getBounds(), sudah = new Set();
  recs.filter(r => r.jenis === 'jtm_tiang' && b.contains([r.lat, r.lon])).slice(0, 150).forEach(r => {
    if (r.grup) { if (sudah.has(r.grup)) return; sudah.add(r.grup); } // tiang bersama: satu label berisi semua nomor, urut layer
    const nama = anggota(r).sort((a, c) => a.layer - c.layer).map(x => esc(x.nama)).join(' / ');
    L.tooltip({permanent: true, direction: 'bottom', offset: [0, 8], className: 'lbl'}).setLatLng([r.lat, r.lon]).setContent(nama + (r.kon.length ? ' · ' + esc(r.kon.join(', ')) : '')).addTo(labels);
  });
}

/* ---------- Kartu aset terpilih ---------- */
const CEPAT = ['jtm_gardu','jtm_fco_jar','jtm_lbs'];
const ringkas = r => [jenisOf(r.jenis).nama + (r.kat && r.kat !== KATEGORI_GARDU[0] ? ' ' + r.kat : ''), r.tanpaKode && (r.aktif ? 'tanpa kode, sudah aktif' : 'tanpa kode, belum aktif'), r.kon.join(', '), r.kap && r.kap + ' kVA', 'Section ' + r.section, r.grup && `Layer ${r.layer}, tiang bersama ${anggota(r).length} penyulang`, r.foto?.length && r.foto.length + ' foto'].filter(Boolean).join(' · ');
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
function nextName(p, u = cfg.ulp) { // nomor tiang berurutan per penyulang di tiap ULP
  const max = recs.reduce((m, r) => r.jenis === 'jtm_tiang' && r.penyulang === p && ulpRec(r) === u && r.nama.startsWith(p + '.') ? Math.max(m, parseInt(r.nama.slice(p.length + 1)) || 0) : m, 0);
  return `${p}.${String(max + 1).padStart(2, '0')}`;
}
function openForm(r, edit) {
  if (!cfg.penyulang && !r.penyulang) { openCtx(); return toast('Pilih penyulang dulu.'); }
  editing = !!edit;
  f = {id: '', ulp: cfg.ulp, penyulang: cfg.penyulang, section: cfg.section, layer: cfg.layer, jenis: 'jtm_tiang', kode: '', nama: '', kon: [], kap: '', jur: '', tgl: '', merk: '', vendor: '', seri: '', ket: '', foto: [], acc: null, hantar: cfg.hantar || '', ...structuredClone(r)};
  f.dua = !!f.dua || f.kon.length > 1; f.err = ''; f.detail = false; f.pindah = false;
  if (edit) f.ulp = ulpRec(r);
  f.ringkas = !edit && !!r.jenis; // jenis sudah dipilih lewat tombol: langsung ke pertanyaannya
  if (!edit && f.jenis === 'jtm_tiang') f.nama = nextName(f.penyulang, ulpRec(f));
  $('fDel').hidden = !edit; renderForm(); $('dForm').showModal(); $('fB').scrollTop = 0; saranNama(); muatContoh();
  if (!geser?.membuka) { const d = $('dForm'); d.classList.remove('muncul'); void d.offsetWidth; d.classList.add('muncul'); } // meluncur naik; saat digeser, isian mengikuti jari
}
/* Tombol konstruksi, dipakai di layar depan dan di isian aset. s = {kon: [..], dua} */
const konKurang = s => s.dua && s.kon.length < 2;
const konTombol = (s, tombol, daftar) => daftar.map(k => {
  const n = s.kon.filter(x => x === k).length;
  // 2P menunggu tiang kedua: tombol yang masih bisa dipilih berdenyut pelan
  // (yang sudah terpilih juga, karena 2 pole boleh berkonstruksi sama)
  return `<button ${tombol(k)} class="${[n && 'on', konKurang(s) && 'siapPilih'].filter(Boolean).join(' ')}" aria-pressed="${!!n}">${esc(k)}${n > 1 ? '×2' : ''}</button>`;
}).join('');
const duaTombol = (s, tombol) => `<button ${tombol('dua')} class="duaP${s.dua ? ' on' : ''}" aria-pressed="${!!s.dua}" aria-label="2P, tiang double pole">${ikon('dua')}2P</button>`;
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
const text = (key, label, attr = '') => `<label for="i_${key}">${label}</label><input id="i_${key}" data-i="${key}" value="${esc(f[key])}" autocomplete="off" ${attr}>${['nama','merk','vendor','ket'].includes(key) && f.jenis !== 'jtm_tiang' && !(key === 'nama' && f.tanpaKode) || ['merk','vendor','ket'].includes(key) ? recent(key) : ''}`; // nama sementara gardu tanpa kode tidak diberi saran nama gardu lain
// Judul isian mengikuti nama yang diketik
function judulForm() {
  const j = f.jenis && jenisOf(f.jenis), nama = f.nama.trim() || (isGardu(f.jenis) && f.kode.trim());
  return editing ? 'Ubah ' + (nama || j.nama) : !j ? 'Pilih jenis aset' : nama || j.nama + (isGardu(f.jenis) ? '' : ' baru'); // "Gardu baru" bisa disangka gardu yang belum bernomor
}
// Pilihan ULP lalu penyulang, untuk memindahkan aset
const pilihTujuan = (u, p, awal) => `<p><small>Pilih ULP</small></p>${grid(awal + 'U', ulpList(), u, 3)}<p><small>Lalu penyulang di ULP ${esc(u)}</small></p>${penyulangUlp(u).length ? grid(awal + 'P', penyulangUlp(u), p, 3) : '<p>Belum ada penyulang di ULP ini. Tambahkan dulu lewat Lokasi kerja.</p>'}`;
const withCur = (list, cur) => cur && !list.map(String).includes(String(cur)) ? [...list, cur] : list;
// Section 1-9, bisa ditambah tanpa batas lewat tombol +
const daftarSection = cur => Array.from({length: Math.max(SECTION.length, cfg.sectionMax || 0, +cur || 0)}, (_, i) => i + 1);
const gridSection = cur => grid('section', daftarSection(cur), cur, 5).replace(/<\/div>$/, '<button data-k="tambahS" class="plus" aria-label="Tambah section">+</button></div>');
function tambahSection(cur) { cfg.sectionMax = Math.max(daftarSection(cfg.section).length, daftarSection(cur).length) + 1; saveCfg(); return cfg.sectionMax; }

/* Gardu tanpa kode (belum bernomor): nama sementara "FK.03 TANPA KODE 01", nomor berlanjut per penyulang di tiap ULP */
const KATEGORI_GARDU = ['Eksisting', 'Sisip', 'Ompong']; // Sisip = gardu baru yang ditambahkan belakangan; Ompong = gardu lama tanpa trafo / tidak aktif
const TANPA_KODE = 'TANPA KODE';
const polaTanpaKode = p => new RegExp('^' + p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' ' + TANPA_KODE + ' (\\d+)$');
function namaTanpaKode(p, u) {
  const re = polaTanpaKode(p), max = recs.reduce((m, r) => { const x = ulpRec(r) === u && r.penyulang === p && String(r.nama).match(re); return x ? Math.max(m, +x[1]) : m; }, 0);
  return `${p} ${TANPA_KODE} ${String(max + 1).padStart(2, '0')}`;
}
// Petunjuk lokasi awal dari alamat GPS (jalan, desa); diisi langsung ke kotaknya supaya ketikan tidak terganggu
function isiPetunjuk() {
  if (f.petunjuk || typeof alamatTitik !== 'function') return;
  const g = f; alamatTitik({lat: f.lat, lon: f.lon}).then(a => {
    const t = a && [a.jalan, a.desa].filter(Boolean).join(', '); if (!t || f !== g || !g.tanpaKode || g.petunjuk) return;
    g.petunjuk = t; const i = $('i_petunjuk'); if (i && !i.value) i.value = t; simpanDraf();
  }).catch(() => {});
}
const pilihan = (key, opsi, cur, cols) => `<div class="g" style="--c:${cols}">${opsi.map(([v, t]) => `<button data-k="${key}" data-v="${esc(v)}" class="${String(cur) === v ? 'on' : ''}" aria-pressed="${String(cur) === v}">${esc(t)}</button>`).join('')}</div>`;
function renderForm() {
  const tiang = f.jenis === 'jtm_tiang', gardu = isGardu(f.jenis), j = f.jenis && jenisOf(f.jenis), gd = f.jenis === 'jtm_gardu', tk = gd && !!f.tanpaKode;
  $('fT').textContent = judulForm();
  const kon = `<h3>Konstruksi tiang${gardu ? ' penyangga' : ''} <small>${konKurang(f) ? 'pilih tiang kedua' : esc(f.kon.join(', '))}</small></h3><div class="kongrid">${konHTML(f, k => `data-k="kon" data-v="${esc(k)}"`)}</div>`;
  const lewat = f.acc > 15 ? `<br><span class="warn">Akurasi rendah, coba perbarui GPS</span>` : '';
  $('fB').innerHTML = `
  <div class="pos"><div>${f.lat.toFixed(7)}, ${f.lon.toFixed(7)}<br><small>${f.menumpang ? 'Titik sama dengan ' + esc(f.menumpang) : f.acc != null ? 'Akurasi GPS ±' + Math.round(f.acc) + ' m' : 'Titik dari peta atau file'}</small>${lewat}</div><button data-k="gps">${f.menumpang ? 'Pakai GPS' : 'Perbarui GPS'}</button></div>
  ${f.ringkas ? '<div class="chips"><button data-k="ganti">Ganti jenis aset</button></div>' : `<h3>Jenis aset</h3><div class="g jenis">${JENIS.map(x => `<button data-k="jenis" data-v="${x.id}" class="${x.id === f.jenis ? 'on' : ''}" aria-pressed="${x.id === f.jenis}">${IKON[x.id] ? ikon(x.id) : ''}${x.nama}</button>`).join('')}</div>`}
  ${editing ? `<h3>Penyulang <small>ULP ${esc(f.ulp)} · ${esc(f.penyulang || 'belum dipilih')}</small></h3>${f.pindah ? pilihTujuan(f.ulp, f.penyulang, 'f') : '<div class="chips"><button data-k="pindah">Pindah penyulang</button></div>'}` : ''}
  ${!j ? '' : `
  ${gd ? `<h3>Kategori gardu</h3>${pilihan('kat', KATEGORI_GARDU.map(k => [k, 'Gardu ' + k]), f.kat || KATEGORI_GARDU[0], 3)}<h3>Kode gardu</h3>${pilihan('tk', [['0', 'Sudah ada kode'], ['1', 'Tanpa kode']], tk ? '1' : '0', 2)}` : ''}
  ${tk ? text('nama', 'Nama sementara <small>otomatis, boleh diubah</small>') + `<h3>Status</h3>${pilihan('aktif', [['1', 'Sudah aktif'], ['0', 'Belum aktif']], f.aktif ? '1' : '0', 2)}` : ''}
  ${gardu && !tk ? text('kode', 'Kode gardu <small>contoh GS 167, boleh ditulis lain</small>', 'autocapitalize="characters" placeholder="GS 167"') : ''}${gardu ? `<h3>Kapasitas trafo <small>(kVA)</small></h3>${grid('kap', withCur(KAPASITAS, f.kap), f.kap, 5)}` : ''}${f.jenis === 'jtm_gardu' ? `<h3>Tiang gardu</h3><div class="g ikonTeks" style="--c:2"><button data-k="pole" data-v="1" class="${f.dua ? '' : 'on'}" aria-pressed="${!f.dua}">${ikon('satu')}1 pole</button><button data-k="pole" data-v="2" class="${f.dua ? 'on' : ''}" aria-pressed="${!!f.dua}">${ikon('dua')}2 pole</button></div>` : ''}${BERJURUSAN.includes(f.jenis) ? `<h3>Jumlah jurusan</h3>${grid('jur', Array.from({length: Math.max(JURUSAN.length, +f.jur || 0, f.jurMax || 0)}, (_, i) => i + 1), f.jur, 4).replace(/<\/div>$/, '<button data-k="tambahJ" class="plus" aria-label="Tambah pilihan jurusan">+</button></div>')}` : ''}
  ${tk ? '<h3>Informasi tambahan</h3>' + text('vendor', 'Vendor') + text('petunjuk', 'Petunjuk lokasi <small>terisi dari alamat GPS, tambahkan patokan</small>', 'placeholder="contoh: depan gereja, sebelah kios"') + text('lvc', 'Nomor seri LVC', 'autocapitalize="characters"') + text('ket', 'Keterangan tambahan') : ''}
  ${!tiang && !gardu ? text('nama', 'Nama', `placeholder="${esc(contohNama())}"`) : ''}
  ${SAKLAR.includes(f.jenis) ? `<h3>Status ${esc(j.nama)}</h3>${pilihan('nonc', [['NC', 'NC (masuk)'], ['NO', 'NO (lepas)']], f.nonc || 'NC', 2)}` : ''}
  ${kon}
  ${fotoForm()}
  <h3>Section</h3>${gridSection(f.section)}
  <h3>Layer</h3>${grid('layer', withCur(LAYER, f.layer), f.layer, 6)}
  <details ${f.detail ? 'open' : ''}><summary>Detail lain (merk, nomor seri, keterangan)</summary>
  ${tiang ? text('nama', 'Nama tiang <small>nomor otomatis, boleh diubah</small>') : gardu && !tk ? text('nama', 'Nama <small>kosongkan bila sama dengan kode gardu</small>') : ''}
  ${text('hantar', 'Penghantar <small>contoh 3x150 mm², terisi dari Lokasi kerja</small>')}${text('lateral', 'Nama lateral <small>hanya di titik pertama cabang, contoh Lat. Somi</small>')}
  ${text('merk', 'Merk')}${tk ? '' : text('vendor', 'Vendor')}${text('seri', 'Nomor seri')}${gd && !tk ? text('lvc', 'Nomor seri LVC', 'autocapitalize="characters"') : ''}${text('tgl', 'Tanggal operasi', 'type="date"')}${tk ? '' : text('ket', 'Keterangan')}</details>`}
  ${f.err ? `<p class="err" role="alert">${esc(f.err)}</p>` : ''}`;
  $('fB').querySelector('details')?.addEventListener('toggle', e => f.detail = e.target.open);
  isiThumb($('fB')); simpanDraf();
  $('fSave').disabled = $('fFoto').disabled = !j;
  $('fTanpa').hidden = editing; // saat mengubah, foto lama tetap ada
}
// "gs36" menjadi "GS 036". Ketikan yang tidak berpola 2 huruf + angka dibiarkan seperti yang diketik.
function formatKode(s, done) {
  const m = s.trim().match(/^([a-z]{2})[\s.\-]*(\d{1,3})$/i);
  if (!m) return done ? s.trim().replace(/\s+/g, ' ') : s;
  return `${m[1].toUpperCase()} ${done ? m[2].padStart(3, '0') : m[2]}`;
}
$('fB').addEventListener('click', e => {
  const b = e.target.closest('button[data-k]'); if (!b) return;
  const {k, v} = b.dataset;
  if (k === 'ganti') { f.ringkas = false; return renderForm(); }
  if (k === 'pindah') { f.pindah = true; return renderForm(); }
  f.dirty = true;
  if (k === 'jenis') {
    if (f.namaAuto || f.nama === nextName(f.penyulang, ulpRec(f))) { f.nama = ''; f.namaAuto = false; }
    if (f.tanpaKode && v !== 'jtm_gardu') { f.tanpaKode = false; if (polaTanpaKode(f.penyulang).test(f.nama)) f.nama = ''; }
    f.jenis = v;
    if (v === 'jtm_tiang' && !f.nama) f.nama = nextName(f.penyulang, ulpRec(f));
  }
  else if (k === 'kon') tekanKon(f, v);
  else if (k === 'tk') {
    if (v === '1' && !f.tanpaKode) {
      f.tanpaKode = true; f.aktif ??= false; f.kodeLama = f.kode; f.kode = '';
      if (!f.nama || f.nama === f.kodeLama) f.nama = namaTanpaKode(f.penyulang, ulpRec(f));
      isiPetunjuk();
    } else if (v === '0' && f.tanpaKode) { // sudah dapat kode resmi: nama sementara dicatat di keterangan saat disimpan
      f.tanpaKode = false; f.kode = f.kodeLama || '';
      if (polaTanpaKode(f.penyulang).test(f.nama)) { if (editing) f.namaDulu = f.nama; f.nama = ''; }
    }
  }
  else if (k === 'aktif') f.aktif = v === '1';
  else if (k === 'pole') { if (f.dua !== (v === '2')) tekanKon(f, 'dua'); } // 2 pole = 2P: konstruksi tiang kedua dipilih di bawah
  else if (k === 'gps') {
    if (!gpsFresh()) return toast(gpsErr || 'Sinyal GPS belum didapat.');
    Object.assign(f, {lat: +pos.lat.toFixed(7), lon: +pos.lon.toFixed(7), acc: pos.acc, menumpang: ''});
  }
  else if (k === 'fU') { f.ulp = v; if (!penyulangUlp(v).includes(f.penyulang)) f.penyulang = ''; }
  else if (k === 'fP') { // nomor tiang menyesuaikan penyulang baru
    if (f.jenis === 'jtm_tiang' && v !== f.penyulang && (!f.nama || f.nama.startsWith((f.penyulangAsal ||= f.penyulang) + '.') || /^[A-Z]+\.\d+\.\d+$/.test(f.nama))) f.nama = nextName(v, f.ulp);
    if (f.tanpaKode && v !== f.penyulang && polaTanpaKode(f.penyulang).test(f.nama)) f.nama = namaTanpaKode(v, f.ulp);
    f.penyulang = v;
  }
  else if (k === 'tambahS') f.section = tambahSection(f.section);
  else if (k === 'tambahJ') f.jur = f.jurMax = Math.max(JURUSAN.length, +f.jur || 0, f.jurMax || 0) + 1;
  else if (['section', 'layer'].includes(k)) f[k] = +v;
  else if (['kap', 'jur'].includes(k)) f[k] = String(f[k]) === v ? '' : +v; // ketuk lagi untuk mengosongkan
  else { f[k] = v; if (k === 'nama') f.namaAuto = false; }
  f.err = ''; renderForm();
  if (k === 'jenis' || k === 'gps') { saranNama(); muatContoh(); }
  if (k === 'jenis') ajakGulir();
});
// Setelah jenis aset dipilih: panah berkedip menandakan masih ada isian di bawah. Hilang saat digulir atau diketuk.
function ajakGulir() {
  const db = $('fB'), p = $('gulirBawah');
  const sisa = () => db.scrollHeight - db.clientHeight - db.scrollTop;
  if (sisa() < 40) return p.hidden = true;
  p.style.bottom = $('dForm').querySelector('.df').offsetHeight + 10 + 'px';
  p.hidden = false;
  const awal = db.scrollTop;
  db.onscroll = () => { if (Math.abs(db.scrollTop - awal) > 60 || sisa() < 40) { p.hidden = true; db.onscroll = null; } };
}
$('gulirBawah').onclick = () => { const db = $('fB'); db.scrollBy({top: db.clientHeight * .7, behavior: 'smooth'}); $('gulirBawah').hidden = true; };
$('dForm').addEventListener('close', () => $('gulirBawah').hidden = true);
$('fB').addEventListener('input', e => {
  const k = e.target.dataset.i; if (!k) return;
  if (k === 'kode') { const x = formatKode(e.target.value); if (x !== e.target.value) e.target.value = x; }
  f[k] = e.target.value; f.dirty = true; if (k === 'nama') f.namaAuto = false; $('fT').textContent = judulForm(); simpanDraf();
});
$('fB').addEventListener('change', e => { if (e.target.dataset.i === 'kode') e.target.value = f.kode = formatKode(f.kode, true); });

const gagalIsi = m => { f.err = m; renderForm(); $('fB').scrollTop = 1e6; return false; };
function isianBenar() {
  const gardu = isGardu(f.jenis), fail = gagalIsi;
  if (!f.penyulang) return fail('Pilih penyulang tujuan dulu.');
  if (gardu) f.kode = formatKode(f.kode, true);
  f.nama = f.nama.trim();
  f.kon = f.kon.filter(Boolean);
  if (konKurang(f)) return fail('2P aktif: pilih konstruksi tiang kedua, atau ketuk 2P untuk membatalkan.');
  if (f.jenis === 'jtm_tiang' && !f.kon.length) return fail('Pilih konstruksi tiang dulu.');
  if (gardu && !f.nama) f.nama = f.kode;
  if (!f.nama) return fail(gardu ? 'Isi kode gardu. Bila gardu belum berkode, isi Nama di Detail lain.' : 'Isi nama aset dulu.');
  if (f.jenis === 'jtm_tiang' && recs.some(r => r.id !== f.id && r.jenis === f.jenis && r.penyulang === f.penyulang && ulpRec(r) === ulpRec(f) && r.nama === f.nama)) return fail(`Nama ${f.nama} sudah dipakai. Ganti nomornya di Detail lain.`);
  return true;
}
async function simpanForm(foto) { // foto: janji berisi gambar, atau kosong
  foto?.catch(() => {});
  const fail = gagalIsi, {dua, err, detail, menumpang, dirty, namaAuto, ringkas: _, pindah: __, penyulangAsal: ___, kodeLama, namaDulu, jurMax, ...r} = f;
  // Sisa isian dari jenis lain tidak ikut tersimpan.
  if (!isGardu(r.jenis) && !editing) r.kode = r.kap = '';
  if (r.jenis !== 'jtm_gardu') for (const k of ['kat', 'tanpaKode', 'aktif', 'petunjuk', 'lvc']) delete r[k];
  r.hantar = rapiHantar(r.hantar); r.lateral = String(r.lateral || '').trim(); if (!r.lateral) delete r.lateral;
  if (SAKLAR.includes(r.jenis)) r.nonc ||= 'NC'; else delete r.nonc;
  if (!r.tanpaKode) { delete r.tanpaKode; delete r.aktif; }
  if (namaDulu) r.ket = [r.ket, 'Dulu ' + namaDulu].filter(Boolean).join(' · '); // gardu yang baru dapat kode: nama sementaranya tetap tercatat
  if (!BERJURUSAN.includes(r.jenis) && !editing) r.jur = '';
  const asal = editing && recs.find(x => x.id === r.id);
  if (asal && (asal.penyulang !== r.penyulang || ulpRec(asal) !== ulpRec(r))) lepasSambungan(r); // pindah penyulang
  const now = Date.now();
  r.id ||= crypto.randomUUID(); r.buat ||= now; r.ubah = now;
  $('fSave').disabled = $('fFoto').disabled = true;
  // Tiang bersama: tiang baru tercatat juga untuk penyulang lain; tiang lama yang diubah: letak, konstruksi, dan foto ikut sama
  const lain = !editing ? salinBersama(r) : r.grup ? recs.filter(x => x.grup === r.grup && x.id !== r.id).map(x => ({...x, lat: r.lat, lon: r.lon, acc: r.acc, kon: [...r.kon], foto: [...r.foto], ubah: now})) : [];
  try { await dbDo(s => { [r, ...lain].forEach(x => s.put(x)); }); } catch (e) { return fail('Gagal menyimpan di HP: ' + (e?.message || e)); }
  kunci = Date.now() + 1000; navigator.vibrate?.(60); // ketukan ganda tidak tembus ke tombol di layar depan
  for (const x of [r, ...lain]) { const i = recs.findIndex(y => y.id === x.id); i < 0 ? recs.push(x) : recs[i] = x; }
  if (r.jenis === 'jtm_tiang' && !editing) { cfg.section = r.section; cfg.layer = r.layer; saveCfg(); }
  if (!editing) ulangCepat(r.kon);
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
  if (file && f && isianBenar()) simpanForm(fotoDariFile(file));
};
// Waktu dan koordinat GPS saat foto diambil, ditempel ke gambarnya (blob.info) lalu disimpan bersama foto.
const infoSekarang = () => ({t: Date.now(), ...(gpsFresh() && {lat: +pos.lat.toFixed(7), lon: +pos.lon.toFixed(7), acc: Math.round(pos.acc)})});
// Foto dari kamera bawaan HP: pakai lokasi dan waktu yang ditulis kamera di file bila ada.
async function fotoDariFile(file) {
  const e = exifJpg(new Uint8Array(await file.slice(0, 256 * 1024).arrayBuffer())) || {}, kini = infoSekarang();
  const info = Number.isFinite(e.lat) && Number.isFinite(e.lon) && (e.lat || e.lon) ? {t: e.t || kini.t, lat: +e.lat.toFixed(7), lon: +e.lon.toFixed(7)} : {...kini, t: e.t || (Date.now() - file.lastModified < 600000 ? file.lastModified : kini.t)};
  const {blob} = await kecilkan(file, SISI_SIMPAN, MUTU_SIMPAN);
  return Object.assign(blob, {info});
}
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
const KON_AWAL_B = 'B1';      // pilihan awal selama baris B terbuka
// Setelah menyimpan: tiang B membiarkan baris B terbuka (pilihan B1); selain itu baris B ditutup dan kembali ke C1.
function ulangCepat(kon) { if (bukaB && !kon.some(k => k[0] === 'B')) bukaB = false; cepat = {kon: [bukaB ? KON_AWAL_B : KON_AWAL], dua: false}; }
const JARAK_TIANG = 15;       // meter; "Aset lain" menempel ke tiang terdekat dalam jarak ini
let cepat = {kon: [KON_AWAL], dua: false}, memilih = false, terakhir = '', kunci = 0, bukaB = false;

// Titik yang akan disimpan: tengah peta saat memilih di peta, selain itu GPS terbaru.
function titik() {
  if (memilih) { const c = titikSilang(); return {lat: +c.lat.toFixed(7), lon: +c.lng.toFixed(7), acc: null}; }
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
  $('konpad').innerHTML = '<button data-c="gardu" class="trafo">' + ikon('jtm_gardu') + 'Gardu</button>' +
    `<button data-c="panah" class="${bukaB ? 'on' : ''}" aria-expanded="${bukaB}" aria-controls="konB" aria-label="${bukaB ? 'Sembunyikan' : 'Tampilkan'} B1 sampai B11">B${ikon(bukaB ? 'turun' : 'naik')}</button>` +
    konTombol(cepat, t, KONSTRUKSI.filter(k => k[0] !== 'B')) + duaTombol(cepat, t);
  $('konB').innerHTML = konTombol(cepat, t, KONSTRUKSI.filter(k => k[0] === 'B'));
  if ($('konB').hidden === bukaB) { // buka dan tutup baris B dengan gerakan
    $('konB').classList.remove('masuk'); $('konB').hidden = !bukaB;
    if (bukaB) { void $('konB').offsetWidth; $('konB').classList.add('masuk'); }
  }
  const kon = cepat.kon.join(', ') + (konKurang(cepat) ? ' + …' : '');
  document.querySelectorAll('[data-kon]').forEach(e => e.textContent = kon);
  const r = recs.find(x => x.id === terakhir);
  $('akhir').classList.toggle('kosong', !r);
  const bs = cfg.bersama || []; // penanda tiang bersama di atas koordinat, urut layer (1 = paling atas)
  $('bersama').hidden = !bs.length || !cfg.penyulang;
  $('bersama').innerHTML = bs.length ? '<span>Tiang bersama</span>' + [{p: cfg.penyulang, l: cfg.layer}, ...bs].sort((a, b) => a.l - b.l).map(b => `<b>L${b.l} ${esc(b.p)}</b>`).join('') : '';
  const nb = anggota(r).length - 1;
  $('akhirTeks').textContent = r ? [r.nama + (nb > 0 ? ` +${nb} penyulang` : ''), r.jenis === 'jtm_tiang' ? '' : jenisOf(r.jenis).nama, r.kon.join(', '), r.foto?.length ? r.foto.length + ' foto' : ''].filter(Boolean).join(' · ') : 'Belum ada yang disimpan';
}
document.addEventListener('click', e => {
  const k = e.target.closest('[data-c]')?.dataset.c; if (!k) return;
  if (k === 'gardu') return asetLain('jtm_gardu');
  if (k === 'panah') { // baris B terbuka: B1 langsung terpilih; tertutup: kembali ke C1
    bukaB = !bukaB;
    if (!cepat.dua) cepat = {kon: [bukaB ? KON_AWAL_B : KON_AWAL], dua: false}; // 2P yang sedang dipilih tidak diganggu
    return renderCepat();
  }
  tekanKon(cepat, k); renderCepat();
});
const konSiap = () => !konKurang(cepat) || (toast('2P aktif: pilih konstruksi tiang kedua dulu.'), false);

// Titik langsung masuk daftar dan penyimpanan; foto (bila ada) menyusul.
function simpanCepat(t, foto) {
  if (Date.now() < kunci) return; // ketukan ganda
  kunci = Date.now() + 1000;
  const now = Date.now(), r = {id: crypto.randomUUID(), ulp: cfg.ulp, penyulang: cfg.penyulang, section: cfg.section, layer: cfg.layer, jenis: 'jtm_tiang', kode: '', nama: nextName(cfg.penyulang), kon: [...cepat.kon], kap: '', jur: '', tgl: '', merk: '', vendor: '', seri: '', ket: '', foto: [], lat: t.lat, lon: t.lon, acc: t.acc, buat: now, ubah: now, hantar: cfg.hantar || ''};
  const lain = salinBersama(r);
  recs.push(r, ...lain); terakhir = r.id; ulangCepat(r.kon);
  $('card').hidden = true; refresh(); navigator.vibrate?.(60);
  $('akhir').classList.remove('baru'); void $('akhir').offsetWidth; $('akhir').classList.add('baru');
  const tulis = dbDo(s => { [r, ...lain].forEach(x => s.put(x)); }).catch(e => {
    recs = recs.filter(x => x !== r && !lain.includes(x)); refresh();
    toast(`${r.nama} GAGAL disimpan: ${e?.message || e}`); throw e;
  });
  if (foto) pasangFoto(r, tulis.then(() => foto));
  else tulis.catch(() => {});
}
async function lampirkan(id, blob) {
  const fid = crypto.randomUUID(), info = blob.info || {t: Date.now()};
  await dbDo(s => s.put({id: fid, blob, ...info}), 'foto');
  const r = recs.find(x => x.id === id); if (!r) return;
  siapkanAlamat(fid, Number.isFinite(info.lat) ? info : r); // selagi ada sinyal, supaya cap foto lengkap walau nanti tanpa sinyal
  const semua = anggota(r); // tiang bersama: satu foto untuk semua penyulang di tiang itu
  for (const x of semua) {
    x.foto = [...(x.foto || []), fid]; x.ubah = Date.now();
    if (f?.id === x.id) { f.foto.push(fid); renderForm(); } // sedang diubah: jangan sampai fotonya tertimpa
  }
  await dbDo(s => { semua.forEach(x => s.put(x)); }); renderCepat();
}
/* ---------- Tiang bersama: satu tiang dipakai beberapa penyulang ----------
   cfg.bersama = [{u, p, s, l}]: penyulang lain di tiang yang sama (ULP, penyulang, section, layer).
   Ikut terus sampai dilepas, dan dilepas otomatis di hari baru. Tiap penyulang mendapat baris dan nomor tiang sendiri;
   baris-baris satu tiang ditandai dengan grup yang sama. */
const anggota = r => r?.grup ? recs.filter(x => x.grup === r.grup) : r ? [r] : [];
function salinBersama(r) {
  const ls = (cfg.bersama || []).filter(b => b.p !== r.penyulang || b.u !== ulpRec(r));
  r.dari ??= dariOtomatis(r); // sambung dari titik sebelumnya (untuk garis di Peta aset), semua jenis aset
  if (r.jenis !== 'jtm_tiang' || !ls.length) return [];
  r.grup = crypto.randomUUID();
  return ls.map(b => { const x = {...r, id: crypto.randomUUID(), ulp: b.u, penyulang: b.p, section: b.s, layer: b.l, nama: nextName(b.p, b.u), kon: [...r.kon], foto: [...r.foto]}; x.dari = dariOtomatis(x); return x; });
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
  const [d, tiang] = recs.filter(r => r.jenis === 'jtm_tiang' && r.penyulang === cfg.penyulang && ulpRec(r) === cfg.ulp).map(r => [meter(t, r), r]).reduce((m, x) => x[0] < m[0] ? x : m, [Infinity]);
  $('card').hidden = true;
  const pilihan = {kon: [...cepat.kon], dua: cepat.dua}, diubah = cepat.dua || cepat.kon[0] !== KON_AWAL; // pilihan petugas menang atas konstruksi tiang terdekat
  if (d <= JARAK_TIANG) openForm({lat: tiang.lat, lon: tiang.lon, acc: tiang.acc, section: tiang.section, layer: tiang.layer, ...(diubah ? pilihan : {kon: [...tiang.kon]}), jenis, menumpang: tiang.nama});
  else openForm({...t, ...pilihan, jenis});
}
/* Geser panel bawah ke atas: isian Aset lain ikut naik mengikuti jari.
   Dilepas setelah naik lebih dari 40% (atau dikibas ke atas) = terbuka; selain itu turun lagi dan batal. */
let geser = null, tahanKlik = 0;
document.querySelector('footer').addEventListener('pointerdown', e => { if (e.isPrimary && !$('dForm').open) geser = {x: e.clientX, y: e.clientY, id: e.pointerId}; });
document.querySelector('footer').addEventListener('click', e => { if (Date.now() < tahanKlik) { e.stopPropagation(); e.preventDefault(); } }, true); // jari yang menggeser tidak ikut menekan tombol
document.addEventListener('pointermove', e => {
  const g = geser; if (!g || e.pointerId !== g.id) return;
  const dy = g.y - e.clientY, d = $('dForm');
  if (!g.buka) {
    if (Math.abs(e.clientX - g.x) > 24 && Math.abs(e.clientX - g.x) > dy) { geser = null; return; } // gerakan menyamping
    if (dy < 14) return;
    tahanKlik = Date.now() + 800; g.membuka = true; asetLain('');
    if (!d.open) { geser = null; return; } // GPS belum siap dsb.: pesannya sudah tampil
    g.buka = true; g.h = d.offsetHeight;
  }
  g.off = Math.max(0, g.h - dy);
  if (g.lt != null) g.v = (e.clientY - g.ly) / Math.max(1, e.timeStamp - g.lt); // kecepatan, negatif = ke atas
  g.ly = e.clientY; g.lt = e.timeStamp;
  d.style.transform = `translateY(${g.off}px)`; d.style.setProperty('--tarik', (1 - g.off / g.h).toFixed(3));
});
function lepasGeser(e) {
  const g = geser; if (!g || e.pointerId !== g.id) return; geser = null; if (!g.buka) return;
  const jadi = e.type === 'pointerup' && (g.off < g.h * .6 || g.v < -.4) && !(g.v > .4);
  if (jadi) luncur($('dForm'), 0); else { if (f) f.dirty = false; turunkan($('dForm')); }
}
document.addEventListener('pointerup', lepasGeser); document.addEventListener('pointercancel', lepasGeser);
// Isian bergerak ke posisi y (0 = terbuka penuh), lalu fn dijalankan
function luncur(d, y, fn) {
  d.classList.remove('muncul'); d.classList.add('lepas');
  d.style.transform = `translateY(${y}px)`; d.style.setProperty('--tarik', y ? 0 : 1);
  setTimeout(() => { d.classList.remove('lepas'); fn?.(); d.style.transform = ''; d.style.removeProperty('--tarik'); }, 230);
}
// Menutup isian dengan gerakan turun (tombol Tutup dan geser ke bawah)
const turunkan = d => d.open && luncur(d, d.offsetHeight, () => d.open && d.close());
$('dForm').querySelector('[data-close]').onclick = () => turunkan($('dForm'));
$('dForm').addEventListener('animationend', e => e.target === $('dForm') && $('dForm').classList.remove('muncul'));
/* Geser isian ke bawah = Tutup. Dari isi yang bergulir, hanya bila sudah di paling atas. */
{
  const d = $('dForm'); let t = null;
  d.addEventListener('touchstart', e => {
    t = null;
    if (e.touches.length > 1 || e.target.closest('#kamForm.besar, input, .thumbs')) return; // cubit, ketik, dan geser foto tidak dihitung
    const db = e.target.closest('.db');
    t = {x: e.touches[0].clientX, y: e.touches[0].clientY, db, top: !db || db.scrollTop <= 0, tarik: false};
  }, {passive: true});
  d.addEventListener('touchmove', e => {
    if (!t || e.touches.length > 1) { t = null; return; }
    const dy = e.touches[0].clientY - t.y, dx = e.touches[0].clientX - t.x;
    if (!t.tarik) {
      if (!t.top || dy < 10 || Math.abs(dx) > dy) { if (dy < -10 || Math.abs(dx) > 20) t = null; return; } // gulir ke bawah daftar seperti biasa
      t.tarik = true; t.h = d.offsetHeight; t.y = e.touches[0].clientY; d.classList.remove('muncul');
    }
    e.preventDefault();
    const off = Math.max(0, e.touches[0].clientY - t.y);
    if (t.lt != null) t.v = (e.touches[0].clientY - t.ly) / Math.max(1, e.timeStamp - t.lt);
    t.ly = e.touches[0].clientY; t.lt = e.timeStamp; t.off = off;
    d.style.transform = `translateY(${off}px)`; d.style.setProperty('--tarik', (1 - off / t.h).toFixed(3));
  }, {passive: false});
  const selesai = () => {
    const g = t; t = null; if (!g?.tarik) return;
    if (g.off > g.h * .3 || g.v > .4) turunkan(d); else luncur(d, 0);
  };
  d.addEventListener('touchend', selesai); d.addEventListener('touchcancel', selesai);
}
$('akhirUbah').onclick = () => { const r = recs.find(x => x.id === terakhir); if (r) openForm(r, true); };
$('akhirHapus').onclick = () => { const r = recs.find(x => x.id === terakhir), g = anggota(r); if (g.length > 1) hapusBanyak(g); else if (r) hapus(r); }; // tiang bersama terhapus untuk semua penyulangnya
$('bersama').onclick = () => { openCtx(); $('hBersama')?.scrollIntoView(); };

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
function pasangAliran(s) {
  const baru = s && s !== aliran; aliran = s;
  for (const v of [$('video'), $('videoForm')]) { if (v.srcObject !== s) v.srcObject = s; if (s) v.play().catch(() => {}); }
  if (baru) setTimeout(() => { aturZoom(cfg.kamBesar || $('kamForm').classList.contains('besar') ? zoom : 1); ukuranKamera(); }); // kamera baru dinyalakan: pasang lagi zoom-nya
}
async function aturKamera(paksa) { // paksa: dipicu tombol, boleh memunculkan permintaan izin
  $('kamBox').hidden = kamTolak || memilih || !cfg.penyulang; $('kamForm').hidden = kamTolak; ukuranKamera();
  $('kamBalik').hidden = $('kamBox').hidden; $('kamBalikF').hidden = kamTolak;
  const mati = () => ['kamBox', 'kamForm'].forEach(i => $(i).classList.toggle('mati', !aliran));
  if (!kameraPerlu()) { aliran?.getTracks().forEach(t => t.stop()); pasangAliran(null); }
  else if (!aliran?.active && !membuka) {
    membuka = true;
    try {
      if (!paksa && !(await bolehOtomatis('camera', 'kamera'))) { membuka = false; return mati(); }
      if (!paksa) catatIzin('kamera', 'diminta');
      const s = await navigator.mediaDevices.getUserMedia({audio: false, video: {facingMode: {ideal: cfg.kamDepan ? 'user' : 'environment'}, width: {ideal: 1920}, height: {ideal: 1440}}});
      if (cfg.izin.kamera !== 'ok') { cfg.izin.kamera = 'ok'; saveCfg(); }
      if (kameraPerlu()) pasangAliran(s);
      else s.getTracks().forEach(t => t.stop());
    } catch (e) { if (['NotAllowedError', 'NotFoundError', 'OverconstrainedError'].includes(e?.name)) { kamTolak = true; $('kamBox').hidden = $('kamForm').hidden = $('kamBalik').hidden = $('kamBalikF').hidden = true; ukuranKamera(); } }
    membuka = false;
  }
  mati();
}
const bangun = () => { sentuh = Date.now(); if (!aliran) aturKamera(); };
document.addEventListener('pointerdown', bangun);
setInterval(() => aturKamera(), 5000);
new MutationObserver(() => { $('kamForm').classList.remove('besar'); if (!cfg.kamBesar) zoomAwal(); if (aliran) pasangAliran(aliran); aturKamera(); }).observe($('dForm'), {attributeFilter: ['open']});
document.addEventListener('visibilitychange', () => { if (!document.hidden) { sentuh = Date.now(); gpsOtomatis(); mintaIzin(); cekHari(); } aturKamera(); });
$('kamBox').onclick = () => { if (Date.now() - cubitAkhir < 500) return; if (!aliran) { sentuh = Date.now(); return aturKamera(true); } cfg.kamBesar = !cfg.kamBesar; saveCfg(); ukuranKamera(); };

/* ---------- Zoom kamera: cubit di gambar kamera, atau tombol + dan − ---------- */
// Bila kamera HP mendukung zoom, zoom asli kamera yang dipakai (gambar tetap tajam); bila tidak, gambar diperbesar dan fotonya dipotong di tengah.
const ZOOM_DIGITAL_MAKS = 4;
let zoom = 1, zoomAsli = null, cubitAkhir = 0, zoomJalan = null;
function batasZoom() {
  const c = aliran?.getVideoTracks()[0]?.getCapabilities?.().zoom;
  zoomAsli = c && c.max > c.min ? c : null;
  return zoomAsli ? {min: Math.max(1, zoomAsli.min), max: Math.min(zoomAsli.max, 10)} : {min: 1, max: ZOOM_DIGITAL_MAKS};
}
function aturZoom(z) {
  const b = batasZoom(); zoom = Math.min(b.max, Math.max(b.min, Math.round(z * 10) / 10));
  if (zoomAsli) { // permintaan ke kamera dijalankan satu per satu supaya tidak menumpuk saat dicubit
    const tr = aliran.getVideoTracks()[0], mau = zoom;
    if (!zoomJalan) zoomJalan = tr.applyConstraints({advanced: [{zoom: mau}]}).catch(() => {}).finally(() => { zoomJalan = null; if (zoom !== mau) aturZoom(zoom); });
  }
  const skala = zoomAsli ? 1 : zoom;
  for (const v of [$('video'), $('videoForm')]) v.style.transform = (cfg.kamDepan ? 'scaleX(-1) ' : '') + (skala !== 1 ? `scale(${skala})` : '');
  $('zoomNilai').textContent = (zoom < 10 ? zoom.toFixed(1) : Math.round(zoom)) + '×';
  $('zoomMin').disabled = zoom <= b.min; $('zoomPlus').disabled = zoom >= b.max;
}
const zoomAwal = () => { if (zoom !== 1) aturZoom(1); };
$('zoomPlus').onclick = () => aturZoom(zoom < 2 ? zoom + .5 : zoom + 1);
$('zoomMin').onclick = () => aturZoom(zoom <= 2 ? zoom - .5 : zoom - 1);
$('zoomNilai').onclick = () => aturZoom(1);
// Cubit dua jari hanya di gambar kamera yang sedang besar; tampilan aplikasi lain tidak ikut membesar.
for (const el of [$('kamBox'), $('kamForm')]) {
  const jari = new Map(); let awal = null;
  const jarak = () => { const [a, b] = [...jari.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  el.addEventListener('pointerdown', e => { jari.set(e.pointerId, {x: e.clientX, y: e.clientY}); if (jari.size === 2) awal = {d: jarak(), z: zoom}; });
  el.addEventListener('pointermove', e => {
    if (!jari.has(e.pointerId)) return; jari.set(e.pointerId, {x: e.clientX, y: e.clientY});
    if (jari.size === 2 && awal && aliran && (el.id === 'kamBox' ? cfg.kamBesar : el.classList.contains('besar'))) { aturZoom(awal.z * jarak() / awal.d); cubitAkhir = Date.now(); }
  });
  const lepas = e => { jari.delete(e.pointerId); if (jari.size < 2) { if (awal) cubitAkhir = Date.now(); awal = null; } };
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(n, lepas);
}

/* ---------- Tombol Kembali HP ---------- */
// Kamera besar dikecilkan dulu; di layar biasa, Kembali sekali lagi dalam 2 detik baru keluar aplikasi.
let kembaliSiap = 0;
const jaga = () => { if (!history.state?.jaga) history.pushState({jaga: 1}, ''); };
document.addEventListener('pointerdown', jaga); // Chrome hanya menghitung riwayat yang dibuat setelah sentuhan
addEventListener('popstate', () => {
  // Browser lama: Kembali tidak menutup jendela isian sendiri, jadi ditutup di sini.
  const d = [...document.querySelectorAll('dialog[open]')].pop();
  if (d) { if (d.dispatchEvent(new Event('cancel', {cancelable: true}))) d.close(); jaga(); return; }
  if (cfg.kamBesar && !$('kamBox').hidden) { cfg.kamBesar = false; saveCfg(); ukuranKamera(); jaga(); return; }
  if (memilih) { picking(false); jaga(); return; }
  // Riwayat penjaga sengaja tidak dipasang lagi selama 2 detik, supaya Kembali berikutnya keluar dari aplikasi.
  kembaliSiap = Date.now(); toast('Tekan Kembali sekali lagi untuk keluar dari aplikasi.', null, null, 2000);
  setTimeout(() => { if (Date.now() - kembaliSiap >= 1900) jaga(); }, 2000);
});
// Di isian aset: kamera besar dikecilkan dulu, isian belum ditutup.
$('dForm').addEventListener('cancel', e => { if ($('kamForm').classList.contains('besar')) { e.preventDefault(); $('kamForm').classList.remove('besar'); zoomAwal(); } });
// Kamera depan atau belakang. Gambar kamera depan dicerminkan di layar, fotonya tetap tidak terbalik.
function tandaKamera() {
  for (const v of [$('video'), $('videoForm')]) v.classList.toggle('cermin', !!cfg.kamDepan);
  for (const b of [$('kamBalik'), $('kamBalikF')]) b.setAttribute('aria-label', cfg.kamDepan ? 'Ganti ke kamera belakang' : 'Ganti ke kamera depan');
  for (const i of [$('inCepat'), $('inForm')]) i.setAttribute('capture', cfg.kamDepan ? 'user' : 'environment');
}
$('kamBalik').onclick = $('kamBalikF').onclick = () => {
  cfg.kamDepan = !cfg.kamDepan; saveCfg(); tandaKamera(); zoom = 1;
  aliran?.getTracks().forEach(t => t.stop()); pasangAliran(null); aturZoom(1); sentuh = Date.now(); aturKamera(true);
  toast(cfg.kamDepan ? 'Kamera depan' : 'Kamera belakang', null, null, 1000, true);
};
tandaKamera();
let ukurKini = null;
function ukuranKamera() {
  $('kiri').classList.toggle('besar', !!cfg.kamBesar && !$('kamBox').hidden);
  $('kamZoom').hidden = !cfg.kamBesar || $('kamBox').hidden || !aliran;
  if (ukurKini === !!cfg.kamBesar) return; ukurKini = !!cfg.kamBesar;
  if (!ukurKini && !$('kamForm').classList.contains('besar')) zoomAwal(); // gambar kecil selalu tanpa zoom
  if (ukurKini) aturZoom(zoom);
  $('kamUkur').innerHTML = ukurKini ? ikon('kecil') + 'Kecilkan/Lihat peta' : ikon('besar');
  $('kamBox').setAttribute('aria-label', ukurKini ? 'Kecilkan kamera, lihat peta' : 'Besarkan kamera');
}
ukuranKamera();
$('kamForm').onclick = () => { if (Date.now() - cubitAkhir < 500) return; if (!aliran) { sentuh = Date.now(); return aturKamera(true); } if (!$('kamForm').classList.toggle('besar')) zoomAwal(); };

function jepret() { // janji berisi foto, atau null bila kamera belum siap
  const v = $('dForm').open && $('videoForm').videoWidth ? $('videoForm') : $('video');
  if (!aliran || !v.videoWidth) { sentuh = Date.now(); aturKamera(true); toast('Kamera sedang dinyalakan. Tekan Foto lagi.'); return null; }
  // zoom tanpa dukungan kamera: ambil bagian tengah sesuai yang terlihat di layar
  const z = zoomAsli ? 1 : zoom, sw = v.videoWidth / z, sh = v.videoHeight / z, sx = (v.videoWidth - sw) / 2, sy = (v.videoHeight - sh) / 2;
  const k = Math.min(1, SISI_SIMPAN / Math.max(sw, sh)), c = document.createElement('canvas'), info = infoSekarang();
  c.width = Math.round(sw * k); c.height = Math.round(sh * k);
  c.getContext('2d').drawImage(v, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob(b => b ? ok(Object.assign(b, {info})) : no(Error('foto')), 'image/jpeg', MUTU_SIMPAN));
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
  if (file) simpanCepat(titik() || posKlik, fotoDariFile(file));
};

/* ---------- Penyulang, section, layer ---------- */
function renderCtx() {
  const n = recs.filter(r => r.penyulang === cfg.penyulang && ulpRec(r) === cfg.ulp && r.jenis === 'jtm_tiang').length;
  $('ctxP').innerHTML = esc(cfg.penyulang || (cfg.ulp ? 'Pilih penyulang' : 'Pilih ULP')) + (cfg.ulp ? ` <small>${esc(cfg.ulp)}</small>` : '');
  $('ctxS').textContent = cfg.penyulang ? `Section ${cfg.section} · Layer ${cfg.layer}${cfg.hantar ? ' · ' + cfg.hantar.replace(' mm²', '') : ''} · ${n} tiang` : 'Ketuk di sini untuk mulai';
  const ps = cfg.ulp ? penyulangUlp(cfg.ulp) : [];
  $('cB').innerHTML = `${wajibPilih ? '<p class="warn">Hari baru: pilih ULP dan penyulang, lalu tekan Mulai.</p>' : ''}<div id="pasang"></div><h3>ULP</h3>${grid('ulp', ulpList(), cfg.ulp, 3)}
  <div class="chips"><button data-k="tambahU">+ ULP lain</button></div><div id="baruU" hidden><label for="uBaru">Nama ULP <small>contoh Lahewa</small></label><div class="row"><input id="uBaru" autocapitalize="words" autocomplete="off"><button data-k="simpanU">Tambahkan</button></div></div>
  ${!cfg.ulp ? '<p>Pilih ULP dulu. Daftar penyulangnya muncul setelah itu.</p>' : `<h3>Penyulang <small>ULP ${esc(cfg.ulp)}</small></h3>${ps.length ? grid('penyulang', ps, cfg.penyulang, 3) : '<p>Belum ada penyulang di ULP ini. Ketuk + Penyulang lain.</p>'}
  <div class="chips"><button data-k="tambah">+ Penyulang lain</button></div><div id="baru" hidden><label for="pBaru">Nama penyulang <small>contoh GMW.06</small></label><div class="row"><input id="pBaru" autocapitalize="characters" autocomplete="off"><button data-k="simpanP">Tambahkan</button></div></div>
  <h3>Section</h3>${gridSection(cfg.section)}<h3>Layer <small>1 = paling atas</small></h3>${grid('layer', withCur(LAYER, cfg.layer), cfg.layer, 6)}
  <h3>Penghantar <small>ikut terus, ganti bila penghantar berubah</small></h3>${pilihan('hantar', [...new Set([...HANTAR, cfg.hantar].filter(Boolean))].map(h => [h, h]), cfg.hantar || '', 2)}
  <div class="chips"><button data-k="hantarLain">+ Penghantar lain</button>${cfg.hantar ? '<button data-k="hantar" data-v="">Kosongkan</button>' : ''}</div><div id="baruH" hidden><label for="hBaru">Penghantar <small>contoh 3x240 mm² atau AAAC 3x70</small></label><div class="row"><input id="hBaru" autocomplete="off"><button data-k="simpanH">Pakai</button></div></div>
  ${cfg.penyulang ? htmlBersama() : ''}`}`;
  $('cT').textContent = wajibPilih ? 'Lokasi kerja hari ini' : 'Lokasi kerja';
  $('cSelesai').textContent = wajibPilih ? 'Mulai' : 'Selesai'; $('cSelesai').disabled = wajibPilih && !cfg.penyulang;
  $('cSelesai').classList.toggle('ajakMulai', wajibPilih && !!cfg.penyulang); // lokasi sudah dipilih: tombol Mulai disorot
  tampilPasang(); renderCepat();
}
// Bagian "Tiang bersama" di Lokasi kerja
let ubahB = -1, tambahB = null;
function htmlBersama() {
  const ls = cfg.bersama;
  return `<h3 id="hBersama">Tiang bersama <small>penyulang lain di tiang yang sama</small></h3>
  ${ls.length ? '' : '<p><small>Bila tiang juga dipakai penyulang lain, tambahkan di sini. Setiap tiang yang disimpan tercatat untuk semua penyulang itu, dengan nomor tiang, section, dan layer masing-masing. Foto dan konstruksinya sama.</small></p>'}
  ${ls.map((b, i) => `<div class="bersama"><button data-k="bUbah" data-v="${i}" class="${ubahB === i ? 'on' : ''}" aria-expanded="${ubahB === i}"><b>${esc(b.p)}</b><small>ULP ${esc(b.u)} · Section ${b.s} · Layer ${b.l}</small></button><button data-k="bLepas" data-v="${i}" class="bad">Lepas</button></div>
    ${ubahB === i ? `<p><small>Section ${esc(b.p)}</small></p>${grid('bS', daftarSection(b.s), b.s, 5)}<p><small>Layer ${esc(b.p)} (1 = paling atas)</small></p>${grid('bL', withCur(LAYER, b.l), b.l, 6)}` : ''}`).join('')}
  ${tambahB ? `<p><b>Tambah penyulang di tiang ini</b></p>${pilihTujuan(tambahB.u, '', 'b')}<div class="chips"><button data-k="bBatal">Batal</button></div>` : '<div class="chips"><button data-k="bTambah">+ Penyulang di tiang yang sama</button></div>'}`;
}
function openCtx() { renderCtx(); if (!$('dCtx').open) $('dCtx').showModal(); }
// Ganti ULP: penyulang terakhir di ULP itu dipilih lagi, bila ada.
function pilihUlp(u) { cfg.ulp = u; const ps = penyulangUlp(u); if (!ps.includes(cfg.penyulang)) cfg.penyulang = !wajibPilih && ps.includes(cfg.pUlp[u]) ? cfg.pUlp[u] : ''; }
/* Hari baru: petugas wajib memilih lokasi kerja dulu. ULP terakhir tetap terpilih, penyulang dipilih ulang. */
let wajibPilih = false;
const hariIni = () => new Date().toLocaleDateString('sv');
function cekHari() {
  if (wajibPilih || cfg.hari === hariIni()) return;
  // Tiang bersama kemarin tidak terbawa. Pilihan section kembali 1-9 (section yang sedang dipakai di atas 9 tetap tampil).
  wajibPilih = true; cfg.penyulang = ''; cfg.bersama = []; cfg.sectionMax = 0; saveCfg();
  if (memilih) picking(false);
  openCtx(); drawMarks(); aturKamera();
}
function selesaiPilih() { // tombol Selesai / Mulai
  if (wajibPilih) { if (!cfg.penyulang) return; wajibPilih = false; cfg.hari = hariIni(); saveCfg(); renderCtx(); }
  $('dCtx').close();
}
$('cSelesai').onclick = selesaiPilih;
$('dCtx').addEventListener('cancel', e => { if (wajibPilih) { e.preventDefault(); selesaiPilih(); } }); // tombol kembali HP
$('dCtx').addEventListener('close', () => { if (wajibPilih) setTimeout(openCtx); }); // tertutup paksa: buka lagi
$('ctx').onclick = openCtx;
$('cB').onclick = e => {
  const b = e.target.closest('button[data-k]'); if (!b) return;
  const {k, v} = b.dataset;
  if (k === 'pasang') { const a = ajakan; ajakan = null; a?.prompt(); return tampilPasang(); }
  if (k === 'tambah') { $('baru').hidden = false; return $('pBaru').focus(); }
  if (k === 'tambahU') { $('baruU').hidden = false; return $('uBaru').focus(); }
  if (k === 'hantarLain') { $('baruH').hidden = false; return $('hBaru').focus(); }
  if (k === 'hantar' || k === 'simpanH') { // penghantar ikut terus untuk aset berikutnya
    const h = k === 'hantar' ? v : rapiHantar($('hBaru').value);
    if (k === 'simpanH' && !h) return toast('Tulis penghantarnya, contoh 3x240 mm².');
    cfg.hantar = cfg.hantar === h && k === 'hantar' ? '' : h; saveCfg(); return renderCtx();
  }
  if (k === 'simpanU') {
    const u = $('uBaru').value.trim().replace(/^ULP\s+/i, '').replace(/\s+/g, ' ').replace(/(^|\s)\S/g, c => c.toUpperCase());
    if (u.length < 2) return toast('Tulis nama ULP, contoh Lahewa.');
    const ada = ulpList().find(x => x.toLowerCase() === u.toLowerCase());
    if (!ada) cfg.ulpBaru.push(u);
    pilihUlp(ada || u);
  } else if (k === 'ulp') pilihUlp(v);
  else if (k === 'tambahS') cfg.section = tambahSection(cfg.section);
  else if (k === 'simpanP') {
    const p = $('pBaru').value.trim().toUpperCase().replace(/^([A-Z]+)[\s.]*(\d+)$/, (_, a, d) => `${a}.${d.padStart(2, '0')}`);
    if (!/^[A-Z]+\.\d{2,}$/.test(p)) return toast('Tulis seperti GMW.06.');
    const daftar = cfg.tambahanUlp[cfg.ulp] ||= [];
    if (!penyulangUlp(cfg.ulp).includes(p)) daftar.push(p);
    cfg.penyulang = cfg.pUlp[cfg.ulp] = p;
  } else if (k === 'penyulang') cfg.penyulang = cfg.pUlp[cfg.ulp] = v;
  else if (k === 'bTambah') { tambahB = {u: cfg.ulp}; ubahB = -1; }
  else if (k === 'bBatal') tambahB = null;
  else if (k === 'bU') tambahB = {u: v};
  else if (k === 'bP') {
    const u = tambahB.u;
    if (u === cfg.ulp && v === cfg.penyulang) return toast(`${v} sudah menjadi penyulang utama.`);
    if (cfg.bersama.some(b => b.u === u && b.p === v)) return toast(`${v} sudah ada di tiang bersama.`);
    const pakai = [cfg.layer, ...cfg.bersama.map(b => b.l)]; let l = 1; while (pakai.includes(l)) l++; // layer kosong berikutnya
    const akhir = recs.filter(r => r.jenis === 'jtm_tiang' && r.penyulang === v && ulpRec(r) === u).at(-1); // section terakhir penyulang itu
    cfg.bersama.push({u, p: v, s: akhir?.section || 1, l}); tambahB = null; ubahB = cfg.bersama.length - 1;
  }
  else if (k === 'bUbah') ubahB = ubahB === +v ? -1 : +v;
  else if (k === 'bLepas') { cfg.bersama.splice(+v, 1); ubahB = -1; }
  else if (k === 'bS') cfg.bersama[ubahB].s = +v;
  else if (k === 'bL') cfg.bersama[ubahB].l = +v;
  else cfg[k] = +v;
  cfg.bersama = cfg.bersama.filter(b => b.u !== cfg.ulp || b.p !== cfg.penyulang); // penyulang utama tidak dobel
  saveCfg(); renderCtx(); drawMarks(); aturKamera(); mintaIzin();
};

/* ---------- Daftar data ---------- */
let filter = '', filterU = '', filterHari = '', filterTK = false, limit = 200;
// Hari dicatat = tanggal data dibuat (atau dimuat dari file) di HP ini
const hariRec = r => new Date(r.buat || r.ubah || 0).toLocaleDateString('sv');
function labelHari(h) {
  const kmrn = new Date(); kmrn.setDate(kmrn.getDate() - 1);
  if (h === hariIni()) return 'Hari ini';
  if (h === kmrn.toLocaleDateString('sv')) return 'Kemarin';
  const [y, m, d] = h.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('id', {weekday: 'short', day: 'numeric', month: 'short', ...(y !== new Date().getFullYear() && {year: 'numeric'})});
}
const cocok = () => { const q = $('q').value.trim().toLowerCase(); return r => ulpRec(r) === filterU && (!filter || r.penyulang === filter) && (!filterHari || hariRec(r) === filterHari) && (!filterTK || r.tanpaKode) && (!q || [r.nama, r.kode, r.kon.join(', '), r.ket, r.petunjuk, r.lvc, r.vendor, jenisOf(r.jenis).nama].join(' ').toLowerCase().includes(q)); };
// Mode pilih: pengguna mencentang aset satu per satu untuk dipindah
let memilihData = false; const dipilih = new Set();
const sasaranPindah = rows => memilihData ? rows.filter(r => dipilih.has(r.id)) : rows;
function renderData() {
  filterU = pilihUlpAda(filterU);
  const us = ulpAda(), ps = unik(recs.filter(r => ulpRec(r) === filterU).map(r => r.penyulang));
  if (filter && !ps.includes(filter)) filter = '';
  const hs = unik(recs.filter(r => ulpRec(r) === filterU && (!filter || r.penyulang === filter)).map(hariRec)).sort().reverse();
  if (filterHari && !hs.includes(filterHari)) filterHari = '';
  $('dF').innerHTML = (us.length > 1 ? us.map(u => `<button data-u="${esc(u)}" class="${u === filterU ? 'on' : ''}">ULP ${esc(u)}</button>`).join('') + '<span class="pisah"></span>' : '')
    + (ps.length > 1 ? ['', ...ps].map(p => `<button data-p="${esc(p)}" class="${p === filter ? 'on' : ''}">${esc(p || 'Semua penyulang')}</button>`).join('') : '');
  const ntk = recs.filter(r => r.tanpaKode && ulpRec(r) === filterU && (!filter || r.penyulang === filter)).length; if (!ntk) filterTK = false;
  $('dH').innerHTML = (hs.length > 1 ? ['', ...hs].map(h => `<button data-h="${h}" class="${h === filterHari ? 'on' : ''}">${h ? labelHari(h) : 'Semua hari'}</button>`).join('') : '')
    + (ntk ? `<button data-tk class="${filterTK ? 'on' : ''}">Gardu tanpa kode (${ntk})</button>` : '');
  const rows = recs.filter(cocok()).reverse(), n = sasaranPindah(rows).length;
  $('dXlsx').disabled = $('dKmz').disabled = !rows.length; angkaTombol('dXlsx', rows.length); angkaTombol('dKmz', rows.length);
  const count = JENIS.map(j => [j.nama, rows.filter(r => r.jenis === j.id).length]).filter(x => x[1]);
  $('dS').textContent = rows.length ? count.map(([n, c]) => `${c} ${n}`).join(', ') : recs.length ? 'Tidak ada data yang cocok.' : 'Belum ada data. Tekan Foto atau Simpan untuk mencatat aset pertama.';
  const semua = rows.length && rows.every(r => dipilih.has(r.id));
  $('dP').innerHTML = !rows.length ? '' : pindahData ? `<h3>Pindahkan ${n} data ke</h3>${pilihTujuan(pindahData.u, pindahData.p, 'm')}<div class="row" style="margin-top:12px"><button data-k="mBatal">Batal</button><button class="go" data-k="mOk" ${pindahData.p ? '' : 'disabled'}>Pindahkan</button></div>`
    : memilihData ? `<p class="pilihInfo"><b>${n} dipilih.</b> Ketuk aset di daftar untuk memilih atau membatalkan.</p><div class="chips"><button data-k="mSemua">${semua ? 'Kosongkan pilihan' : `Pilih semua (${rows.length})`}</button><button data-k="mSelesai">Batal pilih</button><button class="go" data-k="mBuka" ${n ? '' : 'disabled'}>Pindahkan ${n} data</button><button class="bad" data-k="hHapus" ${n ? '' : 'disabled'}>Hapus ${n} data</button></div>`
    : `<div class="chips"><button data-k="mBuka">Pindahkan ${rows.length} data ke penyulang lain</button><button data-k="mPilih">Pilih beberapa</button><button class="bad" data-k="hHapus">Hapus ${rows.length} data</button></div>`;
  $('dL').classList.toggle('memilih', memilihData);
  $('dL').innerHTML = rows.slice(0, limit).map(r => { const j = jenisOf(r.jenis), on = dipilih.has(r.id); return `<button data-id="${esc(r.id)}" ${memilihData ? `role="checkbox" aria-checked="${on}"` : ''}>${memilihData ? `<span class="centang${on ? ' on' : ''}" aria-hidden="true"></span>` : ''}<span class="pin" style="background:${j.warna}">${esc(j.kode)}</span><span><b>${esc(r.nama || '(tanpa nama)')}</b><small>${esc(r.penyulang + ' · ' + ringkas(r) + (filterHari ? '' : ' · ' + labelHari(hariRec(r))))}</small></span></button>`; }).join('') + (rows.length > limit ? `<button data-more>Tampilkan lebih banyak (${rows.length - limit} lagi)</button>` : '');
}
$('data').onclick = () => { limit = 200; filterU = ''; filterHari = ''; pindahData = null; memilihData = false; dipilih.clear(); renderData(); $('dData').showModal(); };
$('dH').onclick = e => { const b = e.target.closest('button'); if (!b) return; if ('tk' in b.dataset) filterTK = !filterTK; else filterHari = b.dataset.h; limit = 200; renderData(); };
// Yang diekspor = yang sedang tampil di daftar (sesuai ULP, penyulang, dan pencarian).
for (const [id, fmt] of [['dXlsx', 'xlsx'], ['dKmz', 'kmz']]) $(id).onclick = async e => {
  const t = Date.now(), cari = $('q').value.trim() || filterHari || filterTK, u = filterU, p = filter;
  if (await ekspor(fmt, recsFor(u, p).filter(cocok()), labelFile(u, p), e.currentTarget) && fmt === 'xlsx' && !cari) exported(t, u, p);
};
$('q').oninput = () => { limit = 200; renderData(); };
$('dF').onclick = e => { const b = e.target.closest('button'); if (!b) return; if ('u' in b.dataset) { filterU = b.dataset.u; filter = ''; } else filter = b.dataset.p; limit = 200; renderData(); };
// Pindah penyulang sekaligus: semua data yang sedang tampil di daftar
let pindahData = null;
$('dP').onclick = async e => {
  const b = e.target.closest('button[data-k]'); if (!b) return;
  const {k, v} = b.dataset;
  if (k === 'mBuka') pindahData = {u: filterU, p: ''};
  else if (k === 'mBatal') pindahData = null;
  else if (k === 'mPilih') { memilihData = true; dipilih.clear(); }
  else if (k === 'mSelesai') { memilihData = false; dipilih.clear(); }
  else if (k === 'mSemua') { const rows = recs.filter(cocok()); if (rows.every(r => dipilih.has(r.id))) dipilih.clear(); else rows.forEach(r => dipilih.add(r.id)); }
  else if (k === 'hHapus') {
    const rows = sasaranPindah(recs.filter(cocok())), nf = rows.reduce((s, r) => s + (r.foto?.length || 0), 0);
    if (!rows.length || !confirm(`Hapus ${rows.length} data${nf ? ` beserta ${nf} fotonya` : ''}? Masih bisa diurungkan selama beberapa detik setelahnya.`)) return;
    await hapusBanyak(rows); memilihData = false; dipilih.clear();
  }
  else if (k === 'mU') pindahData = {u: v, p: ''};
  else if (k === 'mP') pindahData.p = v;
  else if (k === 'mOk') {
    const {u, p} = pindahData, rows = sasaranPindah(recs.filter(cocok())).filter(r => ulpRec(r) !== u || r.penyulang !== p);
    if (!rows.length) { pindahData = null; renderData(); return toast('Data sudah ada di penyulang itu.'); }
    if (!confirm(`Pindahkan ${rows.length} data ke ULP ${u} · ${p}? Nomor tiang menyesuaikan penyulang baru.`)) return;
    await pindahkan(rows, u, p); pindahData = null; memilihData = false; dipilih.clear(); filterU = u; filter = p;
  }
  renderData();
};
// Hapus sekaligus. Fotonya baru dibuang setelah waktu Urungkan habis (atau saat aplikasi dibuka lagi).
let buangFotoT;
async function hapusBanyak(rows) {
  const ids = new Set(rows.map(r => r.id));
  try { await dbDo(s => { rows.forEach(r => s.delete(r.id)); }); } catch { return toast('Gagal menghapus.'); }
  recs = recs.filter(r => !ids.has(r.id)); refresh();
  clearTimeout(buangFotoT); buangFotoT = setTimeout(() => bersihkanFoto(f).catch(() => {}), 9000);
  toast(`${rows.length} data dihapus.`, 'Urungkan', async () => {
    clearTimeout(buangFotoT);
    await dbDo(s => { rows.forEach(r => s.put(r)); }); recs.push(...rows); recs.sort((a, b) => a.buat - b.buat); refresh();
    toast(`${rows.length} data dikembalikan.`);
  });
}
function lepasSambungan(r) { for (const k of ['dari', 'kunci', 'awalP', 'ruasOk', 'ujung']) delete r[k]; }
async function pindahkan(rows, u, p) {
  let n = parseInt(nextName(p, u).slice(p.length + 1));
  rows.filter(r => r.jenis === 'jtm_tiang' && r.nama.startsWith(r.penyulang + '.')).sort((a, b) => natural(a.nama, b.nama)).forEach(r => { r.nama = `${p}.${String(n++).padStart(2, '0')}`; });
  const now = Date.now(); rows.forEach(r => {
    const tk = r.tanpaKode && polaTanpaKode(r.penyulang).test(r.nama) && (r.penyulang !== p || ulpRec(r) !== u);
    if (r.penyulang !== p || ulpRec(r) !== u) lepasSambungan(r); // sambungan lama menunjuk ke penyulang asal
    r.ulp = u; r.penyulang = p; r.ubah = now;
    if (tk) r.nama = namaTanpaKode(p, u); // nama sementara gardu mengikuti penyulang baru
  });
  await dbDo(s => { rows.forEach(r => s.put(r)); });
  refresh(); toast(`${rows.length} data dipindah ke ${u} · ${p}.`);
}
$('dL').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if ('more' in b.dataset) { limit += 200; return renderData(); }
  if (memilihData) { const id = b.dataset.id; dipilih.has(id) ? dipilih.delete(id) : dipilih.add(id); return renderData(); }
  openForm(recs.find(r => r.id === b.dataset.id), true);
};

/* ---------- Ekspor (Excel, KMZ, GPX) dan impor Excel ---------- */
let pilih = '', pilihU = '';
function recsFor(u, p) {
  const ord = id => JENIS.findIndex(j => j.id === id);
  return recs.filter(r => ulpRec(r) === u && (!p || r.penyulang === p)).sort((a, b) => natural(a.penyulang, b.penyulang) || ord(a.jenis) - ord(b.jenis) || (a.jenis === 'jtm_tiang' ? natural(a.nama, b.nama) : a.buat - b.buat));
}
const toRow = r => [r.penyulang, r.kode, r.nama, jenisOf(r.jenis).excel, r.section, r.layer, r.lat, r.lon, r.kon.join(', '), /^\d{4}-\d\d-\d\d$/.test(r.tgl) ? {date: r.tgl} : r.tgl, r.kap, r.jur, r.merk, r.vendor, r.seri, ketLengkap(r)];
/* Keterangan gardu di Excel/KMZ berpola tetap supaya bisa disaring dan dimuat kembali:
   "Gardu Sisip · TANPA KODE · Belum aktif · Petunjuk: … · LVC: … · keterangan lain" (Gardu Eksisting tidak ditulis) */
// Data jaringan untuk SLD, ditulis di depan keterangan: "Sambung dari …", "Lateral: …", "Status NO", "Penghantar: …" (hanya di titik yang penghantarnya berganti)
// Hasil Periksa jaringan: "Titik awal penyulang", "Ujung jaringan" (ujung bukan C4 yang dipastikan), "Ruas diperiksa" (plong panjang atau cabang yang dipastikan)
const ketJaringan = r => [r.awalP && 'Titik awal penyulang', ketSambung(r), r.ujung && 'Ujung jaringan', r.ruasOk && 'Ruas diperiksa', r.lateral && 'Lateral: ' + r.lateral, SAKLAR.includes(r.jenis) && r.nonc && 'Status ' + r.nonc, r.hantar && r.hantar !== hantarInduk(r) && 'Penghantar: ' + r.hantar];
const ketLengkap = r => r.jenis !== 'jtm_gardu' ? [...ketJaringan(r), r.ket].filter(Boolean).join(' · ') : [...ketJaringan(r), r.kat && r.kat !== KATEGORI_GARDU[0] && 'Gardu ' + r.kat, r.tanpaKode && TANPA_KODE, r.tanpaKode && (r.aktif ? 'Sudah aktif' : 'Belum aktif'),
  r.petunjuk && 'Petunjuk: ' + r.petunjuk, r.lvc && 'LVC: ' + r.lvc, r.ket].filter(Boolean).join(' · ');
function uraiKet(r) {
  { // "Sambung dari FK.03.12" atau "Awal jaringan" (semua jenis): dicocokkan ke titiknya setelah semua baris dimuat
    const sisa = [];
    for (const b of String(r.ket || '').split(' · ').map(s => s.trim()).filter(Boolean)) {
      const m = b.match(/^Sambung dari\s+(.+)$/i);
      let n;
      if (m) r.dariNama = m[1]; else if (/^awal jaringan$/i.test(b)) { r.dari = ''; r.kunci = true; }
      else if (/^titik awal penyulang$/i.test(b)) { r.dari = ''; r.kunci = true; r.awalP = true; }
      else if (/^ujung jaringan$/i.test(b)) r.ujung = true;
      else if (/^ruas diperiksa$/i.test(b)) r.ruasOk = true;
      else if ((n = b.match(/^Lateral:\s*(.+)$/i))) r.lateral = n[1];
      else if ((n = b.match(/^Status (NO|NC)$/i)) && SAKLAR.includes(r.jenis)) r.nonc = n[1].toUpperCase();
      else if ((n = b.match(/^Penghantar:\s*(.+)$/i))) r.hantar = rapiHantar(n[1]);
      else sisa.push(b);
    }
    r.ket = sisa.join(' · ');
  }
  if (r.jenis !== 'jtm_gardu') return r;
  const sisa = [];
  for (const b of String(r.ket || '').split(' · ').map(s => s.trim()).filter(Boolean)) {
    let m;
    if ((m = b.match(/^Gardu (Eksisting|Sisip|Ompong)$/i))) r.kat = KATEGORI_GARDU.find(k => k.toLowerCase() === m[1].toLowerCase());
    else if (b.toUpperCase() === TANPA_KODE) r.tanpaKode = true;
    else if (/^(sudah|belum) aktif$/i.test(b)) r.aktif = /^sudah/i.test(b);
    else if ((m = b.match(/^Petunjuk:\s*(.*)$/i))) r.petunjuk = m[1];
    else if ((m = b.match(/^LVC:\s*(.*)$/i))) r.lvc = m[1];
    else sisa.push(b);
  }
  if (!r.kode && polaTanpaKode(r.penyulang).test(r.nama)) r.tanpaKode = true;
  if (r.tanpaKode) r.aktif = !!r.aktif;
  r.ket = sisa.join(' · ');
  return r;
}
function namaFile(awal, ext, label) {
  const d = new Date(), tgl = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  return `${awal} ${label} ${tgl}.${ext}`;
}
async function makeFile(fmt, daftar, p, lapor = () => {}, garis) {
  const nama = namaFile(fmt === 'zip' ? 'Foto aset' : fmt === 'xlsx' ? 'template-aset' : 'Aset JTM', fmt, p), judul = nama.slice(0, -fmt.length - 1);
  const isi = fmt === 'kmz' ? await buatKmz(daftar, judul, lapor, garis) : fmt === 'gpx' ? buatGpx(daftar, judul) : fmt === 'zip' ? await fotoZip(daftar, lapor)
    : writeXlsx(daftar.map(toRow), await fotoExcel(daftar, lapor), !cfg.fotoSel);
  return new File([isi], nama, {type: isi.type});
}
async function ekspor(fmt, daftar, p, b, garis) { // b: tombol yang ditekan, menampilkan kemajuan; garis: jaringan untuk KMZ
  const isi = b.innerHTML; b.disabled = true;
  try {
    const file = await makeFile(fmt, daftar, p, (i, n) => { b.textContent = `Foto ${i} dari ${n}`; }, garis);
    bagikan(file); return true;
  } catch (x) { toast('Gagal membuat file. ' + (x?.message || '')); return false; }
  finally { b.disabled = false; b.innerHTML = isi; }
}
// Setelah file dibuat: layar "File siap". Petugas memilih sendiri: Bagikan (file langsung terlampir di aplikasi tujuan),
// Simpan ke… (pilih folder atau Google Drive), atau Unduh. Pilihan hanya muncul bila HP/browser mendukungnya:
// Chrome Android mengizinkan berbagi PDF, SVG, dan gambar, tetapi belum untuk xlsx, kmz, gpx, dan zip.
const KET_FILE = {xlsx: 'Excel', kmz: 'KMZ Google Earth', gpx: 'GPX', zip: 'ZIP', pdf: 'PDF', svg: 'SVG'};
let fileSiap = null;
const ukuranFile = n => n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1).replace('.', ',') + ' MB';
function bagikan(file) {
  fileSiap = file;
  let bisaBagi = false; try { bisaBagi = !!navigator.canShare?.({files: [file]}); } catch {}
  const bisaPilih = typeof window.showSaveFilePicker === 'function', ext = file.name.split('.').pop().toLowerCase(), jenis = KET_FILE[ext] || ext.toUpperCase();
  const tombol = (g, ik, judul, ket, utama) => `<button data-g="${g}"${utama ? ' class="go"' : ''}>${ikon(ik)}<span><b>${judul}</b><small>${ket}</small></span></button>`;
  $('gB').innerHTML = `<p class="nama"><b>${esc(file.name)}</b><br><small>${jenis} · ${ukuranFile(file.size)}</small></p><div class="aksiFile">
    ${bisaBagi ? tombol('bagi', 'bagi', 'Bagikan', 'WhatsApp, email, Drive, atau aplikasi lain. File langsung terlampir.', true) : ''}
    ${bisaPilih ? tombol('simpan', 'unduh', 'Simpan ke…', 'Pilih folder di HP atau Google Drive', !bisaBagi) : ''}
    ${tombol('unduh', 'unduh', 'Unduh', 'Langsung ke folder Download', !bisaBagi && !bisaPilih)}</div>
    ${bisaBagi ? '' : `<p><small>Browser di HP ini belum mengizinkan file ${jenis} dibagikan langsung. Simpan dulu, lalu di WhatsApp ketuk ikon lampiran, pilih <b>Dokumen</b>, dan pilih file ini.</small></p>`}`;
  if (!$('dBagi').open) $('dBagi').showModal();
}
async function simpanKe(f) {
  const ext = '.' + f.name.split('.').pop().toLowerCase(), mime = /^[\w.+-]+\/[\w.+-]+$/.test(f.type) ? f.type : 'application/octet-stream';
  const h = await window.showSaveFilePicker({suggestedName: f.name, types: [{description: KET_FILE[ext.slice(1)] || ext, accept: {[mime]: [ext]}}]});
  const w = await h.createWritable(); await w.write(f); await w.close();
}
$('gB').onclick = async e => {
  const b = e.target.closest('[data-g]'); if (!b || !fileSiap) return;
  const f = fileSiap, g = b.dataset.g, keDownload = () => { unduh(f, f.name); $('dBagi').close(); toast(f.name + ' tersimpan di folder Download.'); };
  if (g === 'bagi') {
    try { await navigator.share({files: [f], title: f.name}); $('dBagi').close(); }
    catch (x) { if (x?.name !== 'AbortError') toast('Tidak bisa dibagikan. Pakai Simpan ke… atau Unduh.'); } // AbortError: petugas menutup sendiri
  } else if (g === 'simpan') {
    try { await simpanKe(f); $('dBagi').close(); toast(f.name + ' tersimpan.'); }
    catch (x) { if (x?.name !== 'AbortError') keDownload(); }
  } else keDownload();
};
// Jumlah data yang akan diekspor, sebagai lencana kecil di tombol (Data aset dan Peta aset sering tersaring)
function angkaTombol(id, n) {
  const b = $(id); let s = b.querySelector('.n'); if (!s) { s = document.createElement('small'); s.className = 'n'; b.append(s); }
  s.textContent = n || ''; s.hidden = !n; b.setAttribute('aria-label', `${b.textContent.replace(/\d+$/, '').trim()}, ${n} data`);
}
function unduh(blob, nama) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
function renderExp() {
  pilihU = pilihUlpAda(pilihU);
  const dalam = recs.filter(r => ulpRec(r) === pilihU), ps = unik(dalam.map(r => r.penyulang)), b = untukEkspor();
  if (pilih && !ps.includes(pilih)) pilih = '';
  const dipilih = dalam.filter(r => !pilih || r.penyulang === pilih), n = dipilih.length, nf = dipilih.reduce((s, r) => s + (r.foto?.length || 0), 0);
  $('eB').innerHTML = `${recs.length ? `<h3>ULP <small>satu file untuk satu ULP</small></h3><div class="g" style="--c:2">${ulpAda().map(u => `<button data-u="${esc(u)}" class="${u === pilihU ? 'on' : ''}">${esc(u)} (${recs.filter(r => ulpRec(r) === u).length})</button>`).join('')}</div>
  <h3>Penyulang</h3><div class="g" style="--c:2"><button data-p="" class="${pilih ? '' : 'on'}">Semua di ULP ini (${dalam.length})</button>${ps.map(p => `<button data-p="${esc(p)}" class="${p === pilih ? 'on' : ''}">${esc(p)} (${dalam.filter(r => r.penyulang === p).length})</button>`).join('')}</div>` : '<p>Belum ada data untuk diekspor.</p>'}
  <h3>Pilih format${nf ? ` <small>(${nf} foto)</small>` : ''}</h3><div class="g format" style="--c:2">${[['xlsx', 'excel', 'Excel', 'format template'], ['kmz', 'satelit', 'KMZ', 'Google Earth, ada foto'], ['gpx', 'rute', 'GPX', 'aplikasi GPS, tanpa foto'], ['sld', 'sld', 'SLD', 'diagram, PDF atau SVG']].map(([k, i, t, s]) => `<button class="go" data-a="${k}" ${n ? '' : 'disabled'}>${ikon(i)}<b>${t}</b><small>${s}</small></button>`).join('')}</div>
  <div class="chips keP"><button data-a="kePeta">PDF peta ada di Peta aset: buka</button></div>
  <p><b>Buka file Excel dengan aplikasi Microsoft Excel.</b> Google Spreadsheet tidak menampilkan fotonya.</p>
  <p>${b ? `<span class="warn">${b} data belum diekspor ke Excel.</span> ` : ''}Data hanya tersimpan di HP ini. Export ke Excel setiap selesai kerja sebagai cadangan, karena hanya Excel yang bisa dimuat kembali.</p>
  ${nf ? `<h3>Letak foto di Excel</h3><div class="g" style="--c:2"><button data-sel="0" class="${cfg.fotoSel ? '' : 'on'}">Di atas sel<br><small>disarankan</small></button><button data-sel="1" class="${cfg.fotoSel ? 'on' : ''}">Di dalam sel<br><small>khusus Microsoft Excel</small></button></div><div class="chips"><button data-a="zip">Unduh semua foto asli (zip)</button></div>` : ''}
  <h3>Muat data dari file</h3><p>File yang bisa dimuat, boleh beberapa sekaligus:</p>
  <ul class="jenisFile"><li><b>.xlsx</b> Excel template aset, dengan foto. Penyulang mengikuti isi file.</li><li><b>.kmz</b> / <b>.kml</b> Google Earth atau GPS, dengan foto bila ada.</li><li><b>.swmz</b> proyek SW Maps, dengan foto.</li><li><b>.gpx</b> titik GPS, tanpa foto.</li><li><b>.jpg</b> foto dari galeri yang menyimpan lokasi GPS. Foto berurutan yang berdekatan (6 m atau kurang) dijadikan satu aset.</li></ul>
  <p>Selain Excel, titik masuk ke ${cfg.penyulang ? `<b>${esc(cfg.ulp)} · ${esc(cfg.penyulang)}</b>` : 'penyulang yang dipilih di Lokasi kerja'}. Bila salah, pindahkan lewat Data aset. Titik yang sudah ada dilewati.</p><button data-a="muat">Pilih file</button>`;
}
const exported = (t, u, p) => { (p ? [p] : penyulangUlp(u)).forEach(x => cfg.ekspor[u + '|' + x] = t); saveCfg(); renderExp(); };
$('exp').onclick = () => { pilihU = ''; renderExp(); $('dExp').showModal(); };
$('eB').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return;
  if ('u' in b.dataset) { pilihU = b.dataset.u; pilih = ''; return renderExp(); }
  if ('p' in b.dataset) { pilih = b.dataset.p; return renderExp(); }
  if ('sel' in b.dataset) { cfg.fotoSel = b.dataset.sel === '1'; saveCfg(); return renderExp(); }
  if (b.dataset.a === 'muat') return $('file').click();
  if (b.dataset.a === 'kePeta') { $('dExp').close(); return $('peta').click(); }
  if (b.dataset.a === 'sld') { const u = pilihU, ps = pilih ? [pilih] : unik(recs.filter(r => ulpRec(r) === u).map(r => r.penyulang)); return periksaLalu(u, ps, 'sld', x => bukaSld(u, pilih ? x : undefined)); }
  const t = Date.now(), u = pilihU, p = pilih;
  if (await ekspor(b.dataset.a, recsFor(u, p), labelFile(u, p), b) && b.dataset.a === 'xlsx') exported(t, u, p);
};
/* ---------- Muat data: Excel template, KMZ/KML, SWMZ (SW Maps), dengan fotonya ---------- */
const num = s => s === '' || isNaN(s) ? s : +s;
// Baris berformat template aset (dari Excel, atau KMZ buatan aplikasi ini)
function dariBaris(o) {
  const lat = parseFloat(o.Latitude), lon = parseFloat(o.Longitude);
  if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180) || !o['Jenis Aset']) return null;
  const t = String(o['Tanggal Operasi'] || '');
  const r = {id: crypto.randomUUID(), penyulang: String(o.Penyulang).replace(/^([A-Z]+)(\d+)$/, '$1.$2'), kode: o.Kode || '', nama: o.Nama || '', jenis: jenisDari(o['Jenis Aset'], o.Nama || ''), section: num(o.Section || ''), layer: num(o.Layer || ''), lat: +lat.toFixed(7), lon: +lon.toFixed(7), acc: null,
    kon: String(o.Konstruksi || '').split(',').map(s => s.trim()).filter(Boolean), tgl: /^\d{5}(\.\d+)?$/.test(t) ? new Date((parseInt(t) - 25569) * 864e5).toISOString().slice(0, 10) : t, kap: num(o.Kapasitas || ''), jur: num(o['Jumlah Jurusan'] || ''), merk: o.Merk || '', vendor: o.Vendor || '', seri: o['Nomor Seri'] || '', ket: o.Keterangan || '', foto: []};
  r.ulp = cfg.ulp && penyulangUlp(cfg.ulp).includes(r.penyulang) ? cfg.ulp : ulpDari(r.penyulang, cfg.ulp || 'Gunungsitoli'); // NS.03 dll. masuk ke ULP yang sedang dipilih
  const lama = r.penyulang.replace('.', ''); // nama lama "GST03.01" disamakan dengan penyulang "GST.03"
  if (r.jenis === 'jtm_tiang' && r.nama.startsWith(lama + '.')) r.nama = r.penyulang + r.nama.slice(lama.length);
  return uraiKet(r); // kategori, tanpa kode, petunjuk, LVC kembali ke isiannya masing-masing
}
// Jenis aset ditebak dari kata pertama yang dikenali; bila tidak ada, dianggap tiang.
const TEBAK = [[/\bfco\b[^\n]*\blat/i, 'jtm_fco_lat'], [/\bfco\b/i, 'jtm_fco_jar'], [/\blbs\s*-?\s*m(otori[sz]ed)?\b/i, 'jtm_lbsm'], [/\blbs\b/i, 'jtm_lbs'], [/\brec(loser)?\b/i, 'jtm_recloser'], [/\bds\b/i, 'jtm_ds'],
  [/\b(la|arrester|penangkal petir)\b/i, 'jtm_penangkal_petir'], [/\bgsw\b/i, 'jtm_gsw'], [/\bfiohl\b/i, 'jtm_fiohl'], [/\bpmcb\b/i, 'jtm_pmcb'], [/\bgh\b|gardu hubung/i, 'jtm_gh'], [/\bgi\b|gardu induk/i, 'jtm_gi'], [/\b(trafo|trf|gardu)\b/i, 'jtm_gardu']]; // trafo dengan kode gardu di lapangan = gardu
function tebakJenis(teks) {
  let jenis = 'jtm_tiang', di = Infinity;
  for (const [re, j] of TEBAK) { const m = teks.match(re); if (m && m.index < di) { di = m.index; jenis = j; } }
  return jenis;
}
// Titik dari luar (KMZ, SWMZ): masuk ke ULP dan penyulang yang sedang dipilih. o: {lat, lon, nama, teks, petunjuk}
function dariTitik(o) {
  const lat = +o.lat, lon = +o.lon, nama = String(o.nama || '').trim(), teks = String(o.teks || '').replace(/\s+/g, ' ').trim();
  if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180) || (!lat && !lon)) return null;
  const jenis = tebakJenis([o.petunjuk, nama, teks].filter(Boolean).join(' ')), angka = /^\d+$/.test(nama);
  const kon = (`${nama} ${teks}`.toUpperCase().match(/\b[CB]\d{1,2}\b/g) || []).filter(k => KONSTRUKSI.includes(k)).slice(0, 2); // "C1 C1" = 2P
  // "8.LBS Pendopo" menjadi "LBS Pendopo"; "37.C1 Gs204 Trafo Ompong" menjadi "Trafo Ompong" (konstruksi dan kode sudah dicatat terpisah)
  const bersih = s => s.replace(/^\d+\s*[.)\-]\s*/, '').replace(/\b[CB]\d{1,2}\b/gi, k => KONSTRUKSI.includes(k.toUpperCase()) ? '' : k)
    .replace(isGardu(jenis) ? /\b[a-z]{2}\s?\d{1,3}\b/i : /$^/, '').replace(/\s+/g, ' ').trim();
  const kode = isGardu(jenis) ? formatKode((`${nama} ${teks}`.match(/\b[a-z]{2}\s?\d{1,3}\b/i) || [''])[0], true) : '';
  const r = {id: crypto.randomUUID(), ulp: cfg.ulp, penyulang: cfg.penyulang, section: cfg.section, layer: cfg.layer, jenis, kode, nama: '', kon, kap: '', jur: '', tgl: '', merk: '', vendor: '', seri: '', ket: '', foto: [], lat: +lat.toFixed(7), lon: +lon.toFixed(7), acc: null};
  if (jenis === 'jtm_tiang') r.ket = [angka ? '' : nama, teks].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join(' · '); // nomor tiang dibuat otomatis
  else { const asal = angka || !nama ? teks || nama : nama; r.nama = bersih(asal).slice(0, 80); r.ket = teks && teks !== asal ? teks : ''; }
  if (isGardu(jenis) && !r.nama) r.nama = r.kode;
  return r;
}
// SW Maps: titik foto (photos + points) dan fitur titik (features + points + atribut)
async function dariSwmz(z) {
  const nm = z.names.find(n => /\.swm2?$/i.test(n)); if (!nm) throw Error('Proyek SW Maps tidak ditemukan di file ini.');
  const db = bacaSqlite(await z.bytes(nm)), pts = db.points || [], out = [];
  const berkas = p => { const b = String(p || '').split(/[\\/]/).pop(); return b ? z.names.find(n => n.split('/').pop() === b) : null; };
  const isi = (o, ...ks) => { for (const k of ks) if (o?.[k] != null && o[k] !== '') return o[k]; return ''; };
  for (const ft of db.photos || []) {
    const p = pts.find(x => x.fid === ft.uuid); if (!p) continue;
    out.push({o: {lat: p.lat, lon: p.lon, teks: ft.remarks}, foto: [berkas(ft.photo_path)].filter(Boolean), t: p.time || 0});
  }
  const lapisan = db.feature_layers || [], medan = db.attribute_fields || [], nilai = db.attribute_values || [];
  for (const ft of db.features || []) {
    const titik = pts.filter(x => x.fid === ft.uuid); if (titik.length !== 1) continue; // garis dan area dilewati
    const lid = isi(ft, 'layer_id', 'layer'), l = lapisan.find(x => [x.uuid, x.id, x.layer_id, x.name].includes(lid)) || {};
    const foto = [], teks = [String(isi(ft, 'remarks'))];
    for (const v of nilai.filter(v => isi(v, 'item_id', 'fid', 'feature_id') === ft.uuid)) {
      const fid = isi(v, 'field_id', 'field'), m = medan.find(a => [a.uuid, a.id, a.field_id, a.field_name].includes(fid)) || {}, val = String(isi(v, 'value'));
      if (!val) continue;
      if (/photo|image|foto/i.test(isi(m, 'field_type', 'type')) || /\.(jpe?g|png)$/i.test(val)) foto.push(...val.split(/[;,|]/).map(berkas).filter(Boolean));
      else teks.push(`${isi(m, 'field_name', 'name') || 'Isian'}: ${val}`);
    }
    out.push({o: {lat: titik[0].lat, lon: titik[0].lon, nama: isi(ft, 'name'), teks: teks.filter(Boolean).join('; '), petunjuk: isi(l, 'name')}, foto, t: titik[0].time || 0});
  }
  return out.sort((a, b) => a.t - b.t);
}
// KMZ/KML: titik (Point) beserta foto yang dirujuk di deskripsinya
async function dariKml(doc, z) {
  const tags = (n, t) => [...n.getElementsByTagNameNS('*', t)], anak = (n, t) => [...n.children].find(c => c.localName === t)?.textContent.trim() || '';
  const out = [];
  for (const pm of tags(doc, 'Placemark')) {
    const pt = tags(pm, 'Point')[0]; if (!pt) continue;
    const [lon, lat] = (tags(pt, 'coordinates')[0]?.textContent || '').trim().split(',').map(Number);
    const data = Object.fromEntries([...tags(pm, 'Data').map(d => [d.getAttribute('name'), tags(d, 'value')[0]?.textContent ?? '']), ...tags(pm, 'SimpleData').map(d => [d.getAttribute('name'), d.textContent])]);
    const html = new DOMParser().parseFromString(anak(pm, 'description'), 'text/html');
    const foto = z ? [...html.querySelectorAll('img')].map(i => { const s = decodeURIComponent(i.getAttribute('src') || ''); return z.names.find(n => n === s || n.split('/').pop() === s.split('/').pop()); }).filter(Boolean) : [];
    html.querySelectorAll('br,p,tr,div').forEach(e => e.append(' '));
    const folder = []; for (let p = pm.parentElement; p; p = p.parentElement) if (p.localName === 'Folder') folder.push(anak(p, 'name'));
    out.push(data['Jenis Aset'] && data.Penyulang ? {baris: {...data, Latitude: data.Latitude || lat, Longitude: data.Longitude || lon}, foto}
      : {o: {lat, lon, nama: anak(pm, 'name'), teks: html.body.textContent, petunjuk: folder.join(' ')}, foto});
  }
  return out;
}
// GPX: titik (wpt). GPX dari aplikasi ini membawa isian template di deskripsinya.
function dariGpx(doc) {
  return [...doc.getElementsByTagNameNS('*', 'wpt')].map(w => {
    const t = n => [...w.children].find(c => c.localName === n)?.textContent.trim() || '', lat = w.getAttribute('lat'), lon = w.getAttribute('lon');
    const isi = Object.fromEntries(t('desc').split('; ').map(x => x.split(': ')).filter(x => x.length === 2));
    return isi['Jenis Aset'] && isi.Penyulang ? {baris: {...isi, Nama: t('name'), Latitude: lat, Longitude: lon}, foto: []}
      : {o: {lat, lon, nama: t('name'), teks: t('desc') || t('cmt'), petunjuk: t('type')}, foto: []};
  });
}
// Lokasi GPS dan waktu pengambilan dari data EXIF foto JPG. Hasil: {lat, lon, t} atau null.
function exifJpg(u8) {
  try {
    const v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    if (v.getUint16(0) !== 0xFFD8) return null;
    let t = -1;
    for (let p = 2; p + 10 < u8.length;) {
      if (u8[p] !== 0xFF) return null;
      const m = u8[p + 1];
      if (m === 0xDA || m === 0xD9) return null;
      if (m === 0xE1 && v.getUint32(p + 4) === 0x45786966) { t = p + 10; break; } // "Exif"
      p += 2 + v.getUint16(p + 2);
    }
    if (t < 0) return null;
    const le = v.getUint16(t) === 0x4949, u16 = o => v.getUint16(t + o, le), u32 = o => v.getUint32(t + o, le);
    const ifd = o => { const n = u16(o), m = {}; for (let i = 0; i < n; i++) { const e = o + 2 + i * 12; m[u16(e)] = {type: u16(e + 2), n: u32(e + 4), at: e + 8}; } return m; };
    const nilai = x => {
      if (!x) return null;
      const off = (x.type === 5 ? 8 : x.type === 3 ? 2 : x.type === 4 ? 4 : 1) * x.n > 4 ? u32(x.at) : x.at;
      if (x.type === 2) return new TextDecoder().decode(u8.subarray(t + off, t + off + x.n)).replace(/\0[\s\S]*$/, '');
      if (x.type === 5) return Array.from({length: x.n}, (_, i) => u32(off + i * 8) / u32(off + i * 8 + 4));
      return x.type === 4 ? u32(x.at) : null;
    };
    const d0 = ifd(u32(4)), out = {};
    if (d0[0x8825]) {
      const g = ifd(nilai(d0[0x8825])), deg = a => a && a[0] + (a[1] || 0) / 60 + (a[2] || 0) / 3600;
      out.lat = deg(nilai(g[2])) * (/S/i.test(nilai(g[1])) ? -1 : 1);
      out.lon = deg(nilai(g[4])) * (/W/i.test(nilai(g[3])) ? -1 : 1);
    }
    const ex = d0[0x8769] && ifd(nilai(d0[0x8769])), w = (ex && nilai(ex[0x9003])) || nilai(d0[0x0132]);
    const m = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec(w || '');
    if (m) out.t = new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime();
    return out;
  } catch { return null; }
}
// Foto dari galeri: tiap foto ber-GPS jadi titik. Foto berurutan yang berjarak 6 m atau kurang dijadikan satu aset.
async function dariJpg(files, lapor) {
  const isi = [];
  for (const [i, file] of files.entries()) {
    lapor(`Membaca lokasi foto ${i + 1} dari ${files.length}…`);
    const e = exifJpg(new Uint8Array(await file.slice(0, 256 * 1024).arrayBuffer())) || {};
    isi.push({file, lat: e.lat, lon: e.lon, t: e.t || file.lastModified, ada: Number.isFinite(e.lat) && Number.isFinite(e.lon) && (e.lat || e.lon)});
  }
  const jarak = (a, b) => { const k = Math.PI / 180, x = (b.lon - a.lon) * k * Math.cos((a.lat + b.lat) / 2 * k), y = (b.lat - a.lat) * k; return Math.hypot(x, y) * 6371000; };
  const out = [];
  let grup = null, akhir = null;
  for (const f of isi.filter(x => x.ada).sort((a, b) => a.t - b.t)) {
    if (grup && grup.foto.length < MAX_FOTO && jarak(grup.o, f) <= 6 && f.t - akhir.t <= 15 * 60000) grup.foto.push(f.file);
    else out.push(grup = {o: {lat: f.lat, lon: f.lon, nama: '', teks: ''}, foto: [f.file]});
    akhir = f;
  }
  return {daftar: out, tanpaGps: isi.filter(x => !x.ada).length};
}
const fileJpg = f => /\.jpe?g$/i.test(f.name) || f.type === 'image/jpeg';
async function importFile(file, lapor = () => {}) {
  const ext = Array.isArray(file) ? 'jpg' : file.name.split('.').pop().toLowerCase();
  let daftar, z = null, tanpaGps = 0;
  if (ext === 'jpg') ({daftar, tanpaGps} = await dariJpg(file, lapor));
  else if (ext === 'xlsx') daftar = (await readXlsx(file)).filter(o => Object.entries(o).some(([k, v]) => k !== '__foto' && v)).map(o => ({baris: o, foto: o.__foto}));
  else if (ext === 'kml') daftar = await dariKml(new DOMParser().parseFromString(await file.text(), 'application/xml'));
  else if (ext === 'gpx') daftar = dariGpx(new DOMParser().parseFromString(await file.text(), 'application/xml'));
  else if (['kmz', 'swmz', 'zip'].includes(ext)) {
    z = await bukaZip(file);
    const kml = z.names.find(n => /\.kml$/i.test(n));
    daftar = z.names.some(n => /\.swm2?$/i.test(n)) ? await dariSwmz(z) : kml ? await dariKml(await z.xml(kml), z) : null;
    if (!daftar) throw Error('Isi file tidak dikenali.');
  } else throw Error('Jenis file ini tidak didukung. Pilih .xlsx, .kmz, .kml, .swmz, .gpx, atau foto .jpg.');
  if (daftar.some(d => d.o) && !cfg.penyulang) throw Error('Pilih ULP dan penyulang dulu di Lokasi kerja, lalu muat lagi.');
  const kunci = r => [r.penyulang, jenisOf(r.jenis).excel, r.nama, r.lat, r.lon].join('|');
  const kunciTitik = r => [ulpRec(r), r.penyulang, r.jenis, r.lat.toFixed(6), r.lon.toFixed(6)].join('|');
  const ada = new Set(recs.map(kunci)), adaTitik = new Set(recs.map(kunciTitik)), add = [], nomor = {};
  let skip = 0, bad = 0, nf = 0;
  for (const d of daftar) {
    const r = d.baris ? dariBaris(d.baris) : dariTitik(d.o);
    if (!r) { bad++; continue; }
    if (d.baris ? ada.has(kunci(r)) : adaTitik.has(kunciTitik(r))) { skip++; continue; }
    if (!d.baris && r.jenis === 'jtm_tiang') { // nomor tiang melanjutkan urutan penyulang di ULP ini
      const p = r.penyulang; nomor[p] ??= parseInt(nextName(p, r.ulp).slice(p.length + 1));
      r.nama = `${p}.${String(nomor[p]++).padStart(2, '0')}`;
    }
    ada.add(kunci(r)); adaTitik.add(kunciTitik(r)); r.buat = Date.now() + add.length / 1000; r.ubah = Date.now();
    add.push([r, (d.foto || []).slice(0, MAX_FOTO), d.t]); nf += r.fotoN = Math.min(MAX_FOTO, d.foto?.length || 0);
  }
  let i = 0;
  for (const [r, foto, waktu] of add) {
    for (const f of foto) {
      lapor(`Memuat foto ${++i} dari ${nf}…`);
      try {
        const data = typeof f === 'string' ? await z.bytes(f) : f;
        // waktu dan lokasi pengambilan: dari data kamera di foto, atau waktu titik di file; bila tidak ada, tidak dicap
        const u8 = data instanceof Blob ? new Uint8Array(await data.slice(0, 256 * 1024).arrayBuffer()) : data, e = exifJpg(u8) || {};
        const info = {t: e.t || (waktu > 1e12 ? waktu : waktu > 1e9 ? waktu * 1000 : undefined), waktuImpor: Date.now(), ...(Number.isFinite(e.lat) && (e.lat || e.lon) && {lat: +e.lat.toFixed(7), lon: +e.lon.toFixed(7)})};
        const {blob} = await kecilkan(new Blob([data]), SISI_SIMPAN, MUTU_SIMPAN), fid = crypto.randomUUID();
        await dbDo(s => s.put({id: fid, blob, ...info}), 'foto'); r.foto.push(fid);
      } catch { /* foto rusak dilewati */ }
    }
    delete r.fotoN;
  }
  const baru = add.map(([r]) => r);
  recs.push(...baru);
  for (const r of baru) if (r.dariNama !== undefined) { // sambungan cabang dari Excel
    const a = recs.find(x => x.penyulang === r.penyulang && ulpRec(x) === ulpRec(r) && namaTitik(x) === r.dariNama);
    if (a && a !== r) { r.dari = a.id; r.kunci = true; } else r.ket = ['Sambung dari ' + r.dariNama, r.ket].filter(Boolean).join(' · ');
    delete r.dariNama;
  }
  if (baru.length) await dbDo(s => { baru.forEach(r => s.put(r)); }).catch(e => { recs = recs.filter(r => !baru.includes(r)); throw e; });
  refresh();
  if (map && baru.length) map.fitBounds(baru.map(r => [r.lat, r.lon]), {padding: [30, 30], maxZoom: 18});
  return {add: baru.length, skip, bad, tanpaGps, foto: baru.reduce((s, r) => s + r.foto.length, 0)};
}
$('file').onchange = async e => {
  const files = [...e.target.files]; e.target.value = ''; if (!files.length) return;
  // Semua foto JPG dimuat bersama supaya foto berdekatan bisa digabung; file lain satu per satu.
  const jpg = files.filter(fileJpg), tugas = [...files.filter(f => !fileJpg(f)), ...(jpg.length ? [jpg] : [])];
  const t = {add: 0, foto: 0, skip: 0, bad: 0, tanpaGps: 0}, gagal = [];
  for (const [i, f] of tugas.entries()) {
    const nama = Array.isArray(f) ? `${f.length} foto` : f.name, awal = tugas.length > 1 ? `File ${i + 1} dari ${tugas.length}: ` : '';
    toast(awal + 'Membaca ' + nama + '…');
    try { const r = await importFile(f, s => toast(awal + s)); for (const k in t) t[k] += r[k] || 0; }
    catch (x) { gagal.push(`${nama}: ${x?.message || 'tidak bisa dibaca'}`); }
  }
  const pesan = [];
  if (t.add || t.skip || !gagal.length) pesan.push(`${t.add} data dimuat` + (t.foto ? ` dengan ${t.foto} foto` : '') + (t.skip ? `, ${t.skip} sudah ada` : '') + (t.bad ? `, ${t.bad} tanpa koordinat dilewati` : '') + '.');
  if (t.tanpaGps) pesan.push(`${t.tanpaGps} foto tidak menyimpan lokasi GPS, dilewati.`);
  if (gagal.length) pesan.push('Tidak bisa dibaca: ' + gagal.join('; '));
  toast(pesan.join(' '));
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
document.querySelectorAll('[data-close]').forEach(b => b.onclick ||= () => b.closest('dialog').close()); // Tutup isian aset sudah punya gerakan turun sendiri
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
  if (!cfg.trafoGardu) { // sekali saja: yang dulu dicatat lewat tombol Trafo sebenarnya gardu
    const ubah = recs.filter(r => r.jenis === 'jtm_trafo'); ubah.forEach(r => r.jenis = 'jtm_gardu');
    if (ubah.length) dbDo(s => { ubah.forEach(r => s.put(r)); }).catch(() => {});
    cfg.trafoGardu = true; saveCfg();
  }
  const draf = bacaDraf();
  bersihkanFoto(draf?.f).catch(() => {});
  refresh(); aturKamera(); mintaIzin();
  if (map && recs.length) { const mine = recs.filter(r => r.penyulang === cfg.penyulang); map.fitBounds((mine.length ? mine : recs).map(r => [r.lat, r.lon]), {padding: [30, 30], maxZoom: 18}); }
  cekHari();
  const buka = new URLSearchParams(location.search).get('buka');
  if (draf) { bukaDraf(draf); toast('Isian yang belum disimpan dibuka lagi.'); }
  else if (!cfg.penyulang) openCtx();
  else if (buka === 'data') $('data').click();
  else if (buka === 'excel') $('exp').click();
  navigator.storage?.persist?.();
  if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
