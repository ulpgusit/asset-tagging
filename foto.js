'use strict';
/* Foto aset: ambil, simpan di HP, tampilkan, dan siapkan untuk Excel. */
const MAX_FOTO = 5;            // foto per aset
const SISI_SIMPAN = 1280;      // sisi terpanjang foto yang disimpan di HP (piksel)
const MUTU_SIMPAN = .7;        // mutu JPEG foto yang disimpan (0 sampai 1)
const SISI_EXCEL = 900;        // sisi terpanjang foto di dalam Excel, supaya file tidak terlalu besar

async function kecilkan(blob, sisi, mutu) {
  const b = await createImageBitmap(blob), k = Math.min(1, sisi / Math.max(b.width, b.height));
  const c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(b, 0, 0, c.width, c.height); b.close();
  const out = await new Promise(r => c.toBlob(r, 'image/jpeg', mutu));
  if (!out) throw Error('foto tidak bisa diproses');
  return {blob: out, w: c.width, h: c.height};
}
const ambilFoto = id => dbDo(s => s.get(id), 'foto');

/* ---------- Gambar kecil dan tampilan penuh ---------- */
const fotoUrl = new Map();
async function urlFoto(id) {
  if (!fotoUrl.has(id)) { const x = await ambilFoto(id); if (!x) return ''; fotoUrl.set(id, URL.createObjectURL(x.blob)); }
  return fotoUrl.get(id);
}
const thumbs = ids => ids?.length ? `<div class="thumbs">${ids.map((id, i) => `<button type="button" data-foto="${esc(id)}" aria-label="Lihat foto ${i + 1}"><img data-fid="${esc(id)}" alt=""></button>`).join('')}</div>` : '';
function isiThumb(root) { root.querySelectorAll('img[data-fid]').forEach(async i => { i.src = await urlFoto(i.dataset.fid); }); }
/* ---------- Cap foto: tanggal dan jam, jalan dan desa, kabupaten, koordinat ---------- */
// Alamat dicari sekali lalu disimpan bersama fotonya.
async function siapkanAlamat(id, t) {
  try {
    const x = await ambilFoto(id); if (!x || x.alamat || !Number.isFinite(t?.lat)) return x?.alamat || null;
    const alamat = await alamatTitik({lat: t.lat, lon: t.lon}); if (!alamat) return null;
    await dbDo(s => s.put({...x, alamat}), 'foto'); return alamat;
  } catch { return null; }
}
const asetFoto = id => (f?.foto.includes(id) && f) || recs.find(r => r.foto?.includes(id));
function zonaWaktu(t) {
  const m = -new Date(t).getTimezoneOffset();
  return {420: 'WIB', 480: 'WITA', 540: 'WIT'}[m] || `GMT${m >= 0 ? '+' : '-'}${Math.abs(m / 60)}`;
}
// Baris cap. Koordinat: titik saat foto diambil; foto lama yang belum mencatatnya memakai titik asetnya.
async function barisCap(id) {
  const x = await ambilFoto(id), r = asetFoto(id); if (!x) return null;
  const t = Number.isFinite(x.lat) ? x : r && {lat: r.lat, lon: r.lon, acc: r.acc};
  const alamat = x.alamat || (t && await siapkanAlamat(id, t));
  const d = x.t && new Date(x.t), baris = [];
  if (d) baris.push(`${d.toLocaleDateString('id', {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'})} ${d.toLocaleTimeString('id', {hour: '2-digit', minute: '2-digit', second: '2-digit'})} ${zonaWaktu(x.t)}`);
  if (alamat) { const jd = [alamat.jalan, alamat.desa].filter(Boolean).join(', '); if (jd) baris.push(jd); if (alamat.kab) baris.push(alamat.kab); }
  if (t) baris.push(`${t.lat.toFixed(7)}, ${t.lon.toFixed(7)}${t.acc ? ` (±${Math.round(t.acc)} m)` : ''}`);
  return {x, r, baris, tanpaAlamat: !alamat && !!t};
}
// Gambar cap di sudut kiri bawah: latar gelap semi transparan bergradasi, huruf putih berbayang.
async function fotoBercap(blob, baris) {
  const b = await createImageBitmap(blob), c = document.createElement('canvas'); c.width = b.width; c.height = b.height;
  const g = c.getContext('2d'); g.drawImage(b, 0, 0); b.close();
  if (baris.length) {
    const fs = Math.max(13, Math.round(Math.min(c.width, c.height) * .036)), pad = Math.round(fs * .75), lh = Math.round(fs * 1.32);
    const tinggi = baris.length * lh + pad * 2, atas = c.height - tinggi;
    const gr = g.createLinearGradient(0, atas - fs * 1.5, 0, c.height);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(.35, 'rgba(0,0,0,.45)'); gr.addColorStop(1, 'rgba(0,0,0,.6)');
    g.fillStyle = gr; g.fillRect(0, atas - fs * 1.5, c.width, tinggi + fs * 1.5);
    g.fillStyle = '#fff'; g.textBaseline = 'alphabetic'; g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = Math.max(2, fs * .18); g.shadowOffsetX = g.shadowOffsetY = Math.max(1, fs * .06);
    baris.forEach((s, i) => {
      let ukuran = i ? fs : Math.round(fs * 1.08); // baris tanggal sedikit lebih besar
      g.font = `${i ? 500 : 700} ${ukuran}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
      const lebar = g.measureText(s).width, muat = c.width - pad * 2;
      if (lebar > muat) { ukuran = Math.floor(ukuran * muat / lebar); g.font = `${i ? 500 : 700} ${ukuran}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`; }
      g.fillText(s, pad, atas + pad + lh * (i + 1) - (lh - fs) / 2);
    });
  }
  return new Promise((ok, no) => c.toBlob(x => x ? ok(x) : no(Error('foto')), 'image/jpeg', .9));
}
let fotoBuka = '', capBuka = null;
async function tampilCap(id) {
  const c = await barisCap(id); if (!c || fotoBuka !== id) return;
  const blob = await fotoBercap(c.x.blob, c.baris); if (fotoBuka !== id) return;
  if (capBuka) URL.revokeObjectURL(capBuka.url);
  const r = c.r, d = new Date(c.x.t || Date.now()), dua = n => String(n).padStart(2, '0');
  const nama = `${r ? `${r.nama} ${jenisOf(r.jenis).nama} ` : 'Foto aset '}${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())} ${dua(d.getHours())}.${dua(d.getMinutes())}.${dua(d.getSeconds())}`.replace(/[\\/:*?"<>|]/g, '-') + '.jpg';
  capBuka = {id, blob, url: URL.createObjectURL(blob), nama};
  $('fotoBesar').src = capBuka.url; $('fotoSimpan').disabled = $('fotoBagi').disabled = false;
  $('fotoInfo').textContent = c.tanpaAlamat ? 'Alamat belum ada karena tanpa sinyal. Buka lagi foto ini saat ada sinyal.' : '';
}
function mulaiFoto() {
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-foto]'); if (!b) return;
  fotoBuka = b.dataset.foto; $('fotoBesar').src = await urlFoto(fotoBuka); $('fotoInfo').textContent = '';
  $('fotoHapus').hidden = !($('dForm').open && f?.foto.includes(fotoBuka));
  $('fotoSimpan').disabled = $('fotoBagi').disabled = true;
  $('dFoto').showModal(); tampilCap(fotoBuka);
});
$('fotoHapus').onclick = () => { // berkasnya baru dibersihkan saat aplikasi dibuka lagi, jadi batal mengubah tetap aman
  f.foto = f.foto.filter(x => x !== fotoBuka); f.dirty = true; $('dFoto').close(); renderForm();
};
// Simpan ke HP: masuk folder Download, dan tampil di Galeri (album Download).
$('fotoSimpan').onclick = () => { if (!capBuka) return; unduh(capBuka.blob, capBuka.nama); toast('Foto disimpan ke folder Download. Lihat di Galeri, album Download.'); };
$('fotoBagi').onclick = async () => {
  if (!capBuka) return;
  const file = new File([capBuka.blob], capBuka.nama, {type: 'image/jpeg'});
  try { if (!navigator.canShare?.({files: [file]})) throw Error('tidak bisa'); await navigator.share({files: [file]}); }
  catch (x) { if (x?.name !== 'AbortError') { unduh(capBuka.blob, capBuka.nama); toast('Tidak bisa dibagikan langsung. Foto disimpan ke folder Download.'); } }
};
$('dFoto').addEventListener('close', () => { fotoBuka = ''; });
}
// Foto yang sudah ada di isian; foto baru diambil lewat tombol Foto di bawah.
const fotoForm = () => f.foto.length ? `<h3>Foto <small>(${f.foto.length} dari ${MAX_FOTO})</small></h3>${thumbs(f.foto)}` : '';

// Buang foto yang tidak lagi dipakai aset mana pun.
async function bersihkanFoto(draf) {
  const pakai = new Set([...recs.flatMap(r => r.foto || []), ...(draf?.foto || [])]);
  const buang = (await dbDo(s => s.getAllKeys(), 'foto')).filter(id => !pakai.has(id));
  if (buang.length) await dbDo(s => { buang.forEach(id => s.delete(id)); }, 'foto');
}

/* ---------- Draf isian, aman walau browser tertutup saat kamera dibuka ---------- */
const simpanDraf = () => { try { f && localStorage.setItem('draf', JSON.stringify({f, editing})); } catch {} };
const hapusDraf = () => { try { localStorage.removeItem('draf'); } catch {} };
function bacaDraf() { try { const d = JSON.parse(localStorage.getItem('draf')); return d?.f?.dirty ? d : null; } catch { return null; } }
function bukaDraf(d) { f = d.f; editing = d.editing; $('fDel').hidden = !editing; renderForm(); $('dForm').showModal(); }

/* ---------- Untuk ekspor (Excel dan KMZ) ---------- */
async function fotoExcel(daftar, lapor) {
  const total = daftar.reduce((n, r) => n + (r.foto?.length || 0), 0), hasil = []; let n = 0;
  for (const r of daftar) {
    const baris = [];
    for (const id of r.foto || []) {
      lapor(++n, total);
      const x = await ambilFoto(id); if (!x) continue;
      const k = await kecilkan(x.blob, SISI_EXCEL, .72);
      baris.push({data: new Uint8Array(await k.blob.arrayBuffer()), w: k.w, h: k.h});
    }
    hasil.push(baris);
  }
  return hasil;
}
async function fotoZip(daftar, lapor) {
  const total = daftar.reduce((n, r) => n + (r.foto?.length || 0), 0), files = [], pakai = {}; let n = 0;
  for (const r of daftar) for (const id of r.foto || []) {
    lapor(++n, total);
    const x = await ambilFoto(id); if (!x) continue;
    const dasar = `${r.penyulang}/${r.nama} ${jenisOf(r.jenis).nama}`.replace(/[\\:*?"<>|]/g, '-'), i = pakai[dasar] = (pakai[dasar] || 0) + 1;
    files.push([`${dasar} ${i}.jpg`, new Uint8Array(await x.blob.arrayBuffer())]);
  }
  return zip(files, 'application/zip');
}
