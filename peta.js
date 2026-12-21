'use strict';
/* Halaman Peta aset: titik dan garis jaringan per penyulang, dengan ekspor Excel, KMZ (dengan garis), dan PDF.
   Dimuat sesudah app.js dan memakai data serta fungsi di sana (recs, meter, ulpRec, ekspor, dll.). */

/* ---------- Sambungan jaringan ----------
   Semua aset (tiang, gardu, FCO, LBS, GH, GI, …) adalah titik jaringan.
   r.dari  = id titik asal di penyulang yang sama; '' = awal jaringan.
   r.kunci = sambungan itu dipastikan pengguna (diubah di peta, dikonfirmasi di Periksa jaringan, atau dimuat dari Excel).
   r.awalP = titik awal penyulang (sumber), dipilih di Periksa jaringan.
   Sambungan tanpa kunci hanya petunjuk (r.dari yang diisi otomatis saat pencatatan). Jaringan disusun ulang dari titik awal:
   - aset (bukan tiang) sejauh ≤ 5 m dari tiang menempel di tiang itu dan tidak dihitung sebagai sambungan;
   - jaringan "ditumbuhkan" dari titik awal dengan selalu menyambung titik termurah lebih dulu. Murahnya menurut jarak, dengan
     keringanan untuk sambungan saat pencatatan dan nomor tiang berurutan; arah lurus didahulukan; cabang wajar di tiang C7
     atau 2P dan dihindari di tiang lain; tiang C4 saja adalah ujung (hanya satu sambungan);
   - titik yang tidak terjangkau menjadi kelompok terpisah (pulau) dengan titik awalnya sendiri.
   Hasilnya tidak bergantung pada urutan pencatatan. */
const JARAK_URUT = 400;      // meter; batas tebakan untuk tiang bernomor berurutan atau sambungan saat pencatatan
const JARAK_TEBAK = 150;     // meter; batas tebakan lain
const JARAK_OTOMATIS = 300;  // meter; batas titik asal untuk aset yang baru dicatat
const SATU_TIANG = 5;        // meter; aset sejauh ini dianggap di tiang yang sama
const PLONG_PANJANG = 80;    // meter; plong (jarak antar tiang) standar 50 m, lebih dari ini diperiksa
const SUMBER_P = ['jtm_gi', 'jtm_gh'];
const WARNA_P = ['#e6194b', '#1f6fd1', '#2ca02c', '#ff7f0e', '#9467bd', '#00a6b8', '#8c564b', '#e377c2', '#7f7f00', '#000075', '#469990', '#d62728'];
const ujungC4 = t => t.jenis === 'jtm_tiang' && t.kon?.length > 0 && t.kon.every(k => k === 'C4');
const adaC4 = t => !!t.kon?.includes('C4');
const cabangBoleh = t => !!(t.kon?.includes('C7') || t.kon?.length > 1); // C7 (simpang 3 atau 4) atau 2P
const nomorTiang = t => { const m = /(\d+)\D*$/.exec(t.nama || ''); return m ? +m[1] : NaN; };
const terkunci = t => !!t.kunci && t.dari !== undefined;
const namaTitik = r => r.nama || r.kode || jenisOf(r.jenis).nama;
const satuPenyulang = r => recs.filter(x => x.penyulang === r.penyulang && ulpRec(x) === ulpRec(r));

