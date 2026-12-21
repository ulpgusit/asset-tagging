'use strict';
/* SLD (Single Line Diagram) otomatis per penyulang, disusun dari sambungan jaringan (peta.js).
   - Tiang biasa "dilipat": yang digambar hanya sumber, peralatan, gardu, titik cabang, ujung, dan titik ganti penghantar.
   - Jalur utama mendatar; lateral tegak; sub-lateral mendatar lagi, dan seterusnya.
   - Hasil: PDF vektor (satu halaman per penyulang) dan SVG (bisa disunting di Inkscape atau Visio). */

const SUMBER = ['jtm_gi', 'jtm_gh'];
const SEBARIS = ['jtm_fco_jar', 'jtm_fco_lat', 'jtm_lbs', 'jtm_lbsm', 'jtm_ds', 'jtm_recloser', 'jtm_pmcb', 'jtm_gsw', 'jtm_fiohl']; // digambar di garis
const WARNA_SLD = ['#d40000', '#1f4fd1', '#1b7f3b', '#7a3fb0'];
const WARNA_GARDU = {Eksisting: '#0b5fd0', Sisip: '#1b7f3b', Ompong: '#8a8f98', tk: '#e65100'};
const FS = 7.5, LH = 9.5, STEP = 64, STEPV = 40, GAP = 10, SLOT = 22, SRCW = 92;

/* ---------- Pengaturan: kotak judul per ULP, sumber per penyulang ---------- */
cfg.sld ||= {ulp: {}, p: {}, fmt: 'pdf'};
const sldUlp = u => cfg.sld.ulp[u] ||= {induk: 'PT PLN (PERSERO)', uiw: 'UIW SUMATERA UTARA', up3: 'UP3 NIAS', digambar: '', disurvey: '', diperiksa: '', disetujui: ''};
const sldP = (u, p) => cfg.sld.p[u + '|' + p] ||= {sumber: '', pmt: ''};

/* ---------- Ukuran teks (Arial = ukuran Helvetica di PDF) ---------- */
const kanvasUkur = document.createElement('canvas').getContext('2d');
function lebarTeks(t, fs = FS, tebal = false) { kanvasUkur.font = `${tebal ? 'bold ' : ''}${fs}px Arial, Helvetica, sans-serif`; return kanvasUkur.measureText(String(t)).width; }
const mTeks = m => Math.round(m).toLocaleString('id') + ' m';

