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
let fotoBuka = '';
function mulaiFoto() {
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-foto]'); if (!b) return;
  fotoBuka = b.dataset.foto; $('fotoBesar').src = await urlFoto(fotoBuka);
  $('fotoHapus').hidden = !($('dForm').open && f?.foto.includes(fotoBuka));
  $('dFoto').showModal();
});
$('fotoHapus').onclick = () => { // berkasnya baru dibersihkan saat aplikasi dibuka lagi, jadi batal mengubah tetap aman
  f.foto = f.foto.filter(x => x !== fotoBuka); f.dirty = true; $('dFoto').close(); renderForm();
};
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