// Graf satu penyulang: induk tiap titik, kelompok (komp: titik → titik awal kelompoknya), titik awal tiap kelompok, dan ruas [[asal, tujuan], …].
// Hasil hitungan disimpan menurut sidik data, jadi pemanggilan berulang murah.
const grafSimpan = new Map();
function sidikGraf(rs) {
  let a = 2166136261, b = 5381;
  for (const t of rs) {
    const s = `${t.id}|${t.dari ?? '~'}|${t.kunci ? 1 : 0}${t.awalP ? 1 : 0}|${t.lat},${t.lon}|${t.jenis}|${t.nama}|${(t.kon || []).join()}|${t.buat};`;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = (Math.imul(b, 33) + c) | 0; }
  }
  return rs.length + ':' + (a >>> 0) + ':' + (b >>> 0);
}
function grafPenyulang(rs) {
  const k = sidikGraf(rs);
  let h = grafSimpan.get(k);
  if (!h) { h = hitungGraf(rs); grafSimpan.set(k, h); if (grafSimpan.size > 60) grafSimpan.delete(grafSimpan.keys().next().value); }
  const byId = new Map(rs.map(t => [t.id, t])), induk = new Map(), deg = new Map(), komp = new Map();
  for (const [b, a] of h.par) { const x = byId.get(b), y = byId.get(a); induk.set(x, y); if (meter(x, y) > SATU_TIANG) [x, y].forEach(z => deg.set(z, (deg.get(z) || 0) + 1)); }
  for (const [b, a] of h.komp) komp.set(byId.get(b), byId.get(a));
  return {induk, deg, komp, akar: h.akar.map(i => byId.get(i)), ruas: [...induk].map(([b, a]) => [a, b])};
}
function hitungGraf(rs) {
  const n = rs.length; if (!n) return {par: [], komp: [], akar: []};
  const idx = new Map(rs.map((t, i) => [t.id, i]));
  const lat0 = rs.reduce((s, t) => s + t.lat, 0) / n, kx = 111320 * Math.cos(lat0 * Math.PI / 180), ky = 110574;
  const X = rs.map(t => t.lon * kx), Y = rs.map(t => t.lat * ky), nom = rs.map(nomorTiang);
  const jarak = (i, j) => Math.hypot(X[i] - X[j], Y[i] - Y[j]);
  const tiang = rs.map(t => t.jenis === 'jtm_tiang'), sumber = rs.map(t => SUMBER_P.includes(t.jenis));
  // -2 = bebas (ditebak), -1 = awal terkunci, ≥ 0 = indeks induk terkunci
  const kunciKe = rs.map((t, i) => { if (!terkunci(t) && !t.awalP) return -2; if (t.dari === '' || t.awalP) return -1; const j = idx.get(t.dari); return j === undefined || j === i ? -2 : j; });
  const tetap = Array.from({length: n}, () => []); // anak yang masuk bersama induknya: sambungan terkunci dan aset yang menempel
  const jaring = new Uint8Array(n).fill(1);       // 0 = aset yang menempel di tiang (bukan titik jaringan sendiri)
  for (let i = 0; i < n; i++) if (kunciKe[i] >= 0) tetap[kunciKe[i]].push(i);
  for (let i = 0; i < n; i++) {
    if (tiang[i] || sumber[i] || kunciKe[i] !== -2) continue;
    let j0 = -1, d0 = SATU_TIANG;
    for (let j = 0; j < n; j++) if (tiang[j]) { const d = jarak(i, j); if (d <= d0) { d0 = d; j0 = j; } }
    if (j0 >= 0) { jaring[i] = 0; tetap[j0].push(i); }
  }
  const par = new Int32Array(n).fill(-1), masuk = new Uint8Array(n), deg = new Int32Array(n), anakN = new Int32Array(n), komp = new Int32Array(n).fill(-1);
  const best = new Float64Array(n).fill(Infinity), bp = new Int32Array(n).fill(-1);
  const bebas = []; for (let i = 0; i < n; i++) if (jaring[i] && kunciKe[i] === -2) bebas.push(i);
  const pohon = [];
  const biaya = (a, b) => {
    const c = jarak(a, b), ta = rs[a], tb = rs[b];
    const urut = tiang[a] && tiang[b] && Math.abs(nom[a] - nom[b]) === 1;
    const tunjuk = tb.dari === ta.id || ta.dari === tb.id; // sambungan saat pencatatan (ke arah mana pun)
    if (c > (urut || tunjuk ? JARAK_URUT : JARAK_TEBAK)) return Infinity;
    if (c > SATU_TIANG && tiang[b] && ujungC4(ta) && deg[a] >= 1) return Infinity; // kabel tidak berlanjut ke tiang lain sesudah C4 (gardu di ujung tetap boleh)
    let f = 1;
    if (tunjuk || urut) f *= .75; // urutan pencatatan hanya penguat: lompatan survei tidak boleh mengalahkan tetangga yang dekat
    if (!tiang[a]) f *= 1.5; // jalur jarang lewat gardu atau peralatan yang berdiri sendiri
    if (c > SATU_TIANG) {
      if (anakN[a] >= 1 && !cabangBoleh(ta)) f *= 2; // cabang di tiang bukan C7 atau 2P
      if (anakN[a] >= 3) f *= 2;
      const p = par[a];
      if (p >= 0 && jarak(p, a) > SATU_TIANG) { // garis lurus didahulukan
        const cos = ((X[a] - X[p]) * (X[b] - X[a]) + (Y[a] - Y[p]) * (Y[b] - Y[a])) / (jarak(p, a) * c);
        const sudut = Math.acos(Math.max(-1, Math.min(1, cos)));
        f *= cabangBoleh(ta) ? (sudut > 2.4 ? 1.6 : 1) : 1 + sudut / Math.PI * .8;
      }
    }
    return c * f;
  };
  const masukkan = (i0, p0, akar) => {
    const st = [[i0, p0]];
    while (st.length) {
      const [i, p] = st.pop(); if (masuk[i]) continue;
      masuk[i] = 1; par[i] = p; komp[i] = akar;
      if (p >= 0 && jarak(i, p) > SATU_TIANG) { deg[i]++; deg[p]++; anakN[p]++; }
      if (jaring[i]) { pohon.push(i); for (const j of bebas) if (!masuk[j]) { const c = biaya(i, j); if (c < best[j]) { best[j] = c; bp[j] = i; } } }
      for (const j of tetap[i]) st.push([j, i]);
    }
  };
  const tumbuh = akar => {
    for (;;) {
      let j = -1, m = Infinity;
      for (const x of bebas) if (!masuk[x] && best[x] < m) { m = best[x]; j = x; }
      if (j < 0) return;
      const c = biaya(bp[j], j);
      if (c > m + 1e-9) { // biaya naik karena induknya sudah bercabang: cari induk termurah lagi
        best[j] = Infinity; bp[j] = -1;
        for (const a of pohon) { const cc = biaya(a, j); if (cc < best[j]) { best[j] = cc; bp[j] = a; } }
        continue;
      }
      masukkan(j, bp[j], akar);
    }
  };
  // Urutan titik awal: dipilih pengguna, awal terkunci, GI/GH, awal saat pencatatan, lalu tiang bernomor terkecil
  const semua = [...Array(n).keys()], waktu = i => rs[i].buat || 0, bebasJ = i => jaring[i] && kunciKe[i] === -2;
  const calon = [
    ...semua.filter(i => rs[i].awalP),
    ...semua.filter(i => kunciKe[i] === -1 && !rs[i].awalP),
    ...semua.filter(i => sumber[i] && kunciKe[i] === -2),
    ...semua.filter(i => bebasJ(i) && rs[i].dari === '').sort((a, b) => waktu(a) - waktu(b)),
    ...semua.filter(bebasJ).sort((a, b) => tiang[b] - tiang[a] || (nom[a] || 1e9) - (nom[b] || 1e9) || waktu(a) - waktu(b)),
    ...semua // sisa: sambungan terkunci yang berputar
  ];
  const akar = [];
  for (const i of calon) if (!masuk[i]) { akar.push(i); masukkan(i, -1, i); tumbuh(i); }
  const out = {par: [], komp: [], akar: akar.map(i => rs[i].id)};
  for (let i = 0; i < n; i++) { if (par[i] >= 0) out.par.push([rs[i].id, rs[par[i]].id]); out.komp.push([rs[i].id, rs[komp[i]].id]); }
  return out;
}
const ruasPenyulang = rs => grafPenyulang(rs).ruas;

// Titik asal untuk aset baru:
// 1. aset di tiang yang sama (≤ 5 m): titik yang terakhir dicatat di situ;
// 2. titik terakhir yang dicatat di penyulang itu, bila dekat dan bukan ujung C4 yang sudah tersambung;
// 3. selain itu titik terdekat yang masih bisa disambung.
function dariOtomatis(r) {
  const rs = satuPenyulang(r).filter(t => t.id !== r.id); if (!rs.length) return '';
  const {deg} = grafPenyulang(rs);
  const penuh = x => rs.some(y => ujungC4(y) && (deg.get(y) || 0) >= 1 && meter(x, y) <= SATU_TIANG);
  const terbaru = a => a.reduce((m, t) => !m || (t.buat || 0) > (m.buat || 0) ? t : m, null);
  const disini = terbaru(rs.filter(t => meter(t, r) <= SATU_TIANG)); if (disini) return disini.id;
  const akhir = terbaru(rs);
  if (akhir && meter(akhir, r) <= JARAK_OTOMATIS) {
    if (!penuh(akhir)) return akhir.id;
    if (ujungC4(r)) return ''; // sesudah ujung kabel, C4 berikutnya adalah awal kabel baru
  }
  let dekat = null, d0 = JARAK_OTOMATIS;
  for (const t of rs) { const d = meter(t, r); if (d < d0 && !penuh(t)) { d0 = d; dekat = t; } }
  return dekat ? dekat.id : '';
}
// Untuk kolom Keterangan di Excel: "Sambung dari …" atau "Awal jaringan" ditulis hanya di titik yang tebakannya akan berbeda
// saat file dimuat kembali, supaya jaringan dari Excel sama persis. Dihitung berulang karena titik yang ditulis
// (dan terkunci saat dimuat) ikut mengubah tebakan titik lain.
let sambungCache = null;
function tokenSambung(r) {
  if (!sambungCache) {
    sambungCache = new Map(); setTimeout(() => { sambungCache = null; });
    const per = new Map();
    for (const t of recs) { const k = ulpRec(t) + '|' + t.penyulang; (per.get(k) || per.set(k, []).get(k)).push(t); }
    for (const rs of per.values()) {
      const asli = grafPenyulang(rs).induk, ind = t => asli.get(t) || null, tulis = new Set();
      for (let ulang = 0; ulang < 8; ulang++) {
        const salin = rs.map(t => ({...t, dari: tulis.has(t) ? ind(t)?.id ?? '' : t.awalP ? '' : undefined, kunci: tulis.has(t) || !!t.awalP, asli: t}));
        const g = grafPenyulang(salin).induk; let tambah = false;
        for (const s of salin) if (!tulis.has(s.asli) && (g.get(s)?.asli || null) !== ind(s.asli)) { tulis.add(s.asli); tambah = true; }
        if (!tambah) break;
      }
      for (const t of tulis) sambungCache.set(t, ind(t) ? 'Sambung dari ' + namaTitik(ind(t)) : 'Awal jaringan');
    }
  }
  return sambungCache.get(r) || '';
}
// Penghantar yang berlaku di titik asal r (penghantar tercatat terdekat ke arah sumber). Graf dihitung sekali per penyulang per ekspor.
let indukCache = null;
function indukTerhitung(r) {
  if (!indukCache) {
    indukCache = new Map(); setTimeout(() => { indukCache = null; });
    const per = new Map();
    for (const t of recs) { const k = ulpRec(t) + '|' + t.penyulang; (per.get(k) || per.set(k, []).get(k)).push(t); }
    for (const rs of per.values()) for (const [b, a] of grafPenyulang(rs).induk) indukCache.set(b, a);
  }
  return indukCache.get(r) || null;
}
function hantarEfektif(r, induk = indukTerhitung) {
  for (let x = r, n = 0; x && n < 20000; x = induk(x), n++) if (x.hantar) return x.hantar;
  return '';
}
const hantarInduk = r => { const a = indukTerhitung(r); return a ? hantarEfektif(a) : ''; };
const ketSambung = r => r.awalP ? '' : tokenSambung(r);
const panjangRuas =ruas => ruas.reduce((s, [a, b]) => s + meter(a, b), 0);
const kmTeks = m => (m / 1000).toLocaleString('id', {maximumFractionDigits: 2}) + ' km';

