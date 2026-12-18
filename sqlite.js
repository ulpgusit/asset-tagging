'use strict';
/* Pembaca file SQLite sederhana (hanya baca), untuk proyek SW Maps (.swm2 di dalam .swmz).
   bacaSqlite(Uint8Array) -> {namaTabel: [{kolom: nilai, …}, …]} */
function bacaSqlite(u8) {
  const v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), dec = new TextDecoder();
  if (dec.decode(u8.subarray(0, 15)) !== 'SQLite format 3') throw Error('Database proyek tidak dikenali.');
  const ps = v.getUint16(16) === 1 ? 65536 : v.getUint16(16), U = ps - u8[20];
  const hal = n => (n - 1) * ps;
  function varint(p) {
    let x = 0;
    for (let i = 0; i < 8; i++) { const b = u8[p + i]; x = x * 128 + (b & 127); if (!(b & 128)) return [x, i + 1]; }
    return [x * 256 + u8[p + 8], 9];
  }
  function muatan(p, P) { // isi sel, termasuk halaman luapan
    const X = U - 35;
    if (P <= X) return u8.subarray(p, p + P);
    const M = Math.floor((U - 12) * 32 / 255) - 23, K = M + (P - M) % (U - 4), lokal = K <= X ? K : M;
    const out = new Uint8Array(P); out.set(u8.subarray(p, p + lokal));
    let o = lokal, next = v.getUint32(p + lokal);
    while (next && o < P) { const a = hal(next), n = Math.min(U - 4, P - o); out.set(u8.subarray(a + 4, a + 4 + n), o); o += n; next = v.getUint32(a); }
    return out;
  }
  function rekaman(b) {
    const d = new DataView(b.buffer, b.byteOffset, b.byteLength);
    let [h, n] = varintDi(b, 0), p = n, q = h; const out = [];
    while (p < h) {
      const [t, m] = varintDi(b, p); p += m;
      if (t === 0) out.push(null);
      else if (t >= 1 && t <= 6) {
        const len = [0, 1, 2, 3, 4, 6, 8][t]; let x = 0;
        for (let i = 0; i < len; i++) x = x * 256 + b[q + i];
        if (b[q] & 128) x -= 2 ** (8 * len); // bilangan negatif
        out.push(x); q += len;
      } else if (t === 7) { out.push(d.getFloat64(q)); q += 8; }
      else if (t === 8 || t === 9) out.push(t - 8);
      else if (t >= 12) {
        const len = (t - (t % 2 ? 13 : 12)) / 2, isi = b.subarray(q, q + len);
        out.push(t % 2 ? dec.decode(isi) : isi); q += len;
      } else out.push(null);
    }
    return out;
  }
  function varintDi(b, p) {
    let x = 0;
    for (let i = 0; i < 8; i++) { const c = b[p + i]; x = x * 128 + (c & 127); if (!(c & 128)) return [x, i + 1]; }
    return [x * 256 + b[p + 8], 9];
  }
  function baris(akar) { // semua baris tabel: [rowid, [nilai…]]
    const out = [], tumpuk = [akar];
    while (tumpuk.length) {
      const n = tumpuk.pop(), a = hal(n), h = n === 1 ? a + 100 : a, jenis = u8[h], jml = v.getUint16(h + 3);
      const sel = i => a + v.getUint16(h + (jenis === 5 ? 12 : 8) + 2 * i);
      if (jenis === 13) for (let i = 0; i < jml; i++) {
        let p = sel(i); const [P, m] = varint(p); p += m; const [id, k] = varint(p); p += k;
        out.push([id, rekaman(muatan(p, P))]);
      } else if (jenis === 5) {
        tumpuk.push(v.getUint32(h + 8));
        for (let i = jml - 1; i >= 0; i--) tumpuk.push(v.getUint32(sel(i)));
      }
    }
    return out.sort((x, y) => x[0] - y[0]);
  }
  const kolom = sql => {
    const isi = sql.slice(sql.indexOf('(') + 1, sql.lastIndexOf(')'));
    const bagian = []; let d = 0, s = '';
    for (const c of isi) { if (c === '(') d++; if (c === ')') d--; if (c === ',' && !d) { bagian.push(s); s = ''; } else s += c; }
    bagian.push(s);
    return bagian.map(x => x.trim()).filter(x => !/^(PRIMARY|UNIQUE|FOREIGN|CHECK|CONSTRAINT)\b/i.test(x))
      .map(x => { const nama = x.match(/^["`[]?([^"`\]\s]+)/)[1]; return {nama, idBaris: /INTEGER\s+PRIMARY\s+KEY/i.test(x)}; });
  };
  const hasil = {};
  for (const [, [type, name, , root, sql]] of baris(1)) {
    if (type !== 'table' || !root || !sql || /^sqlite_/.test(name) || /VIRTUAL/i.test(sql)) continue;
    try {
      const k = kolom(sql);
      hasil[name] = baris(root).map(([id, nilai]) => Object.fromEntries(k.map((c, i) => [c.nama, c.idBaris && nilai[i] == null ? id : nilai[i]])));
    } catch { /* tabel yang tidak terbaca dilewati */ }
  }
  return hasil;
}