/* ---------- Susun pohon SLD ---------- */
function susunSld(u, p) {
  const rs = recs.filter(r => ulpRec(r) === u && r.penyulang === p);
  if (!rs.length) return null;
  const {induk} = grafPenyulang(rs), ind = x => induk.get(x) || null;
  // Aset di tiang yang sama (≤ 5 m) ditempelkan ke tiangnya; anak-anaknya ikut pindah ke tiang itu
  const pasang = new Set(rs.filter(r => { const a = ind(r); return a && r.jenis !== 'jtm_tiang' && !SUMBER.includes(r.jenis) && meter(a, r) <= SATU_TIANG; }));
  const host = r => { let x = r; for (let n = 0; x && pasang.has(x) && n < 1000; n++) x = ind(x); return x; };
  const tempel = new Map(rs.map(r => [r, []])), anak = new Map(rs.map(r => [r, []])), indK = new Map();
  for (const r of pasang) tempel.get(host(r))?.push(r);
  for (const r of rs) if (!pasang.has(r)) { const a = ind(r); if (a) { const h = host(a); if (h && h !== r) { anak.get(h).push(r); indK.set(r, h); } } }
  // urutan dari sumber ke ujung; penghantar yang berlaku diturunkan ke hilir
  const akar = rs.filter(r => !pasang.has(r) && !indK.has(r)), urut = [], lihat = new Set(), hantar = new Map();
  const st = [...akar].reverse();
  while (st.length) {
    const x = st.pop(); if (lihat.has(x)) continue; lihat.add(x); urut.push(x);
    hantar.set(x, x.hantar || hantar.get(indK.get(x)) || '');
    for (const c of [...anak.get(x)].reverse()) st.push(c);
  }
  const penting = x => !indK.has(x) || anak.get(x).length !== 1 || tempel.get(x).length > 0 || x.jenis !== 'jtm_tiang'
    || anak.get(x).some(y => hantar.get(y) !== hantar.get(x)) || !!anak.get(x)[0]?.lateral;
  // ruas antar titik penting: panjang, jumlah tiang, penghantar, nama lateral
  const ruas = new Map();
  for (const k of urut) {
    if (!penting(k)) continue;
    ruas.set(k, anak.get(k).map(c => {
      let x = c, len = meter(k, c), n = 1, lat = c.lateral || '';
      for (let g = 0; !penting(x) && g < 100000; g++) { const y = anak.get(x)[0]; len += meter(x, y); x = y; n++; }
      return {dari: k, ke: x, panjang: len, tiang: n, hantar: hantar.get(c), lateral: lat};
    }));
  }
  const kids = k => ruas.get(k) || [];
  const total = new Map();
  for (const k of [...urut].reverse()) if (ruas.has(k)) total.set(k, kids(k).reduce((s, e) => s + e.panjang + (total.get(e.ke) || 0), 0));
  // Lanjutan jalur: ruas tanpa nama lateral dulu, lalu penghantar terbesar, lalu cabang terpanjang
  const luas = h => { const m = String(h || '').match(/x\s*(\d+)/); return m ? +m[1] : 0; };
  const nilai = e => [e.lateral ? 0 : 1, luas(e.hantar), e.panjang + (total.get(e.ke) || 0)];
  const lebihUtama = (a, b) => { const x = nilai(a), y = nilai(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
  const utama = es => es.reduce((m, e) => !m || lebihUtama(e, m) ? e : m, null);
  const urutAkar = akar.filter(k => lihat.has(k)).sort((a, b) => (!!b.awalP - !!a.awalP) || (SUMBER.includes(b.jenis) - SUMBER.includes(a.jenis)) || (total.get(b) || 0) - (total.get(a) || 0));
  return {u, p, akar: urutAkar, kids, tempel: k => tempel.get(k) || [], utama, total, jumlah: rs.length,
    panjang: urutAkar.reduce((s, k) => s + (total.get(k) || 0), 0), tiang: rs.filter(r => r.jenis === 'jtm_tiang').length};
}

/* ---------- Tata letak ----------
   Tiap cabang punya sumbu s (sepanjang garis) dan t (tegak lurus). Cabang H: s = x, t = y. Cabang V: s = y, t = x.
   Label di sisi t < 0 (atas untuk H, kiri untuk V); gardu dan cabang anak di sisi t > 0. */
function labelAset(r) {
  const j = jenisOf(r.jenis);
  if (isGardu(r.jenis)) {
    const k1 = [r.kap && r.kap + ' kVA', r.dua && '2 pole', r.jur && r.jur + ' jur'].filter(Boolean).join(' · ');
    const k2 = [r.kat && r.kat !== 'Eksisting' && r.kat, r.tanpaKode && 'tanpa kode', r.tanpaKode && !r.aktif && 'belum aktif'].filter(Boolean).join(' · ');
    return [r.kode || r.nama || 'Gardu', k1, k2].filter(Boolean);
  }
  return [r.nama && r.nama !== r.kode ? r.nama : r.kode || j.nama, r.kode && r.nama && r.nama !== r.kode ? r.kode : ''].filter(Boolean);
}
const labelSaklar = r => [jenisOf(r.jenis).kode.replace('FCOL', 'FCO'), SAKLAR.includes(r.jenis) ? r.nonc || 'NC' : ''].filter(Boolean).join(' ');
function ukurItem(it, dir) {
  if (it.br) { const b = it.br.box; return {sA: -b.t0, sW: b.t1 - b.t0, tH: b.s1}; }
  const ls = labelAset(it.r), tw = Math.max(...ls.map((l, i) => lebarTeks(l, FS, i === 0)));
  return dir === 'H' ? {sA: 8, sW: 8 + 18 + tw + 4, tH: 12 + Math.max(22, ls.length * LH + 4)} : {sA: Math.max(9, ls.length * LH / 2 + 1), sW: Math.max(18, ls.length * LH + 2), tH: 30 + tw + 4};
}
function bangunCabang(T, e0, n0, dir, depth) {
  const br = {dir, depth, segs: [], e0};
  for (let e = e0, n = n0, g = 0; n && g < 100000; g++) {
    const ch = T.kids(n), m = ch.length ? T.utama(ch) : null;
    br.segs.push({e, n, side: ch.filter(x => x !== m), items: []});
    if (!m) break; e = m; n = m.ke;
  }
  br.segs.forEach((sg, i) => {
    const next = br.segs[i + 1]?.e;
    if (sg.e && SEBARIS.includes(sg.n.jenis)) (sg.e.akhir ||= []).push(sg.n); // peralatan berdiri sendiri: di ujung ruas masuk
    else if (!sg.e && SEBARIS.includes(sg.n.jenis)) sg.items.push({r: sg.n});
    else if (sg.n.jenis !== 'jtm_tiang' && !SUMBER.includes(sg.n.jenis)) sg.items.push({r: sg.n}); // gardu berdiri sendiri
    for (const a of T.tempel(sg.n)) {
      if (SEBARIS.includes(a.jenis)) { // peralatan di tiang: di awal ruas keluar (FCO lateral di awal cabang)
        const ke = a.jenis === 'jtm_fco_lat' && sg.side.length ? sg.side[0] : next || sg.side[0];
        if (ke) { (ke.awal ||= []).push(a); continue; }
      }
      sg.items.push({r: a});
    }
  });
  br.segs.forEach(sg => { for (const se of sg.side) sg.items.push({br: bangunCabang(T, se, se.ke, dir === 'H' ? 'V' : 'H', depth + 1)}); });
  ukurCabang(br);
  return br;
}
const teksRuas = e => [e.hantar, mTeks(e.panjang)].filter(Boolean).join(' · ');
const namaNode = () => ''; // tiang tidak dicetak; aset lain sudah berlabel sendiri
function ukurCabang(br) {
  const H = br.dir === 'H', sepanjang = (t, fs = FS, b = false) => H ? lebarTeks(t, fs, b) : LH, melintang = (t, fs = FS, b = false) => H ? LH : lebarTeks(t, fs, b);
  let s0 = 0, s1 = 0, t0 = 0, t1 = 0, p = 0;
  br.segs.forEach((sg, i) => {
    sg.items.forEach(it => Object.assign(it, ukurItem(it, br.dir)));
    let b = 0; sg.items.forEach((it, j) => { it.b = j ? b : -it.sA; b = it.b + it.sW + GAP; }); // posisi kotak item relatif ke titik
    sg.ujungItem = sg.items.length ? sg.items.at(-1).b + sg.items.at(-1).sW : 0;
    const e = sg.e, nAw = e?.awal?.length || 0, nAk = e?.akhir?.length || 0;
    const lbl = e ? sepanjang(teksRuas(e)) : 0, lat = e?.lateral ? sepanjang(e.lateral, FS + .5, true) : 0;
    const alat = (nAw + nAk) * SLOT + 12, perlu = !e ? 0 : H ? Math.max(STEP, Math.max(lbl, lat) + 16 + alat) : Math.max(STEPV, (e.lateral ? 2 : 1) * LH + 18 + alat);
    const nl = sepanjang(namaNode(sg.n)), a0 = sg.items.length ? sg.items[0].sA : 0;
    if (i === 0) p = perlu;
    else { const pv = br.segs[i - 1]; p = Math.max(pv.p + perlu, pv.p + pv.ujungItem + GAP + a0, pv.p + (pv.nl + nl) / 2 + 8); }
    sg.p = p; sg.nl = nl;
    s0 = Math.min(s0, p - a0, p - nl / 2); s1 = Math.max(s1, p + sg.ujungItem, p + nl / 2);
    t1 = Math.max(t1, ...sg.items.map(it => it.tH));
    t0 = Math.min(t0, -(H ? (e?.lateral ? 3 : 2) * LH + 6 : Math.max(melintang(namaNode(sg.n)), e ? melintang(teksRuas(e)) : 0, e?.lateral ? melintang(e.lateral, FS + .5, true) : 0,
      ...[...(e?.awal || []), ...(e?.akhir || [])].map(a => melintang(labelSaklar(a)))) + 8));
  });
  const akhir = br.segs.at(-1);
  br.akhirGaris = Math.max(akhir.p, akhir.p + Math.max(0, ...akhir.items.map(it => it.b + it.sA)));
  if (!br.e0) s0 = Math.min(s0, -SRCW - 14); // kotak sumber di depan jalur utama
  br.box = {s0, s1: Math.max(s1, br.akhirGaris + 4), t0: Math.min(t0, br.e0 ? t0 : -18), t1: Math.max(t1, br.e0 ? 0 : 18)};
}

/* ---------- Gambar: kumpulan perintah yang bisa ditulis ke SVG dan PDF ---------- */
class Gbr {
  constructor() { this.ops = []; }
  garis(pts, c = '#14181f', w = 1, putus) { this.ops.push({k: 'l', pts, c, w, putus}); }
  bidang(pts, isi, c = '#14181f', w = 1) { this.ops.push({k: 'p', pts, isi, c, w}); }
  kotak(x, y, w, h, isi, c = '#14181f', lw = 1) { this.bidang([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], isi, c, lw); }
  bulat(x, y, r, isi, c = '#14181f', w = 1, putus) { this.ops.push({k: 'c', x, y, r, isi, c, w, putus}); }
  teks(x, y, s, o = {}) { if (s !== '' && s != null) this.ops.push({k: 't', x, y, s: String(s), fs: o.fs || FS, b: !!o.b, a: o.a || 'start', c: o.c || '#14181f'}); }
}
function gambarSaklar(g, P, c, r, warna, H, tanpaLabel) {
  const j = r.jenis, pt = (s, t) => P(c + s, t), nc = (r.nonc || 'NC') !== 'NO';
  g.garis([pt(-7, 0), pt(7, 0)], '#fff', 4); // putus garis di tempat alat
  if (j === 'jtm_fco_jar' || j === 'jtm_fco_lat') {
    g.garis([pt(-7, 0), pt(-4, 0)], warna, 1.4); g.garis([pt(4, 0), pt(7, 0)], warna, 1.4);
    g.bidang([pt(-4, -2.5), pt(4, -2.5), pt(4, 2.5), pt(-4, 2.5)], '#fff', '#14181f', .9); g.garis([pt(-4, 2.5), pt(4, -2.5)], '#14181f', .7);
  } else if (['jtm_lbs', 'jtm_lbsm', 'jtm_ds', 'jtm_gsw'].includes(j)) {
    g.garis([pt(-7, 0), pt(-5, 0)], warna, 1.4); g.garis([pt(5, 0), pt(7, 0)], warna, 1.4);
    g.bulat(...pt(-5, 0), 1.2, '#14181f', '#14181f', .6);
    g.garis([pt(-5, 0), nc ? pt(5, 0) : pt(4, -5.5)], '#14181f', 1.1);
    if (j !== 'jtm_ds') g.bulat(...pt(5, 0), 1.8, '#fff', '#14181f', .8); else g.garis([pt(5, -2.5), pt(5, 2.5)], '#14181f', .9);
  } else {
    g.garis([pt(-7, 0), pt(7, 0)], warna, 1.4);
    const k = {jtm_recloser: 'R', jtm_pmcb: 'PM', jtm_fiohl: 'FI'}[j] || '?';
    g.bidang([pt(-5, -5), pt(5, -5), pt(5, 5), pt(-5, 5)], '#fff', '#14181f', .9);
    const [x, y] = pt(0, 0); g.teks(x, y + 2, k, {fs: 5, b: true, a: 'middle'});
  }
  if (tanpaLabel) return;
  const [x, y] = H ? P(c, -7) : P(c, -9);
  g.teks(x, y + (H ? 0 : 2.5), labelSaklar(r), {fs: 6.5, b: true, a: H ? 'middle' : 'end', c: nc ? '#14181f' : '#c62828'});
}
function gambarAset(g, P, it, H, warna) {
  const r = it.r, s = it.b + it.sA, ls = labelAset(r), gd = isGardu(r.jenis);
  const pt = (ss, t) => P(s + ss, t);
  g.garis([pt(0, 0), pt(0, 10)], warna, 1.1);
  const war = r.tanpaKode ? WARNA_GARDU.tk : WARNA_GARDU[r.kat] || WARNA_GARDU.Eksisting, putus = r.tanpaKode && !r.aktif || r.kat === 'Ompong';
  if (gd) { g.bulat(...pt(0, 15), 5, '#fff', war, 1.3, putus); g.bulat(...pt(0, 22), 5, '#fff', war, 1.3, putus); }
  else if (r.jenis === 'jtm_penangkal_petir') { g.garis([pt(0, 10), pt(0, 20)], '#14181f', 1); g.bidang([pt(-4, 20), pt(4, 20), pt(0, 26)], '#14181f', '#14181f', .8); }
  else { g.bidang([pt(-5, 10), pt(5, 10), pt(5, 22), pt(-5, 22)], '#fff', '#14181f', .9); const [x, y] = pt(0, 18); g.teks(x, y, jenisOf(r.jenis).kode, {fs: 4.5, b: true, a: 'middle'}); }
  // H: teks di kanan simbol, baris ke bawah. V: teks di kanan simbol, baris berpusat pada titik sambung.
  ls.forEach((l, i) => {
    const [x, y] = H ? pt(9, 14 + i * LH) : pt(-(ls.length * LH) / 2 + i * LH + 7, 30);
    g.teks(x, y, l, {b: i === 0, c: i === 2 && gd ? war : '#14181f'});
  });
}
function gambarCabang(g, br, ox, oy, sumber) {
  const H = br.dir === 'H', P = (s, t) => H ? [ox + s, oy + t] : [ox + t, oy + s], warna = WARNA_SLD[Math.min(br.depth, 3)], tebal = br.depth ? 1.5 : 2.2;
  g.garis([P(0, 0), P(br.akhirGaris, 0)], warna, tebal);
  if (!br.e0) { // kotak sumber (GI/GH, PMT)
    const [x, y] = P(-SRCW - 14, -16); g.kotak(x, y, SRCW, 32, '#fff', '#14181f', 1.2);
    g.garis([P(-14, 0), P(0, 0)], warna, tebal);
    g.teks(x + SRCW / 2, y + 13, sumber[0] || 'SUMBER', {b: true, a: 'middle'}); g.teks(x + SRCW / 2, y + 24, sumber[1] || '', {a: 'middle'});
  }
  let prev = 0;
  for (const sg of br.segs) {
    const e = sg.e;
    if (e) {
      (e.awal || []).forEach((a, k) => gambarSaklar(g, P, prev + 12 + k * SLOT, a, warna, H));
      (e.akhir || []).forEach((a, k) => gambarSaklar(g, P, sg.p - 12 - k * SLOT, a, warna, H));
      const a = prev + (e.awal?.length || 0) * SLOT + 6, b = sg.p - (e.akhir?.length || 0) * SLOT - 6, m = (a + b) / 2;
      const [x, y] = H ? P(m, -4) : P(m, -6);
      g.teks(x, y + (H ? 0 : 3), teksRuas(e), {a: H ? 'middle' : 'end', c: '#333'});
      if (e.lateral) { const [lx, ly] = H ? P(m, -4 - 2 * LH - 1) : P(m - LH - 1, -6); g.teks(lx, ly + (H ? 0 : 3), e.lateral, {fs: FS + .5, b: true, a: H ? 'middle' : 'end', c: warna}); }
    }
    const [nx, ny] = P(sg.p, 0);
    if (sg.side.length) g.bulat(nx, ny, 1.9, warna, warna, .5); // titik sambung hanya di percabangan
    if (sg === br.segs.at(-1) && !sg.items.length && !sg.side.length) g.garis([P(sg.p, -5), P(sg.p, 5)], warna, tebal); // ujung jaringan
    const nn = namaNode(sg.n);
    if (nn) { const [x, y] = H ? P(sg.p, -4 - LH) : P(sg.p, -6); g.teks(x, y + (H ? 0 : 2.5), nn, {fs: 6, a: H ? 'middle' : 'end', c: '#5a6372'}); }
    for (const it of sg.items) {
      const s = sg.p + it.b + it.sA;
      if (it.br) { const [x, y] = P(s, 0); g.bulat(x, y, 1.8, warna, warna, .5); gambarCabang(g, it.br, x, y); }
      else gambarAset(g, (ss, t) => P(sg.p + ss, t), it, H, warna);
    }
    prev = sg.p;
  }
}
// Satu halaman SLD untuk satu penyulang. Ukuran halaman A3 mendatar, membesar (A2, A1, A0) bila jaringannya terlalu besar.
function halamanSld(T) {
  const g = new Gbr(), us = sldUlp(T.u), ps = sldP(T.u, T.p);
  const cabang = T.akar.map((k, i) => ({k, br: bangunCabang(T, null, k, 'H', 0), utama: i === 0}));
  let dw = 0, dh = 0; cabang.forEach(c => { dw = Math.max(dw, c.br.box.s1 - c.br.box.s0); dh += c.br.box.t1 - c.br.box.t0 + (dh ? 34 : 0); });
  const KERTAS = [[1190.55, 841.89, 'A3'], [1683.78, 1190.55, 'A2'], [2383.94, 1683.78, 'A1'], [3370.39, 2383.94, 'A0']];
  const M = 20, BAWAH = 128, ATAS = 58;
  let [W, Hh, nama] = KERTAS[0], sk = 1;
  for (const k of KERTAS) { [W, Hh, nama] = k; sk = Math.min((W - 2 * M - 10) / dw, (Hh - ATAS - BAWAH - M) / dh, 1.5); if (sk >= .62) break; }
  if (sk < .62) { sk = .62; W = Math.max(W, dw * sk + 2 * M + 10); Hh = Math.max(Hh, dh * sk + ATAS + BAWAH + M); nama = 'khusus'; }
  // Gambar jaringan di koordinat sendiri, lalu diskalakan ke halaman
  const d = new Gbr(); let y = 0;
  cabang.forEach(c => {
    const b = c.br.box, sumber = SUMBER.includes(c.k.jenis) ? [c.k.nama || c.k.kode || jenisOf(c.k.jenis).nama, ps.pmt] : [ps.sumber, ps.pmt];
    if (!c.utama) { d.teks(-b.s0 + b.s0, y + 8, 'Belum tersambung ke jalur utama:', {fs: 7, c: '#8a4b00'}); y += 12; }
    gambarCabang(d, c.br, -b.s0, y - b.t0, c.utama ? sumber : ['(terpisah)', '']);
    y += b.t1 - b.t0 + 34;
  });
  const ox = M + 5 + ((W - 2 * M - 10) - dw * sk) / 2, oy = ATAS + Math.max(0, ((Hh - ATAS - BAWAH - M) - dh * sk) / 3);
  g.ops.push({k: 'g', sk, ox, oy, ops: d.ops});
  // Bingkai, judul, keterangan, kotak judul
  g.kotak(M / 2, M / 2, W - M, Hh - M, null, '#14181f', 1.2);
  g.teks(M + 4, M + 22, `SINGLE LINE DIAGRAM PENYULANG ${T.p}`, {fs: 15, b: true});
  g.teks(M + 4, M + 38, `ULP ${T.u} · ${T.tiang} tiang · ${T.jumlah} aset · panjang jaringan ${mTeks(T.panjang)} (jarak lurus antar tiang)`, {fs: 8.5, c: '#5a6372'});
  legendaSld(g, M + 4, Hh - BAWAH + 6);
  kotakJudul(g, W - M - 4 - 430, Hh - BAWAH + 6, 430, BAWAH - 22, us, T, nama);
  return {g, W, H: Hh, kertas: nama};
}
function legendaSld(g, x, y) {
  g.kotak(x, y, 300, 100, '#fff', '#14181f', .8);
  g.teks(x + 8, y + 13, 'KETERANGAN', {fs: 8, b: true});
  const baris = [
    [(gx, gy) => g.garis([[gx - 10, gy], [gx + 10, gy]], WARNA_SLD[0], 2.2), 'Jalur utama'],
    [(gx, gy) => g.garis([[gx - 10, gy], [gx + 10, gy]], WARNA_SLD[1], 1.5), 'Lateral'],
    [(gx, gy) => g.garis([[gx - 10, gy], [gx + 10, gy]], WARNA_SLD[2], 1.5), 'Sub lateral'],
    [(gx, gy) => { g.bulat(gx - 3, gy, 3.3, '#fff', WARNA_GARDU.Eksisting, 1.2); g.bulat(gx + 3, gy, 3.3, '#fff', WARNA_GARDU.Eksisting, 1.2); }, 'Gardu eksisting'],
    [(gx, gy) => { g.bulat(gx - 3, gy, 3.3, '#fff', WARNA_GARDU.Sisip, 1.2); g.bulat(gx + 3, gy, 3.3, '#fff', WARNA_GARDU.Sisip, 1.2); }, 'Gardu sisip'],
    [(gx, gy) => { g.bulat(gx - 3, gy, 3.3, '#fff', WARNA_GARDU.Ompong, 1.2, true); g.bulat(gx + 3, gy, 3.3, '#fff', WARNA_GARDU.Ompong, 1.2, true); }, 'Gardu ompong'],
    [(gx, gy) => { g.bulat(gx - 3, gy, 3.3, '#fff', WARNA_GARDU.tk, 1.2); g.bulat(gx + 3, gy, 3.3, '#fff', WARNA_GARDU.tk, 1.2); }, 'Gardu tanpa kode'],
  ];
  const alat = ['jtm_fco_jar', 'jtm_lbs', 'jtm_ds', 'jtm_recloser'].map(j => [j, jenisOf(j).nama]);
  baris.forEach(([f, t], i) => { const gx = x + 20, gy = y + 26 + i * 10.5; f(gx, gy); g.teks(gx + 16, gy + 2.5, t, {fs: 7}); });
  alat.forEach(([j, t], i) => { const gx = x + 160, gy = y + 26 + i * 12; const P = (s, tt) => [gx + s, gy + tt]; g.garis([P(-12, 0), P(12, 0)], WARNA_SLD[0], 1.4); gambarSaklar(g, P, 0, {jenis: j, nonc: 'NC'}, WARNA_SLD[0], true, true); g.teks(gx + 18, gy + 2.5, t, {fs: 7}); });
  const gx = x + 160, gy = y + 26 + 4 * 12, P = (s, tt) => [gx + s, gy + tt];
  g.garis([P(-12, 0), P(12, 0)], WARNA_SLD[0], 1.4); gambarSaklar(g, P, 0, {jenis: 'jtm_lbs', nonc: 'NO'}, WARNA_SLD[0], true, true); g.teks(gx + 18, gy + 2.5, 'NO = normal terbuka', {fs: 7});
  g.teks(x + 142, y + 26 + 5 * 12 + 2, 'NC = normal tertutup', {fs: 7});
}
function kotakJudul(g, x, y, w, h, us, T, kertas) {
  g.kotak(x, y, w, h, '#fff', '#14181f', 1);
  const kiri = 150; g.garis([[x + kiri, y], [x + kiri, y + h]], '#14181f', .8);
  [us.induk, us.uiw, us.up3, 'ULP ' + T.u].forEach((t, i) => g.teks(x + kiri / 2, y + 16 + i * 12, t, {fs: i === 3 ? 8.5 : 7.5, b: i === 0 || i === 3, a: 'middle'}));
  g.teks(x + kiri / 2, y + h - 10, `Skala NTS · ${kertas} · ${new Date().toLocaleDateString('id', {day: 'numeric', month: 'long', year: 'numeric'})}`, {fs: 6, a: 'middle', c: '#5a6372'});
  const kx = x + kiri, kw = w - kiri;
  g.teks(kx + kw / 2, y + 15, 'SINGLE LINE DIAGRAM', {fs: 9, b: true, a: 'middle'});
  g.teks(kx + kw / 2, y + 28, 'PENYULANG ' + T.p, {fs: 11, b: true, a: 'middle'});
  const ty = y + 36, kol = ['Digambar', 'Disurvey', 'Diperiksa', 'Disetujui'], nama = [us.digambar, us.disurvey, us.diperiksa, us.disetujui], cw = kw / 4;
  g.garis([[kx, ty], [x + w, ty]], '#14181f', .8); g.garis([[kx, ty + 12], [x + w, ty + 12]], '#14181f', .5);
  kol.forEach((k, i) => {
    if (i) g.garis([[kx + i * cw, ty], [kx + i * cw, y + h]], '#14181f', .5);
    g.teks(kx + i * cw + cw / 2, ty + 9, k, {fs: 6.5, b: true, a: 'middle'});
    g.teks(kx + i * cw + cw / 2, y + h - 18, nama[i] || '', {fs: 6.5, a: 'middle'});
    g.teks(kx + i * cw + 4, y + h - 4, 'Paraf:', {fs: 5.5, c: '#5a6372'});
  });
}

/* ---------- Keluaran SVG ---------- */
const svgEsc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
const n2 = v => +v.toFixed(2);
function opsSvg(ops) {
  return ops.map(o => {
    if (o.k === 'g') return `<g transform="translate(${n2(o.ox)} ${n2(o.oy)}) scale(${n2(o.sk)})">${opsSvg(o.ops)}</g>`;
    const garis = `stroke="${o.c}" stroke-width="${o.w}"${o.putus ? ' stroke-dasharray="2.5 1.8"' : ''}`;
    if (o.k === 'l') return `<polyline points="${o.pts.map(p => p.map(n2).join(',')).join(' ')}" fill="none" ${garis} stroke-linecap="round" stroke-linejoin="round"/>`;
    if (o.k === 'p') return `<polygon points="${o.pts.map(p => p.map(n2).join(',')).join(' ')}" fill="${o.isi || 'none'}" ${garis}/>`;
    if (o.k === 'c') return `<circle cx="${n2(o.x)}" cy="${n2(o.y)}" r="${o.r}" fill="${o.isi || 'none'}" ${garis}/>`;
    return `<text x="${n2(o.x)}" y="${n2(o.y)}" font-size="${o.fs}"${o.b ? ' font-weight="bold"' : ''}${o.a !== 'start' ? ` text-anchor="${o.a}"` : ''} fill="${o.c}">${svgEsc(o.s)}</text>`;
  }).join('\n');
}
const keSvg = hal => `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${n2(hal.W / 72 * 25.4)}mm" height="${n2(hal.H / 72 * 25.4)}mm" viewBox="0 0 ${n2(hal.W)} ${n2(hal.H)}" font-family="Arial, Helvetica, sans-serif">\n<rect width="100%" height="100%" fill="#fff"/>\n${opsSvg(hal.g.ops)}\n</svg>`;

/* ---------- Keluaran PDF (vektor, huruf Helvetica bawaan PDF) ---------- */
const warnaPdf = h => { if (h.length === 4) h = '#' + [...h.slice(1)].map(c => c + c).join(''); const v = parseInt(h.slice(1, 7), 16); return [(v >> 16) / 255, (v >> 8 & 255) / 255, (v & 255) / 255].map(x => +x.toFixed(3)).join(' '); };
function teksPdf(s) { // WinAnsi: huruf Latin dasar, ², ·, é, dll.
  let o = '';
  for (const ch of s) {
    let c = ch.codePointAt(0);
    if (c === 0x2013) c = 0x96; else if (c === 0x2014) c = 0x97; else if (c === 0x2019) c = 0x92; else if (c === 0x2026) c = 0x85; else if (c > 255) c = 63;
    o += c === 40 || c === 41 || c === 92 ? '\\' + ch : c < 32 || c > 126 ? '\\' + c.toString(8).padStart(3, '0') : ch;
  }
  return o;
}
function opsPdf(ops) {
  const K = .5523, out = [];
  for (const o of ops) {
    if (o.k === 'g') { out.push(`q ${n2(o.sk)} 0 0 ${n2(o.sk)} ${n2(o.ox)} ${n2(o.oy)} cm`, opsPdf(o.ops), 'Q'); continue; }
    if (o.k === 't') {
      const w = o.a === 'start' ? 0 : lebarTeks(o.s, o.fs, o.b), x = o.x - (o.a === 'middle' ? w / 2 : o.a === 'end' ? w : 0);
      out.push(`${warnaPdf(o.c)} rg BT /${o.b ? 'F2' : 'F1'} 1 Tf ${o.fs} 0 0 ${-o.fs} ${n2(x)} ${n2(o.y)} Tm (${teksPdf(o.s)}) Tj ET`); continue;
    }
    const gaya = `${warnaPdf(o.c)} RG ${o.w} w ${o.putus ? '[2.5 1.8] 0 d' : '[] 0 d'} 1 J 1 j`;
    if (o.k === 'l') out.push(gaya, o.pts.map((p, i) => `${n2(p[0])} ${n2(p[1])} ${i ? 'l' : 'm'}`).join(' ') + ' S');
    else if (o.k === 'p') out.push(gaya + (o.isi ? ` ${warnaPdf(o.isi)} rg` : ''), o.pts.map((p, i) => `${n2(p[0])} ${n2(p[1])} ${i ? 'l' : 'm'}`).join(' ') + (o.isi ? ' h B' : ' h S'));
    else if (o.k === 'c') {
      const {x, y, r} = o, k = r * K;
      out.push(gaya + (o.isi ? ` ${warnaPdf(o.isi)} rg` : ''), `${n2(x + r)} ${n2(y)} m ${n2(x + r)} ${n2(y + k)} ${n2(x + k)} ${n2(y + r)} ${n2(x)} ${n2(y + r)} c ${n2(x - k)} ${n2(y + r)} ${n2(x - r)} ${n2(y + k)} ${n2(x - r)} ${n2(y)} c ${n2(x - r)} ${n2(y - k)} ${n2(x - k)} ${n2(y - r)} ${n2(x)} ${n2(y - r)} c ${n2(x + k)} ${n2(y - r)} ${n2(x + r)} ${n2(y - k)} ${n2(x + r)} ${n2(y)} c ${o.isi ? 'B' : 'S'}`);
    }
  }
  return out.join('\n');
}
function kePdf(hals) {
  const enc = new TextEncoder(), bagian = [], pos = []; let pjg = 0;
  const tambah = s => { const b = enc.encode(s); bagian.push(b); pjg += b.length; };
  const obj = (n, isi) => { pos[n] = pjg; tambah(`${n} 0 obj\n${isi}\nendobj\n`); };
  tambah('%PDF-1.4\n');
  const nHal = hals.length, idHal = hals.map((_, i) => 5 + i * 2);
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Kids [${idHal.map(i => i + ' 0 R').join(' ')}] /Count ${nHal} >>`);
  obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  hals.forEach((h, i) => {
    const isi = `1 0 0 -1 0 ${n2(h.H)} cm\n${opsPdf(h.g.ops)}`; // sumbu y dibalik: koordinat dari kiri atas seperti SVG
    obj(idHal[i], `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n2(h.W)} ${n2(h.H)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${idHal[i] + 1} 0 R >>`);
    obj(idHal[i] + 1, `<< /Length ${enc.encode(isi).length} >>\nstream\n${isi}\nendstream`);
  });
  const xref = pjg, n = 5 + nHal * 2;
  let t = `xref\n0 ${n}\n0000000000 65535 f \n`;
  for (let i = 1; i < n; i++) t += String(pos[i]).padStart(10, '0') + ' 00000 n \n';
  tambah(t + `trailer\n<< /Size ${n} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(bagian, {type: 'application/pdf'});
}

/* ---------- Jendela SLD (dibuka dari menu Export; SLD hanya dibuat sebagai file, tidak tampil di peta) ---------- */
let sldU = '', sldPilih = new Set(), sldPratinjau = '';
const sldDaftarP = () => unik(recs.filter(r => ulpRec(r) === sldU).map(r => r.penyulang)).sort(natural);
function bukaSld(u, p) {
  sldU = u; sldPilih = new Set(Array.isArray(p) ? p : p ? [p] : sldDaftarP()); renderSld(); $('dSld').showModal(); pratinjauSld();
}
function renderSld() {
  const u = sldU, us = sldUlp(u), ps = sldDaftarP(), isian = (id, label, nilai, ph = '') => `<label for="${id}">${label}</label><input id="${id}" value="${esc(nilai || '')}" placeholder="${esc(ph)}" autocomplete="off">`;
  $('slB').innerHTML = `<h3>Penyulang <small>satu halaman per penyulang</small></h3><div class="chips">${ps.map(p => `<button data-sp="${esc(p)}" class="${sldPilih.has(p) ? 'on' : ''}" aria-pressed="${sldPilih.has(p)}">${esc(p)}</button>`).join('')}</div>
  <div id="slPrev" class="slPrev">${sldPratinjau ? `<img src="${sldPratinjau}" alt="Pratinjau SLD">` : '<p><small>Pratinjau muncul di sini.</small></p>'}</div>
  <p><small>Tiang tidak digambar; tiang hanya dipakai untuk menyambungkan aset. Yang tampil: sumber, gardu, peralatan, titik cabang, dan ujung jaringan. Panjang ruas dihitung dari jarak lurus antar tiang. Sambungan dan nama lateral diatur di Peta aset (ketuk titik atau garis).</small></p>
  <h3>Sumber penyulang</h3>${[...sldPilih].map(p => { const s = sldP(u, p); return `<div class="row slSumber"><div>${isian('sS_' + p, esc(p) + ' <small>GI/GH</small>', s.sumber, 'GI GUNUNGSITOLI')}</div><div>${isian('sP_' + p, 'PMT / TD', s.pmt, 'PMT ' + p)}</div></div>`; }).join('')}
  <h3>Kotak judul <small>ULP ${esc(u)}</small></h3>${isian('sl_induk', 'Perusahaan', us.induk)}${isian('sl_uiw', 'UIW', us.uiw)}${isian('sl_up3', 'UP3', us.up3)}
  <div class="row"><div>${isian('sl_digambar', 'Digambar', us.digambar)}</div><div>${isian('sl_disurvey', 'Disurvey', us.disurvey)}</div></div>
  <div class="row"><div>${isian('sl_diperiksa', 'Diperiksa', us.diperiksa)}</div><div>${isian('sl_disetujui', 'Disetujui', us.disetujui)}</div></div>
  <h3>Bentuk file</h3>${pilihan('fmt', [['pdf', 'PDF'], ['svg', 'SVG'], ['keduanya', 'PDF + SVG']], cfg.sld.fmt || 'pdf', 3)}
  <p><small>SVG bisa disunting di Inkscape atau Visio. Ukuran halaman A3 mendatar; jaringan yang sangat besar otomatis memakai A2, A1, atau A0.</small></p>`;
  $('slBuat').disabled = !sldPilih.size;
}
$('slB').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if ('sp' in b.dataset) { const p = b.dataset.sp; sldPilih.has(p) ? sldPilih.delete(p) : sldPilih.add(p); renderSld(); pratinjauSld(); }
  else if (b.dataset.k === 'fmt') { cfg.sld.fmt = b.dataset.v; saveCfg(); renderSld(); }
});
$('slB').addEventListener('change', e => {
  const id = e.target.id, v = e.target.value.trim(), u = sldU;
  if (id.startsWith('sl_')) sldUlp(u)[id.slice(3)] = v;
  else if (id.startsWith('sS_')) sldP(u, id.slice(3)).sumber = v;
  else if (id.startsWith('sP_')) sldP(u, id.slice(3)).pmt = v;
  else return;
  saveCfg(); pratinjauSld();
});
function halamanDipilih() { return [...sldPilih].sort(natural).map(p => susunSld(sldU, p)).filter(Boolean).map(halamanSld); }
function pratinjauSld() {
  if (sldPratinjau) URL.revokeObjectURL(sldPratinjau);
  sldPratinjau = '';
  const p = [...sldPilih].sort(natural)[0], T = p && susunSld(sldU, p);
  if (T) { try { sldPratinjau = URL.createObjectURL(new Blob([keSvg(halamanSld(T))], {type: 'image/svg+xml'})); } catch (x) { console.error(x); } }
  const el = $('slPrev'); if (el) el.innerHTML = sldPratinjau ? `<img src="${sldPratinjau}" alt="Pratinjau SLD ${esc(p)}">` : '<p><small>Belum ada data untuk digambar.</small></p>';
}
$('slBuat').onclick = async e => {
  const b = e.currentTarget, isi = b.innerHTML; b.disabled = true; b.textContent = 'Menyusun SLD…';
  try {
    await new Promise(r => setTimeout(r, 30));
    const ps = [...sldPilih].sort(natural), hals = halamanDipilih();
    if (!hals.length) throw Error('Belum ada data.');
    const label = ps.length <= 3 ? `ULP ${sldU} ${ps.join(' ')}` : `ULP ${sldU} ${ps.length} penyulang`, fmt = cfg.sld.fmt || 'pdf';
    const pdf = () => kePdf(hals), svg = h => keSvg(h);
    let file;
    if (fmt === 'pdf') file = new File([pdf()], namaFile('SLD', 'pdf', label), {type: 'application/pdf'});
    else if (fmt === 'svg' && hals.length === 1) file = new File([svg(hals[0])], namaFile('SLD', 'svg', label), {type: 'image/svg+xml'});
    else {
      const isiZip = hals.map((h, i) => [`SLD ${ps[i]}.svg`, svg(h)]);
      if (fmt === 'keduanya') isiZip.unshift([`SLD ${label}.pdf`, new Uint8Array(await pdf().arrayBuffer())]);
      file = new File([zip(isiZip, 'application/zip')], namaFile('SLD', 'zip', label), {type: 'application/zip'});
    }
    $('dSld').close(); bagikan(file);
  } catch (x) { console.error(x); toast('Gagal membuat SLD. ' + (x?.message || '')); }
  finally { b.disabled = false; b.innerHTML = isi; }
};
// dari Peta aset: penyulang yang sedang tampil, sesudah Periksa jaringan (cek.js)
$('pSld').onclick = () => { const u = petaU; periksaLalu(u, petaPs(), 'sld', ps => bukaSld(u, ps), true); };