/* ---------- Saringan ---------- */
let pPeta = null, lapisPeta = null, lapisDasar = null, petaU = '', sambungMode = null;
const petaSembunyi = new Set(), petaJenis = new Set(['tiang', 'gardu', 'lain', 'garis']);
const KEL = [['tiang', 'Tiang'], ['gardu', 'Gardu'], ['lain', 'Peralatan'], ['garis', 'Garis']];
const kelJenis = r => r.jenis === 'jtm_tiang' ? 'tiang' : isGardu(r.jenis) ? 'gardu' : 'lain';
const petaDaftarP = () => unik(recs.filter(r => ulpRec(r) === petaU).map(r => r.penyulang));
const warnaP = p => WARNA_P[Math.max(0, petaDaftarP().indexOf(p)) % WARNA_P.length];
const petaPs = () => petaDaftarP().filter(p => !petaSembunyi.has(p));
// Saringan tambahan: tanggal pencatatan dan section (kosong = semua)
let petaDari = '', petaSampai = '', petaLain = false;
const petaSec = new Set();
const tglRec = r => new Date(r.buat || 0).toLocaleDateString('sv');
const lolosLain = r => (!petaDari || tglRec(r) >= petaDari) && (!petaSampai || tglRec(r) <= petaSampai) && (!petaSec.size || petaSec.has(+r.section));
const petaDasar = () => recs.filter(r => ulpRec(r) === petaU && !petaSembunyi.has(r.penyulang) && lolosLain(r));
const petaTampil = () => petaDasar().filter(r => petaJenis.has(kelJenis(r)));
// Garis dihitung dari seluruh tiang penyulang, lalu hanya ruas yang kedua ujungnya lolos saringan yang digambar
function petaGaris() {
  if (!petaJenis.has('garis')) return [];
  const ada = new Set(petaDasar());
  return petaPs().map(p => ({p, warna: warnaP(p), ruas: ruasPenyulang(recs.filter(r => ulpRec(r) === petaU && r.penyulang === p)).filter(([a, b]) => ada.has(a) && ada.has(b))})).filter(g => g.ruas.length);
}

// Ruas yang dilewati beberapa penyulang digambar sejajar: indeks dan jumlah penyulang di ruas yang sama.
const kunciTitikP = t => t.lat.toFixed(6) + ',' + t.lon.toFixed(6);
function ruasSejajar(garis) {
  const grup = new Map();
  for (const g of garis) for (const [a, b] of g.ruas) {
    const ka = kunciTitikP(a), kb = kunciTitikP(b), balik = ka > kb, k = balik ? kb + '|' + ka : ka + '|' + kb;
    (grup.get(k) || grup.set(k, []).get(k)).push({g, a: balik ? b : a, b: balik ? a : b, anak: b}); // urutan ujung seragam supaya geser sejajarnya searah
  }
  const out = [];
  for (const arr of grup.values()) { arr.sort((x, y) => natural(x.g.p, y.g.p)); arr.forEach((x, i) => out.push({...x, i, n: arr.length})); }
  return out;
}
// Geser garis tegak lurus sejauh o piksel; pa, pb = {x, y}
function geserGaris(pa, pb, o) {
  const dx = pb.x - pa.x, dy = pb.y - pa.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l * o, ny = dx / l * o;
  return [{x: pa.x + nx, y: pa.y + ny}, {x: pb.x + nx, y: pb.y + ny}];
}

function renderFilterPeta() {
  const us = ulpAda(), ps = petaDaftarP();
  $('pF').innerHTML = (us.length > 1 ? `<div class="chips gulir">${us.map(u => `<button data-pu="${esc(u)}" class="${u === petaU ? 'on' : ''}">ULP ${esc(u)}</button>`).join('')}</div>` : '')
    + `<div class="chips gulir">${ps.map(p => { const n = recs.filter(r => ulpRec(r) === petaU && r.penyulang === p).length; return `<button data-pp="${esc(p)}" class="warnaP${petaSembunyi.has(p) ? ' mati' : ''}" aria-pressed="${!petaSembunyi.has(p)}"><i style="background:${warnaP(p)}"></i>${esc(p)} <small>${n}</small></button>`; }).join('')}</div>`
    + `<div class="chips gulir">${KEL.map(([k, t]) => `<button data-pj="${k}" class="${petaJenis.has(k) ? 'on' : ''}" aria-pressed="${petaJenis.has(k)}">${t}</button>`).join('')}<button data-plain class="${petaDari || petaSampai || petaSec.size ? 'on' : ''}" aria-expanded="${petaLain}">Tanggal, section ${petaLain ? '▴' : '▾'}</button></div>`
    + (petaLain ? `<div id="pLain"><div><label for="pDari">Dicatat dari</label><input type="date" id="pDari" value="${petaDari}"></div><div><label for="pSampai">sampai</label><input type="date" id="pSampai" value="${petaSampai}"></div></div>
      <div class="chips gulir"><button data-psec="" class="${petaSec.size ? '' : 'on'}">Semua section</button>${unik(recs.filter(r => ulpRec(r) === petaU).map(r => String(r.section))).map(s => `<button data-psec="${s}" class="${petaSec.has(+s) ? 'on' : ''}">S${s}</button>`).join('')}${petaDari || petaSampai ? '<button data-ptgl>Hapus tanggal</button>' : ''}</div>` : '');
  const n = petaTampil().length;
  $('pXlsx').disabled = $('pKmz').disabled = $('pPdf').disabled = $('pSld').disabled = !n; angkaTombol('pXlsx', n); angkaTombol('pKmz', n);
}
$('pF').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if ('pu' in b.dataset) { petaU = b.dataset.pu; petaSembunyi.clear(); petaSec.clear(); }
  else if ('pp' in b.dataset) { const p = b.dataset.pp; petaSembunyi.has(p) ? petaSembunyi.delete(p) : petaSembunyi.add(p); }
  else if ('pj' in b.dataset) { const k = b.dataset.pj; petaJenis.has(k) ? petaJenis.delete(k) : petaJenis.add(k); }
  else if ('plain' in b.dataset) petaLain = !petaLain;
  else if ('psec' in b.dataset) { const s = b.dataset.psec; if (!s) petaSec.clear(); else petaSec.has(+s) ? petaSec.delete(+s) : petaSec.add(+s); }
  else if ('ptgl' in b.dataset) petaDari = petaSampai = '';
  const geser = $('pF').scrollTop; renderFilterPeta(); $('pF').scrollTop = geser;
  pPeta?.invalidateSize(); gambarPeta('pu' in b.dataset);
};
$('pF').onchange = e => {
  if (e.target.id === 'pDari') petaDari = e.target.value; else if (e.target.id === 'pSampai') petaSampai = e.target.value; else return;
  renderFilterPeta(); gambarPeta(true);
};
$('peta').onclick = () => bukaPeta(cfg.ulp && recs.some(r => ulpRec(r) === cfg.ulp) ? cfg.ulp : '');

