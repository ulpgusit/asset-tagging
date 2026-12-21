'use strict';
/* Periksa jaringan: muncul otomatis sebelum SLD dan PDF peta dibuat, di halaman Peta aset.
   Per penyulang: titik awal (wajib, diusulkan otomatis), lalu daftar yang perlu dipastikan:
   - kelompok titik yang terpisah dari jaringan utama (pulau);
   - plong lebih dari 80 m (standar 50 m): mungkin ada tiang terlewat;
   - ujung yang bukan C4 (atau 2P dengan C4) dan bukan gardu;
   - cabang: lateral diusulkan namanya dan perlu dikonfirmasi; cabang kecil di tiang bukan C7/2P perlu dipastikan;
   - ruas yang melintas di dekat tiang penyulang lain.
   Semua perbaikan disimpan di aset (lihat peta.js: kunci, awalP, ujung, ruasOk, lateral) dan ikut ke Excel.
   Bila tidak ada yang perlu diperiksa, langsung lanjut tanpa menambah langkah. */

const LINTAS = 8; // meter; tiang penyulang lain sedekat ini dari ruas dianggap dilintasi

function periksaPenyulang(u, p) {
  const rs = recs.filter(r => ulpRec(r) === u && r.penyulang === p);
  const g = grafPenyulang(rs), ind = t => g.induk.get(t) || null;
  const awal = rs.find(r => r.awalP) || null, usulAwal = awal || usulanAwal(rs, g);
  const nempel = t => { const a = ind(t); return !!a && t.jenis !== 'jtm_tiang' && !SUMBER_P.includes(t.jenis) && meter(a, t) <= SATU_TIANG; };
  const host = t => { let x = t; for (let n = 0; x && nempel(x) && n < 100; n++) x = ind(x); return x; };
  const anak = new Map(rs.map(t => [t, []])), tempel = new Map(rs.map(t => [t, []]));
  for (const t of rs) { const a = ind(t); if (!a) continue; if (nempel(t)) tempel.get(host(t)).push(t); else anak.get(host(a)).push(t); }
  const kompUtama = usulAwal ? g.komp.get(usulAwal) : null;
  const utama = t => g.komp.get(t) === kompUtama;
  // urutan dari titik awal ke ujung, lalu jumlah tiang dan panjang tiap cabang
  const urut = [], st = kompUtama ? [kompUtama] : [];
  while (st.length) { const x = st.pop(); urut.push(x); st.push(...anak.get(x)); }
  const nTiang = new Map(), panjang = new Map();
  for (const x of [...urut].reverse()) {
    let nt = x.jenis === 'jtm_tiang' ? 1 : 0, pj = 0;
    for (const c of anak.get(x)) { nt += nTiang.get(c); pj += panjang.get(c) + meter(x, c); }
    nTiang.set(x, nt); panjang.set(x, pj);
  }
  const masalah = [];
  // 1. Kelompok terpisah: diusulkan disambung lewat pasangan titik terdekat
  for (const r0 of g.akar) {
    if (r0 === kompUtama) continue;
    const kel = rs.filter(t => g.komp.get(t) === r0), dalam = kel.filter(t => !nempel(t)), luar = rs.filter(t => g.komp.get(t) !== r0 && !nempel(t));
    let usul = null;
    if (dalam.length * luar.length < 4e6) for (const b of dalam) for (const a of luar) { const d = meter(a, b); if (!usul || d < usul.d) usul = {a, b, d}; }
    masalah.push({k: 'pulau', t: usul?.b || r0, kel, usul});
  }
  // 2–5. Hanya jaringan utama (kelompok terpisah diperiksa sesudah disambung)
  const lain = recs.filter(r => ulpRec(r) === u && r.penyulang !== p && r.jenis === 'jtm_tiang');
  const luas = h => { const m = String(h || '').match(/x\s*(\d+)/); return m ? +m[1] : 0; };
  for (const x of urut) {
    const ch = anak.get(x);
    for (const c of ch) {
      const d = meter(x, c);
      if (d > PLONG_PANJANG && !c.ruasOk) masalah.push({k: 'plong', t: c, a: x, d});
      else if (d > SATU_TIANG * 2 && !c.ruasOk) {
        const t = tiangDilintasi(x, c, lain);
        if (t) masalah.push({k: 'lintas', t: c, a: x, lain: t});
      }
    }
    if (!ch.length && x !== kompUtama && !x.ujung && !adaC4(x) && !isGardu(x.jenis) && !SUMBER_P.includes(x.jenis) && !tempel.get(x).some(a => isGardu(a.jenis)))
      masalah.push({k: 'ujung', t: x});
    if (ch.length >= 2) {
      const nilai = c => [c.lateral ? 0 : 1, luas(hantarEfektif(c, ind)), panjang.get(c) + meter(x, c)];
      const lebih = (a, b) => { const p = nilai(a), q = nilai(b); for (let i = 0; i < 3; i++) if (p[i] !== q[i]) return p[i] > q[i]; return false; };
      const lanjut = ch.reduce((m, c) => !m || lebih(c, m) ? c : m, null);
      const aneh = x.jenis === 'jtm_tiang' && !cabangBoleh(x);
      for (const c of ch) {
        if (c === lanjut) continue;
        const fco = [...tempel.get(x), ...tempel.get(c), c].find(a => a.jenis === 'jtm_fco_lat' || a.jenis === 'jtm_fco_jar');
        if (nTiang.get(c) >= 2 || fco?.jenis === 'jtm_fco_lat') { if (!c.lateral) masalah.push({k: 'lateral', t: c, a: x, aneh, usul: usulLateral(c, fco)}); }
        else if (aneh && !c.ruasOk) masalah.push({k: 'cabang', t: c, a: x});
      }
    }
  }
  const tebak = rs.filter(t => ind(t) && !nempel(t) && !terkunci(t)).length;
  const lateral = rs.filter(t => t.lateral).sort((a, b) => natural(a.lateral, b.lateral));
  return {u, p, rs, g, awal, usulAwal, masalah, tebak, lateral, siap: !!awal && !masalah.length};
}
// Usulan titik awal: GI/GH, recloser atau PMCB, lalu titik awal tebakan kelompok terbesar
function usulanAwal(rs, g) {
  const s = rs.find(r => SUMBER_P.includes(r.jenis)) || rs.find(r => ['jtm_recloser', 'jtm_pmcb'].includes(r.jenis) && !g.induk.get(r));
  if (s) return s;
  const n = new Map(); for (const t of rs) { const k = g.komp.get(t); n.set(k, (n.get(k) || 0) + 1); }
  return g.akar.reduce((m, k) => !m || n.get(k) > n.get(m) ? k : m, null);
}
// Nama lateral: dari FCO di awal cabang bila namanya sudah menyebut lateral, selain itu dari titik pertama cabang
function usulLateral(c, fco) {
  if (fco) { const n = namaTitik(fco); if (/\blat/i.test(n)) return n; if (fco.nama && fco.nama !== fco.kode) return 'Lat. ' + n; }
  return 'Lat. ' + namaTitik(c);
}
// Tiang penyulang lain yang dekat (≤ 8 m) ke ruas a–b, tetapi bukan tiang bersama di ujungnya
function tiangDilintasi(a, b, lain) {
  const k = Math.PI / 180, cx = Math.cos(a.lat * k) * 6371000 * k, cy = 6371000 * k;
  const bx = (b.lon - a.lon) * cx, by = (b.lat - a.lat) * cy, l2 = bx * bx + by * by;
  const pad = LINTAS / cy;
  const [la0, la1] = [Math.min(a.lat, b.lat) - pad, Math.max(a.lat, b.lat) + pad], [lo0, lo1] = [Math.min(a.lon, b.lon) - pad * 1.01, Math.max(a.lon, b.lon) + pad * 1.01];
  for (const t of lain) {
    if (t.lat < la0 || t.lat > la1 || t.lon < lo0 || t.lon > lo1) continue;
    if (meter(a, t) <= SATU_TIANG || meter(b, t) <= SATU_TIANG) continue;
    const px = (t.lon - a.lon) * cx, py = (t.lat - a.lat) * cy, s = (px * bx + py * by) / l2;
    if (s <= 0 || s >= 1) continue;
    if (Math.hypot(px - s * bx, py - s * by) <= LINTAS) return t;
  }
  return null;
}