/* ---------- Peta di layar ---------- */
function bukaPeta(u, p) {
  petaU = u || pilihUlpAda(cfg.ulp); petaSembunyi.clear();
  if (p) petaDaftarP().forEach(x => x !== p && petaSembunyi.add(x)); // dari Data aset yang sedang menyaring satu penyulang
  sambungMode = null; $('pInfo').hidden = true;
  renderFilterPeta(); $('dPeta').showModal();
  if (!window.L) { $('petaAset').innerHTML = '<p class="kosongPeta">Peta belum termuat karena tidak ada internet. Excel dan KMZ tetap bisa dibuat.</p>'; return; }
  if (!pPeta) {
    pPeta = L.map('petaAset', {preferCanvas: true, zoomControl: false, maxZoom: 20});
    pPeta.attributionControl.setPrefix(false).setPosition('bottomleft');
    lapisPeta = L.layerGroup().addTo(pPeta);
    pPeta.on('zoomend', () => gambarPeta());
    pPeta.on('click', e => { if (sambungMode) pilihDekat(e.latlng); });
    $('pBase').onclick = () => { cfg.basePeta = BERIKUT[cfg.basePeta || 'osm']; saveCfg(); dasarPeta(); };
  }
  dasarPeta();
  setTimeout(() => { pPeta.invalidateSize(); gambarPeta(true); }, 50);
}
function dasarPeta() {
  lapisDasar?.remove();
  const b = cfg.basePeta || 'osm', ubin = (u, n) => L.tileLayer(u, {maxZoom: 20, maxNativeZoom: n, crossOrigin: 'anonymous'});
  lapisDasar = L.layerGroup(URL_UBIN[b].map(u => ubin(u, b === 'osm' ? 19 : 17))).addTo(pPeta);
  pPeta.attributionControl._attributions = {}; pPeta.attributionControl.addAttribution(ATRIBUSI[b]);
  const [i, t] = NAMA_BASE[BERIKUT[b]]; $('pBase').innerHTML = ikon(i) + t;
}
const URL_UBIN = {
  osm: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
  sat: [ESRI + 'World_Imagery/MapServer/tile/{z}/{y}/{x}'],
  hyb: [ESRI + 'World_Imagery/MapServer/tile/{z}/{y}/{x}', ESRI + 'Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}', ESRI + 'Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}']
};
const ATRIBUSI = {osm: '© OpenStreetMap', sat: 'Citra © Esri', hyb: 'Citra dan label © Esri'};

function gambarPeta(pas) {
  if (!pPeta || !$('dPeta').open) return;
  if (pas || !pPeta._loaded) { // arahkan peta ke aset yang tampil, sebelum menggambar
    const t = petaTampil().length ? petaTampil() : recs.filter(r => ulpRec(r) === petaU);
    if (t.length) pPeta.fitBounds(t.map(r => [r.lat, r.lon]), {padding: [30, 30], maxZoom: 18, animate: false});
    else pPeta.setView(map?._loaded ? map.getCenter() : [1.29, 97.62], 13);
  }
  lapisPeta.clearLayers(); // sesudah fitBounds: zoomend di dalamnya sudah ikut menggambar
  const GAP = 5, sorot = sambungMode?.t || cek?.sorot;
  for (const {g, a, b, i, n, anak} of ruasSejajar(petaGaris())) {
    const [pa, pb] = geserGaris(pPeta.latLngToLayerPoint([a.lat, a.lon]), pPeta.latLngToLayerPoint([b.lat, b.lon]), (i - (n - 1) / 2) * GAP);
    const ll = [pPeta.layerPointToLatLng(L.point(pa.x, pa.y)), pPeta.layerPointToLatLng(L.point(pb.x, pb.y))];
    const redup = sambungMode && sorot.penyulang !== g.p; // saat mengubah sambungan, penyulang lain diredupkan
    const tebak = cek && !terkunci(anak); // Periksa jaringan: sambungan tebakan putus-putus
    L.polyline(ll, {color: g.warna, weight: 4, opacity: redup ? .25 : .95, interactive: false, dashArray: tebak ? '8 7' : null}).addTo(lapisPeta);
    // garis tak terlihat yang lebar supaya ruas mudah diketuk
    L.polyline(ll, {color: '#000', weight: 22, opacity: 0, bubblingMouseEvents: false}).on('click', e => klikRuas(anak === b ? a : b, anak, g, e)).addTo(lapisPeta); // asal → anak
  }
  if (cek) gambarTandaCek(); // tanda masalah dan titik awal (cek.js)
  if (sorot) L.circleMarker([sorot.lat, sorot.lon], {radius: 15, color: '#ffd21f', weight: 4, fill: false, interactive: false}).addTo(lapisPeta);
  const daftar = petaTampil(), sudah = new Set(), tumpuk = {};
  for (const r of daftar) {
    const ll = [r.lat, r.lon], j = jenisOf(r.jenis);
    if (r.jenis === 'jtm_tiang') {
      const k = kunciTitikP(r); if (sudah.has(k)) continue; sudah.add(k); // tiang bersama cukup satu titik
      L.circleMarker(ll, {radius: 6, color: '#14181f', weight: 2, fillColor: warnaP(r.penyulang), fillOpacity: 1, bubblingMouseEvents: false}).on('click', e => klikTitik(r, e)).addTo(lapisPeta);
    } else {
      const kode = r.tanpaKode ? j.kode + '?' : j.kode, warna = r.tanpaKode ? '#e65100' : j.warna, k = kunciTitikP(r), m = tumpuk[k] = (tumpuk[k] || 0) + 1, w = 16 + kode.length * 8;
      L.marker(ll, {icon: L.divIcon({className: '', iconSize: [w, 22], iconAnchor: [w / 2, 10 + m * 24], html: `<div class="pin" style="background:${warna};height:22px">${esc(kode)}</div>`})}).on('click', e => klikTitik(r, e)).addTo(lapisPeta);
    }
  }
  if (pPeta.getZoom() >= 18) { // nama tiang saat diperbesar
    const bt = pPeta.getBounds(), lbl = new Set();
    daftar.filter(r => r.jenis === 'jtm_tiang' && bt.contains([r.lat, r.lon])).slice(0, 200).forEach(r => {
      const k = kunciTitikP(r); if (lbl.has(k)) return; lbl.add(k);
      const nama = daftar.filter(x => x.jenis === 'jtm_tiang' && kunciTitikP(x) === k).sort((a, c) => a.layer - c.layer).map(x => esc(x.nama)).join(' / ');
      L.tooltip({permanent: true, direction: 'bottom', offset: [0, 7], className: 'lbl'}).setLatLng([r.lat, r.lon]).setContent(nama).addTo(lapisPeta);
    });
  }
}

/* ---------- Ketuk titik: keterangan dan ubah sambungan ---------- */
const indukDari = t => grafPenyulang(satuPenyulang(t)).induk.get(t) || null;
function teksAsal(t) {
  const a = indukDari(t);
  if (a) return meter(a, t) <= SATU_TIANG ? 'di tiang yang sama dengan ' + namaTitik(a) : 'sambung dari ' + namaTitik(a) + (terkunci(t) && t.dari === a.id ? '' : ' (tebakan)');
  return t.awalP ? 'titik awal penyulang' : terkunci(t) ? 'awal jaringan' : 'awal kelompok (tebakan)';
}
const tombolSambung = t => `<div class="row"><button data-sb="ubah" data-id="${esc(t.id)}">Ubah sambungan</button><button data-sb="putus" data-id="${esc(t.id)}">Jadikan awal</button></div>
  <div class="row"><button data-sb="lateral" data-id="${esc(t.id)}">${t.lateral ? 'Lateral: ' + esc(t.lateral) : 'Beri nama lateral'}</button></div>`;
function klikTitik(r, e) {
  if (sambungMode) return pilihDekat(e?.latlng || L.latLng(r.lat, r.lon));
  const k = kunciTitikP(r), di = recs.filter(x => ulpRec(x) === petaU && !petaSembunyi.has(x.penyulang) && kunciTitikP(x) === k)
    .sort((a, b) => (a.jenis !== 'jtm_tiang') - (b.jenis !== 'jtm_tiang') || a.layer - b.layer);
  const html = di.map(t => `<div class="pp"><b style="border-left:5px solid ${warnaP(t.penyulang)};padding-left:6px">${esc(namaTitik(t))}</b> <small>${t.jenis === 'jtm_tiang' ? `Layer ${t.layer} · ${esc(t.kon.join(', '))}` : esc(ringkas(t))}<br>${esc(teksAsal(t))}</small>${tombolSambung(t)}</div>`).join('');
  L.popup({maxWidth: 290}).setLatLng([r.lat, r.lon]).setContent(html).openOn(pPeta);
}
// Ketuk garis: keterangan ruas, ubah asal titik ujungnya, atau putuskan
function klikRuas(a, b, g, e) {
  if (sambungMode) return pilihDekat(e.latlng);
  L.popup({maxWidth: 290}).setLatLng(e.latlng).setContent(`<div class="pp"><b style="border-left:5px solid ${g.warna};padding-left:6px">${esc(g.p)}</b> <small>${Math.round(meter(a, b))} m</small><br>${esc(namaTitik(a))} → <b>${esc(namaTitik(b))}</b>
    <div class="row"><button data-sb="ubah" data-id="${esc(b.id)}">Ubah asal ${esc(namaTitik(b))}</button><button data-sb="putus" data-id="${esc(b.id)}">Putuskan ruas</button></div></div>`).openOn(pPeta);
}
$('petaAset').addEventListener('click', async e => {
  const b = e.target.closest('[data-sb]'); if (!b) return;
  const t = recs.find(x => x.id === b.dataset.id); if (!t) return;
  pPeta.closePopup();
  if (b.dataset.sb === 'putus') return simpanSambung(t, '');
  if (b.dataset.sb === 'lateral') { // nama cabang untuk SLD, di titik pertama cabang
    const v = prompt(`Nama lateral yang dimulai di ${namaTitik(t)} (kosongkan untuk menghapus):`, t.lateral || 'Lat. ');
    if (v === null) return;
    const baru = v.trim().replace(/^Lat\.?\s*$/i, '');
    return ubahJaring([t], () => { if (baru) t.lateral = baru; else delete t.lateral; });
  }
  mulaiPilih(t, 'asal');
});
/* Mode memilih titik di peta. mode: 'asal' (titik asal untuk t), 'lanjut' (titik lanjutan dari ujung t), 'awal' (titik awal penyulang t) */
function mulaiPilih(t, mode) {
  sambungMode = {t, mode};
  const teks = {asal: `Ketuk titik asal untuk <b>${esc(namaTitik(t))}</b>`, lanjut: `Ketuk titik yang tersambung sesudah <b>${esc(namaTitik(t))}</b>`, awal: 'Ketuk titik awal penyulang (GH, PMT keluaran, atau tiang pertama)'}[mode];
  $('pInfo').hidden = false;
  $('pInfo').innerHTML = `<span>${teks} (${esc(t.penyulang)}). Ketukan cukup di dekatnya.</span><button data-batal>Batal</button>`;
  gambarPeta();
}
$('pInfo').onclick = e => { if (e.target.closest('[data-batal]')) { sambungMode = null; $('pInfo').hidden = true; gambarPeta(); } };
// Saat memilih, ketukan di mana saja memilih titik penyulang itu yang terdekat di layar (paling jauh 44 px)
function pilihDekat(ll) {
  const {t, mode} = sambungMode, p0 = pPeta.latLngToContainerPoint(ll);
  let pilih = null, d0 = 44;
  for (const x of satuPenyulang(t)) {
    if (x === t && mode !== 'awal') continue;
    const d = p0.distanceTo(pPeta.latLngToContainerPoint([x.lat, x.lon])) - (x.jenis === 'jtm_tiang' ? 2 : 0); // tiang didahulukan bila berimpit
    if (d < d0) { d0 = d; pilih = x; }
  }
  if (!pilih) return toast(`Ketuk lebih dekat ke titik penyulang ${t.penyulang}.`);
  const hilir = (atas, bawah) => { for (let x = bawah, n = 0; x && n < 5000; x = indukDari(x), n++) if (x === atas) return true; return false; };
  if (mode === 'asal' && hilir(t, pilih)) return toast(`${namaTitik(pilih)} ada di hilir ${namaTitik(t)}. Pilih titik lain, atau ubah asal ${namaTitik(pilih)} dulu.`, '', null, 5000);
  if (mode === 'lanjut' && hilir(pilih, t)) return toast(`${namaTitik(pilih)} ada di hulu ${namaTitik(t)}. Pilih titik lain.`, '', null, 5000);
  sambungMode = null; $('pInfo').hidden = true;
  if (mode === 'asal') hubungkan(pilih, t);
  else if (mode === 'lanjut') hubungkan(t, pilih);
  else jadikanAwal(pilih);
}
// Arah sambungan terkunci dibalik dari x sampai titik awal kelompoknya, supaya x bisa menjadi titik awal atau disambung ke tempat lain
function balikJalur(x) {
  const jalur = []; for (let y = x, n = 0; y && n < 20000; y = indukDari(y), n++) jalur.push(y);
  const kunci = jalur.map(terkunci), awal = jalur.at(-1);
  return () => {
    for (let i = jalur.length - 1; i > 0; i--) { jalur[i].dari = jalur[i - 1].id; if (kunci[i - 1]) jalur[i].kunci = true; else delete jalur[i].kunci; }
    if (awal !== x) delete awal.awalP;
  };
}
// Sambungkan bawah dari atas. Di kelompok yang sama: bawah (dengan hilirnya) pindah induk.
// Antar kelompok: kelompok yang bukan kelompok utama (titik awal penyulang) yang menyesuaikan, arahnya dibalik dari titik sambungnya.
function hubungkan(atas, bawah) {
  const g = grafPenyulang(satuPenyulang(bawah)), ka = g.komp.get(atas), kb = g.komp.get(bawah);
  if (ka === kb) return simpanSambung(bawah, atas.id);
  if (kb.awalP || (!ka.awalP && g.akar.indexOf(kb) < g.akar.indexOf(ka))) [atas, bawah] = [bawah, atas];
  const balik = balikJalur(bawah), kel = satuPenyulang(bawah);
  return ubahJaring(kel, () => { balik(); bawah.dari = atas.id; bawah.kunci = true; delete bawah.awalP; }, `${namaTitik(bawah)} sekarang tersambung dari ${namaTitik(atas)}.`);
}
function jadikanAwal(x) {
  const balik = balikJalur(x), kel = satuPenyulang(x);
  return ubahJaring(kel, () => { kel.forEach(t => delete t.awalP); balik(); x.dari = ''; x.kunci = true; x.awalP = true; }, `${namaTitik(x)} menjadi titik awal ${x.penyulang}.`);
}
// Ubah beberapa aset sekaligus dengan tombol Urungkan. ubah: fungsi yang mengubah aset-aset itu.
const SIFAT_JARING = ['dari', 'kunci', 'awalP', 'ruasOk', 'ujung', 'lateral'];
async function ubahJaring(ts0, ubah, pesan) {
  const foto = t => Object.fromEntries(SIFAT_JARING.map(k => [k, t[k]])), sama = (a, b) => SIFAT_JARING.every(k => a[k] === b[k]);
  const semua = ts0.map(t => [t, foto(t)]);
  ubah();
  const lama = semua.filter(([t, o]) => !sama(o, t)), ts = lama.map(([t]) => t); // hanya yang benar-benar berubah yang disimpan
  if (!ts.length) { setelahUbahJaring(); return true; }
  const pulih = () => lama.forEach(([t, o]) => SIFAT_JARING.forEach(k => o[k] === undefined ? delete t[k] : t[k] = o[k]));
  const now = Date.now(); ts.forEach(t => t.ubah = now);
  try { await dbDo(s => ts.forEach(t => s.put(t))); } catch { pulih(); toast('Gagal menyimpan sambungan.'); return false; }
  setelahUbahJaring();
  if (pesan) toast(pesan, 'Urungkan', async () => { pulih(); await dbDo(s => ts.forEach(t => s.put(t))); setelahUbahJaring(); });
  return true;
}
const setelahUbahJaring = () => { if (cek) renderCek(); gambarPeta(); };
function simpanSambung(t, dari) {
  const a = recs.find(x => x.id === dari);
  return ubahJaring([t], () => { t.dari = dari; t.kunci = true; }, a ? `${namaTitik(t)} sekarang tersambung dari ${namaTitik(a)}.` : `${namaTitik(t)} dijadikan awal jaringan.`);
}