/* ---------- Panel di Peta aset ---------- */
let cek = null; // {u, ps, jenis, lanjut, dariPeta, aktif, sorot, hasil: Map(p → hasil), simpan}
const LANJUT_CEK = {sld: 'Buat SLD', pdf: 'Lanjut ke PDF'};
function periksaLalu(u, ps, jenis, lanjut, dariPeta) {
  ps = [...ps].sort(natural);
  if (!ps.length) return toast('Belum ada data.');
  const hasil = new Map(ps.map(p => [p, periksaPenyulang(u, p)]));
  if ([...hasil.values()].every(h => h.siap)) { lanjut(ps); return toast(`Jaringan ${ps.length > 1 ? ps.length + ' penyulang' : ps[0]} siap.`, '', null, 2500); }
  if (!dariPeta) bukaPeta(u);
  cek = {u, ps, jenis, lanjut, dariPeta, aktif: ps.find(p => !hasil.get(p).siap), sorot: null, hasil,
    simpan: {sembunyi: new Set(petaSembunyi), jenis: new Set(petaJenis), dari: petaDari, sampai: petaSampai, sec: new Set(petaSec)}};
  petaJenis.clear(); KEL.forEach(([k]) => petaJenis.add(k)); petaDari = petaSampai = ''; petaSec.clear();
  sambungMode = null; $('pInfo').hidden = true; pPeta?.closePopup();
  $('dPeta').classList.add('modeCek'); $('pT').textContent = 'Periksa jaringan'; $('pCek').hidden = false;
  aktifkanCek(cek.aktif);
}
function aktifkanCek(p) {
  cek.aktif = p; cek.sorot = null;
  petaSembunyi.clear(); petaDaftarP().forEach(x => x !== p && petaSembunyi.add(x));
  renderCek(); $('pCek').scrollTop = 0;
  setTimeout(() => { pPeta?.invalidateSize(); gambarPeta(true); }, 30);
}
function tutupCek(lanjut) {
  if (!cek) return;
  const c = cek; cek = null;
  petaSembunyi.clear(); c.simpan.sembunyi.forEach(x => petaSembunyi.add(x));
  petaJenis.clear(); c.simpan.jenis.forEach(x => petaJenis.add(x)); petaDari = c.simpan.dari; petaSampai = c.simpan.sampai; petaSec.clear(); c.simpan.sec.forEach(x => petaSec.add(x));
  sambungMode = null; $('pInfo').hidden = true; pPeta?.closePopup();
  $('dPeta').classList.remove('modeCek'); $('pT').textContent = 'Peta aset'; $('pCek').hidden = true;
  if (c.dariPeta) { renderFilterPeta(); setTimeout(() => { pPeta?.invalidateSize(); gambarPeta(true); }, 30); }
  else if ($('dPeta').open) $('dPeta').close();
  if (lanjut) c.lanjut(c.ps);
}
$('dPeta').addEventListener('close', () => tutupCek(false));