/* ---------- Ekspor dari halaman peta (yang sedang tampil) ---------- */
function labelPeta() {
  const ps = petaPs(), semua = ps.length === petaDaftarP().length;
  return semua ? labelFile(petaU, '') : ps.length <= 3 ? `ULP ${petaU} ${ps.join(' ')}` : `ULP ${petaU} ${ps.length} penyulang`;
}
const urutEkspor = () => { const ada = new Set(petaTampil()); return recsFor(petaU, '').filter(r => ada.has(r)); };
$('pXlsx').onclick = async e => {
  const t = Date.now(), semuaJenis = KEL.every(([k]) => k === 'garis' || petaJenis.has(k));
  if (await ekspor('xlsx', urutEkspor(), labelPeta(), e.currentTarget) && semuaJenis) petaPs().forEach(p => exported(t, petaU, p));
};
$('pKmz').onclick = e => ekspor('kmz', urutEkspor(), labelPeta(), e.currentTarget, petaGaris());
$('pPdf').onclick = () => periksaLalu(petaU, petaPs(), 'pdf', () => { renderPdf(); $('dPdf').showModal(); }, true); // sesudah Periksa jaringan (cek.js)

/* ---------- PDF peta ---------- */
cfg.pdf ||= {kertas: 'A3', base: 'osm'};
function renderPdf() {
  const o = cfg.pdf;
  $('dpB').innerHTML = `<h3>Ukuran kertas</h3>${pilihan('kertas', [['A3', 'A3'], ['A4', 'A4']], o.kertas, 2)}<p><small>File A3 tetap bisa dicetak di kertas A4: pilih "Sesuaikan dengan kertas" di pengaturan cetak.</small></p>
  <h3>Peta dasar</h3>${pilihan('base', [['osm', 'Jalan'], ['sat', 'Satelit'], ['hyb', 'Hybrid']], o.base, 3)}
  <p>Isi: ${petaPs().length} penyulang, ${petaTampil().length} aset${petaJenis.has('garis') ? ', dengan garis jaringan' : ''}. Arah kertas (tegak atau mendatar) menyesuaikan bentuk jaringan.</p>
  <p><small>Peta dasar diunduh saat PDF dibuat. Tanpa internet, hanya bagian peta yang pernah dibuka di HP ini yang tampil.</small></p>`;
}
$('dpB').onclick = e => { const b = e.target.closest('button[data-k]'); if (!b) return; cfg.pdf[b.dataset.k] = b.dataset.v; saveCfg(); renderPdf(); };
$('dpBuat').onclick = async e => {
  const b = e.currentTarget, isi = b.innerHTML; b.disabled = true;
  try {
    const file = await buatPdfPeta(cfg.pdf, s => b.textContent = s);
    $('dPdf').close(); bagikan(file);
  } catch (x) { toast('Gagal membuat PDF. ' + (x?.message || '')); }
  finally { b.disabled = false; b.innerHTML = isi; }
};

// Mercator: koordinat dunia 0..1
const dunX = lon => (lon + 180) / 360;
const dunY = lat => { const s = Math.sin(lat * Math.PI / 180); return .5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };
async function ambilUbin(url) {
  try { const r = await fetch(url, {mode: 'cors'}); if (!r.ok) throw 0; return await createImageBitmap(await r.blob()); } catch { return null; }
}
async function buatPdfPeta(o, lapor) {
  const daftar = petaTampil(), garis = petaGaris(), titik = [...daftar, ...garis.flatMap(g => g.ruas.flat())];
  if (!titik.length) throw Error('Tidak ada aset yang tampil.');
  let x0 = 1, x1 = 0, y0 = 1, y1 = 0;
  for (const t of titik) { const x = dunX(t.lon), y = dunY(t.lat); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const lebar = Math.max(x1 - x0, 1e-7), tinggi = Math.max(y1 - y0, 1e-7), lanskap = lebar >= tinggi;
  const mm = o.kertas === 'A4' ? [297, 210] : [420, 297], [pw, ph] = lanskap ? mm : [mm[1], mm[0]];
  const DPI = 150, W = Math.round(pw / 25.4 * DPI), H = Math.round(ph / 25.4 * DPI), S = DPI / 120; // S: skala huruf dan garis, ukuran cetaknya sama di A3 dan A4 (nama tiang ±8 pt)
  const M = Math.round(45 * S), atas = Math.round(150 * S), bawah = Math.round(60 * S), area = {x: M, y: atas, w: W - 2 * M, h: H - atas - bawah};
  let skala = Math.min(area.w / lebar, area.h / tinggi) * .88;
  skala = Math.min(skala, 256 * 2 ** 19);
  const native = o.base === 'osm' ? 19 : 17, zt = Math.max(1, Math.min(native, Math.floor(Math.log2(skala / 256)))), ubin = skala / 2 ** zt;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const ke = (x, y) => ({x: area.x + area.w / 2 + (x - cx) * skala, y: area.y + area.h / 2 + (y - cy) * skala});
  const keT = t => ke(dunX(t.lon), dunY(t.lat));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);

  // Peta dasar
  g.save(); g.beginPath(); g.rect(area.x, area.y, area.w, area.h); g.clip(); g.fillStyle = '#e8eaed'; g.fillRect(area.x, area.y, area.w, area.h);
  const n2 = 2 ** zt, tx0 = Math.floor((cx - area.w / 2 / skala) * n2), tx1 = Math.floor((cx + area.w / 2 / skala) * n2), ty0 = Math.floor((cy - area.h / 2 / skala) * n2), ty1 = Math.floor((cy + area.h / 2 / skala) * n2);
  const tugas = [];
  for (const u of URL_UBIN[o.base]) for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) if (ty >= 0 && ty < n2) tugas.push({u, tx, ty});
  let selesai = 0, hilang = 0; const hasil = new Array(tugas.length);
  const pekerja = async () => { for (let i; (i = tugas.findIndex((t, k) => !t.ambil && (t.ambil = true))) >= 0;) { const t = tugas[i], x = ((t.tx % n2) + n2) % n2; hasil[i] = await ambilUbin(t.u.replace('{z}', zt).replace('{x}', x).replace('{y}', t.ty)); if (!hasil[i]) hilang++; lapor(`Peta ${++selesai} dari ${tugas.length}`); } };
  await Promise.all(Array.from({length: 6}, pekerja));
  tugas.forEach((t, i) => { if (!hasil[i]) return; const p = ke(t.tx / n2, t.ty / n2); g.drawImage(hasil[i], p.x, p.y, ubin + .5, ubin + .5); });
  lapor('Menggambar jaringan…');

  // Garis jaringan, sejajar bila satu ruas dilewati beberapa penyulang
  g.lineCap = 'round';
  for (const {g: gg, a, b, i, n} of ruasSejajar(garis)) {
    const [pa, pb] = geserGaris(keT(a), keT(b), (i - (n - 1) / 2) * 6 * S);
    g.strokeStyle = '#fff'; g.lineWidth = 8 * S; g.beginPath(); g.moveTo(pa.x, pa.y); g.lineTo(pb.x, pb.y); g.stroke();
  }
  for (const {g: gg, a, b, i, n} of ruasSejajar(garis)) {
    const [pa, pb] = geserGaris(keT(a), keT(b), (i - (n - 1) / 2) * 6 * S);
    g.strokeStyle = gg.warna; g.lineWidth = 4.5 * S; g.beginPath(); g.moveTo(pa.x, pa.y); g.lineTo(pb.x, pb.y); g.stroke();
  }
  // Titik aset
  const tulis = (teks, x, y, ukuran, tebal, warna = '#14181f', rata = 'center') => { g.font = `${tebal ? 'bold ' : ''}${ukuran}px system-ui, Roboto, sans-serif`; g.textAlign = rata; g.lineWidth = Math.max(3, ukuran / 4); g.strokeStyle = '#fff'; g.lineJoin = 'round'; g.strokeText(teks, x, y); g.fillStyle = warna; g.fillText(teks, x, y); };
  const tiang = daftar.filter(r => r.jenis === 'jtm_tiang'), sudah = new Set(), namaTiang = tiang.length <= 160;
  for (const r of tiang) {
    const k = kunciTitikP(r); if (sudah.has(k)) continue; sudah.add(k);
    const p = keT(r); g.beginPath(); g.arc(p.x, p.y, 6 * S, 0, 7); g.fillStyle = warnaP(r.penyulang); g.fill(); g.lineWidth = 2.2 * S; g.strokeStyle = '#14181f'; g.stroke();
    if (namaTiang) tulis(tiang.filter(x => kunciTitikP(x) === k).sort((a, c) => a.layer - c.layer).map(x => x.nama).join(' / '), p.x, p.y + 22 * S, Math.round(13 * S), false);
  }
  const tumpuk = {};
  for (const r of daftar.filter(r => r.jenis !== 'jtm_tiang')) {
    const j = jenisOf(r.jenis), kode = r.tanpaKode ? j.kode + '?' : j.kode, warna = r.tanpaKode ? '#e65100' : j.warna, k = kunciTitikP(r), m = tumpuk[k] = (tumpuk[k] || 0) + 1;
    const p = keT(r), h = 26 * S; g.font = `bold ${Math.round(14 * S)}px system-ui, sans-serif`; const w = g.measureText(kode).width + 14 * S, y = p.y - 12 * S - m * (h + 4 * S);
    g.fillStyle = warna; g.strokeStyle = '#fff'; g.lineWidth = 2.5 * S; g.beginPath(); g.roundRect(p.x - w / 2, y, w, h, 5 * S); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(kode, p.x, y + h / 2); g.textBaseline = 'alphabetic';
    const nama = r.nama && r.nama !== kode ? r.nama : ''; if (nama) tulis(nama, p.x + w / 2 + 6 * S, y + h / 2 + 5 * S, Math.round(13 * S), true, '#14181f', 'left');
  }
  g.restore();
  g.strokeStyle = '#14181f'; g.lineWidth = 2 * S; g.strokeRect(area.x, area.y, area.w, area.h);

  // Arah utara dan skala
  const ux = area.x + area.w - 60 * S, uy = area.y + 70 * S;
  g.fillStyle = '#14181f'; g.beginPath(); g.moveTo(ux, uy - 40 * S); g.lineTo(ux + 16 * S, uy + 10 * S); g.lineTo(ux, uy); g.lineTo(ux - 16 * S, uy + 10 * S); g.closePath(); g.fill();
  tulis('U', ux, uy + 38 * S, Math.round(22 * S), true);
  const latT = Math.atan(Math.sinh(Math.PI * (1 - 2 * cy))) * 180 / Math.PI, mpp = 40075016.686 * Math.cos(latT * Math.PI / 180) / skala; // meter per piksel
  const target = 220 * S * mpp, dasar = 10 ** Math.floor(Math.log10(target)), panjang = [1, 2, 5, 10].map(f => f * dasar).filter(v => v <= target).pop() || dasar, px = panjang / mpp;
  const sx = area.x + area.w - px - 30 * S, sy = area.y + area.h - 30 * S;
  g.fillStyle = '#fffe'; g.fillRect(sx - 12 * S, sy - 34 * S, px + 24 * S, 46 * S);
  g.fillStyle = '#14181f'; g.fillRect(sx, sy, px, 6 * S); g.fillRect(sx, sy - 8 * S, 2 * S, 14 * S); g.fillRect(sx + px - 2 * S, sy - 8 * S, 2 * S, 14 * S);
  tulis(panjang >= 1000 ? panjang / 1000 + ' km' : panjang + ' m', sx + px / 2, sy - 10 * S, Math.round(16 * S), true);

  // Keterangan (legenda) di sudut kiri bawah peta
  const baris = garis.length ? garis : petaPs().map(p => ({p, warna: warnaP(p), ruas: []}));
  const fz = Math.round(15 * S), lh = 26 * S, simbol = [['tiang', 'Tiang (warna sesuai penyulang)'], ['gdu', 'Gardu'], ['gdu?', 'Gardu tanpa kode'], ['alat', 'Peralatan (FCO, LBS, DS, …)']];
  const kotakW = 430 * S, kotakH = 48 * S + baris.length * lh + 14 * S + simbol.length * lh;
  const kx = area.x + 14 * S, ky = area.y + area.h - kotakH - 14 * S;
  g.fillStyle = '#fffffff0'; g.strokeStyle = '#14181f'; g.lineWidth = 1.5 * S; g.fillRect(kx, ky, kotakW, kotakH); g.strokeRect(kx, ky, kotakW, kotakH);
  g.textAlign = 'left'; g.fillStyle = '#14181f'; g.font = `bold ${Math.round(17 * S)}px system-ui, sans-serif`; g.fillText('KETERANGAN', kx + 14 * S, ky + 30 * S);
  g.font = `${fz}px system-ui, sans-serif`;
  baris.forEach((b, i) => {
    const y = ky + 48 * S + i * lh + lh / 2, nt = daftar.filter(r => r.jenis === 'jtm_tiang' && r.penyulang === b.p).length;
    g.strokeStyle = b.warna; g.lineWidth = 5 * S; g.beginPath(); g.moveTo(kx + 14 * S, y); g.lineTo(kx + 64 * S, y); g.stroke();
    g.fillStyle = '#14181f'; g.font = `bold ${fz}px system-ui, sans-serif`; g.fillText(b.p, kx + 76 * S, y + 5 * S);
    g.font = `${fz}px system-ui, sans-serif`; g.fillText(`${nt} tiang${b.ruas.length ? ' · ' + kmTeks(panjangRuas(b.ruas)) : ''}`, kx + 190 * S, y + 5 * S);
  });
  simbol.forEach(([k, t], i) => {
    const y = ky + 48 * S + baris.length * lh + 14 * S + i * lh + lh / 2, x = kx + 39 * S;
    if (k === 'tiang') { g.beginPath(); g.arc(x, y, 6 * S, 0, 7); g.fillStyle = baris[0]?.warna || '#fff'; g.fill(); g.lineWidth = 2 * S; g.strokeStyle = '#14181f'; g.stroke(); }
    else { const w = 44 * S, h = 20 * S; g.fillStyle = k === 'gdu' ? '#0b5fd0' : k === 'gdu?' ? '#e65100' : '#c62828'; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 4 * S); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `bold ${Math.round(12 * S)}px system-ui, sans-serif`; g.fillText(k === 'alat' ? 'FCO' : k.toUpperCase(), x, y + 4 * S); g.textAlign = 'left'; }
    g.fillStyle = '#14181f'; g.font = `${fz}px system-ui, sans-serif`; g.fillText(t, kx + 76 * S, y + 5 * S);
  });

  // Judul dan catatan kaki
  const ps = petaPs(), tgl = new Date().toLocaleDateString('id', {day: 'numeric', month: 'long', year: 'numeric'});
  g.textAlign = 'left'; g.fillStyle = '#14181f';
  g.font = `bold ${Math.round(34 * S)}px system-ui, sans-serif`; g.fillText('PETA ASET JARINGAN TEGANGAN MENENGAH', M, 58 * S);
  g.font = `${Math.round(21 * S)}px system-ui, sans-serif`;
  const sub = `ULP ${petaU} · Penyulang ${ps.join(', ')}`; g.fillText(sub.length > 150 ? sub.slice(0, 147) + '…' : sub, M, 96 * S);
  g.fillText(`${daftar.length} aset · ${garis.length ? 'panjang jaringan ' + kmTeks(garis.reduce((s, x) => s + panjangRuas(x.ruas), 0)) + ' · ' : ''}dicetak ${tgl}`, M, 128 * S);
  g.font = `${Math.round(14 * S)}px system-ui, sans-serif`; g.fillStyle = '#5a6372';
  g.fillText(`Peta dasar: ${({osm: 'Jalan', sat: 'Satelit', hyb: 'Hybrid'})[o.base]} (${ATRIBUSI[o.base].replace('©', '©')}${o.base === 'osm' ? ' contributors' : ''}) · Panjang jaringan dihitung dari jarak lurus antar tiang · Dibuat dengan Tagging Aset JTM`, M, H - 22 * S);
  if (hilang) { g.fillStyle = '#8a4b00'; g.textAlign = 'right'; g.fillText(`${hilang} bagian peta dasar tidak terunduh`, W - M, H - 22 * S); }

  lapor('Menyimpan PDF…');
  const jpg = new Uint8Array(await (await new Promise(ok => c.toBlob(ok, 'image/jpeg', .9))).arrayBuffer());
  const pt = v => +(v / 25.4 * 72).toFixed(2);
  const nama = namaFile('Peta aset', 'pdf', `${labelPeta()} ${o.kertas}`);
  if (hilang) setTimeout(() => toast(`${hilang} bagian peta dasar tidak terunduh (tidak ada internet?). Titik dan garis tetap lengkap.`), 500);
  return new File([pdfGambar(jpg, W, H, pt(pw), pt(ph))], nama, {type: 'application/pdf'});
}
// PDF satu halaman berisi satu gambar JPEG seukuran halaman
function pdfGambar(jpg, w, h, ptW, ptH) {
  const enc = new TextEncoder(), bagian = [], posisi = []; let pjg = 0;
  const tambah = x => { const b = typeof x === 'string' ? enc.encode(x) : x; bagian.push(b); pjg += b.length; };
  const obj = (n, isi) => { posisi[n] = pjg; tambah(`${n} 0 obj\n${isi}\nendobj\n`); };
  tambah('%PDF-1.4\n%âãÏÓ\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW} ${ptH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  posisi[4] = pjg; tambah(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`); tambah(jpg); tambah('\nendstream\nendobj\n');
  const isi = `q ${ptW} 0 0 ${ptH} 0 0 cm /Im0 Do Q`; obj(5, `<< /Length ${isi.length} >>\nstream\n${isi}\nendstream`);
  const xref = pjg;
  tambah(`xref\n0 6\n0000000000 65535 f \n${[1, 2, 3, 4, 5].map(n => String(posisi[n]).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(bagian, {type: 'application/pdf'});
}