const TEKS_CEK = {
  pulau: h => `<b>${h.kel.length} titik terpisah</b> dari jaringan utama${h.usul ? `. Terdekat: ${esc(namaTitik(h.usul.b))} ke ${esc(namaTitik(h.usul.a))}, ${Math.round(h.usul.d)} m` : ''}`,
  plong: h => `<b>Plong ${Math.round(h.d)} m</b>: ${esc(namaTitik(h.a))} → ${esc(namaTitik(h.t))}. Mungkin ada tiang terlewat.`,
  lintas: h => `<b>Melintas dekat tiang ${esc(h.lain.penyulang)}</b> (${esc(namaTitik(h.lain))}): ${esc(namaTitik(h.a))} → ${esc(namaTitik(h.t))}`,
  ujung: h => `<b>Ujung bukan C4</b>: ${esc(namaTitik(h.t))}${h.t.kon?.length ? ' (' + esc(h.t.kon.join(', ')) + ')' : ''}. Tiang terlewat, atau memang ujung?`,
  cabang: h => `<b>Cabang di ${esc(namaTitik(h.a))}</b> (bukan C7/2P) ke ${esc(namaTitik(h.t))}`,
  lateral: h => `<b>Lateral</b> di ${esc(namaTitik(h.a))} ke ${esc(namaTitik(h.t))}${h.aneh ? ' · tiang bukan C7/2P' : ''}`
};
const AKSI_CEK = {
  pulau: h => [h.usul && ['sambung', `Sambung ${Math.round(h.usul.d)} m`, 'go'], ['asal', 'Pilih di peta']],
  plong: () => [['ok', 'Memang begini'], ['asal', 'Ubah asal']],
  lintas: () => [['ok', 'Memang begini'], ['asal', 'Ubah asal']],
  ujung: () => [['ujung', 'Memang ujung'], ['lanjut', 'Sambungkan']],
  cabang: () => [['ok', 'Memang cabang'], ['asal', 'Ubah asal']],
  lateral: () => [['latok', 'Konfirmasi', 'go'], ['asal', 'Bukan cabang']]
};
function renderCek() {
  if (!cek) return;
  cek.hasil = new Map(cek.ps.map(p => [p, periksaPenyulang(cek.u, p)]));
  const h = cek.hasil.get(cek.aktif), semuaAwal = [...cek.hasil.values()].every(x => x.awal), sisa = [...cek.hasil.values()].reduce((s, x) => s + x.masalah.length, 0);
  const chip = p => { const x = cek.hasil.get(p); return `<button data-ckp="${esc(p)}" class="${p === cek.aktif ? 'on' : ''}">${esc(p)} ${x.siap ? '<span class="ckOk">✓</span>' : `<small>${x.masalah.length + !x.awal}</small>`}</button>`; };
  const awal = h.awal ? `<div class="ck ckAwal"><span>Titik awal: <b>${esc(namaTitik(h.awal))}</b> <span class="ckOk">✓</span></span><div class="row"><button data-ck="lihatAwal">Lihat</button><button data-ck="gantiAwal">Ganti</button></div></div>`
    : h.usulAwal ? `<div class="ck ckAwal perlu"><span><b>Titik awal</b> (usulan): ${esc(namaTitik(h.usulAwal))}. Benar?</span><div class="row"><button class="go" data-ck="awalOk">Benar</button><button data-ck="gantiAwal">Pilih lain</button></div></div>`
    : `<div class="ck ckAwal perlu"><span><b>Titik awal</b> belum ada.</span><div class="row"><button class="go" data-ck="gantiAwal">Pilih di peta</button></div></div>`;
  const item = (m, i) => `<div class="ck${cek.sorot === m.t ? ' pilih' : ''}" data-cki="${i}"><span data-ck="lihat">${TEKS_CEK[m.k](m)}</span>`
    + (m.k === 'lateral' ? `<input data-ckl="${i}" value="${esc(m.usul)}" aria-label="Nama lateral" autocomplete="off">` : '')
    + `<div class="row">${AKSI_CEK[m.k](m).filter(Boolean).map(([a, t, c]) => `<button data-ck="${a}"${c ? ` class="${c}"` : ''}>${t}</button>`).join('')}</div></div>`;
  $('pCek').innerHTML = `<div class="ckIsi">${cek.ps.length > 1 ? `<div class="chips gulir">${cek.ps.map(chip).join('')}</div>` : ''}
    <p class="ckStatus">${h.siap ? `<b class="ckOk">${esc(h.p)} siap.</b>` : `<b>${esc(h.p)}</b>: ${h.masalah.length + !h.awal} perlu dipastikan. Ketuk tulisan untuk melihat di peta.`}</p>
    ${awal}${h.masalah.map(item).join('')}
    ${h.tebak ? `<div class="ck ckInfo"><span>${h.tebak} sambungan masih tebakan (garis putus-putus). Bila garis di peta sudah benar, kunci supaya tidak berubah.</span><div class="row"><button data-ck="kunciSemua">Kunci semua sambungan</button></div></div>` : ''}
    ${h.lateral.length ? `<details class="ckLat"><summary>Lateral terkonfirmasi (${h.lateral.length})</summary>${h.lateral.map(t => `<label for="ckE_${esc(t.id)}">Mulai di ${esc(namaTitik(t))}</label><input id="ckE_${esc(t.id)}" data-cke="${esc(t.id)}" value="${esc(t.lateral)}" autocomplete="off">`).join('')}<p><small>Ubah nama lalu tekan Enter. Kosongkan untuk menghapus.</small></p></details>` : ''}
  </div><div class="ckFoot"><button data-ck="kembali">Kembali</button><button class="go" data-ck="terus" ${semuaAwal ? '' : 'disabled'}>${sisa ? 'Tetap ' + LANJUT_CEK[cek.jenis].replace(/^Lanjut ke/, 'lanjut ke').replace(/^Buat/, 'buat') : LANJUT_CEK[cek.jenis]}</button></div>`
    + (semuaAwal ? '' : `<p class="ckSyarat">Pastikan titik awal ${cek.ps.length > 1 ? 'tiap penyulang ' : ''}dulu.</p>`);
  if (cek.sorot && !h.masalah.some(m => m.t === cek.sorot) && cek.sorot !== (h.awal || h.usulAwal)) cek.sorot = null;
}
function gambarTandaCek() {
  const h = cek.hasil.get(cek.aktif); if (!h) return;
  for (const m of h.masalah) L.circleMarker([m.t.lat, m.t.lon], {radius: 12, color: '#e65100', weight: 3, fill: false, dashArray: m.k === 'lateral' ? '4 4' : null, interactive: false}).addTo(lapisPeta);
  const a = h.awal || h.usulAwal;
  if (a) L.marker([a.lat, a.lon], {interactive: false, icon: L.divIcon({className: '', iconSize: [64, 22], iconAnchor: [32, -12], html: `<div class="pin" style="background:${h.awal ? '#1b7f3b' : '#8a8f98'};height:22px">${h.awal ? 'AWAL' : 'AWAL?'}</div>`})}).addTo(lapisPeta);
}
function lihatCek(t, kel) {
  cek.sorot = t; renderCek();
  if (!pPeta) return;
  if (kel?.length > 1) pPeta.fitBounds([...kel, t].map(r => [r.lat, r.lon]), {padding: [40, 40], maxZoom: 18});
  else pPeta.setView([t.lat, t.lon], Math.max(pPeta.getZoom(), 18));
  gambarPeta();
}
$('pCek').addEventListener('click', async e => {
  const b = e.target.closest('[data-ck],[data-ckp]'); if (!b || !cek) return;
  if ('ckp' in b.dataset) return aktifkanCek(b.dataset.ckp);
  const h = cek.hasil.get(cek.aktif), a = b.dataset.ck, box = b.closest('[data-cki]'), m = box && h.masalah[+box.dataset.cki];
  if (a === 'kembali') return tutupCek(false);
  if (a === 'terus') return tutupCek(true);
  if (a === 'awalOk') return jadikanAwal(h.usulAwal);
  if (a === 'gantiAwal') { const t = h.awal || h.usulAwal || h.rs[0]; return mulaiPilih(t, 'awal'); }
  if (a === 'lihatAwal') return lihatCek(h.awal);
  if (a === 'kunciSemua') {
    const ind = t => h.g.induk.get(t), nempel = t => t.jenis !== 'jtm_tiang' && !SUMBER_P.includes(t.jenis) && meter(ind(t), t) <= SATU_TIANG;
    const ts = h.rs.filter(t => ind(t) && !terkunci(t) && !nempel(t)); // aset yang menempel di tiang tidak perlu dikunci
    return ubahJaring(ts, () => ts.forEach(t => { t.dari = ind(t).id; t.kunci = true; }), `${ts.length} sambungan dikunci.`);
  }
  if (!m) return;
  if (a === 'lihat') return lihatCek(m.t, m.kel);
  if (a === 'sambung') return hubungkan(m.usul.a, m.usul.b);
  if (a === 'asal') { lihatCek(m.t, m.kel); return mulaiPilih(m.t, 'asal'); }
  if (a === 'lanjut') { lihatCek(m.t); return mulaiPilih(m.t, 'lanjut'); }
  if (a === 'ok') return ubahJaring([m.t], () => { m.t.ruasOk = true; m.t.dari = m.a.id; m.t.kunci = true; });
  if (a === 'ujung') return ubahJaring([m.t], () => { m.t.ujung = true; });
  if (a === 'latok') {
    const v = box.querySelector('input').value.trim();
    if (!v) return toast('Isi nama lateral dulu.');
    return ubahJaring([m.t], () => { m.t.lateral = v; m.t.dari = m.a.id; m.t.kunci = true; });
  }
});
$('pCek').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); e.target.dataset.ckl !== undefined ? e.target.closest('.ck').querySelector('[data-ck="latok"]').click() : e.target.blur(); } });
$('pCek').addEventListener('change', e => {
  const id = e.target.dataset.cke; if (!id || !cek) return;
  const t = recs.find(x => x.id === id), v = e.target.value.trim(); if (!t || v === t.lateral) return;
  ubahJaring([t], () => { if (v) t.lateral = v; else delete t.lateral; }, v ? `Lateral diubah menjadi ${v}.` : 'Nama lateral dihapus.');
});
