'use strict';
/* Ekspor KMZ (Google Earth, dengan foto) dan GPX (aplikasi GPS, tanpa foto). */
const KMZ_TYPE = 'application/vnd.google-earth.kmz', GPX_TYPE = 'application/gpx+xml';

// [[nama kolom, isi], …] seperti di Excel, tanpa kolom kosong
const isian = r => toRow(r).map((v, i) => [XLSX_HEAD[i], v?.date || v]).filter(([, v]) => v !== '' && v != null);

async function ikonKmz(j) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), tiang = j.id === 'jtm_tiang';
  g.beginPath(); g.arc(32, 32, 27, 0, 7); g.fillStyle = tiang ? '#ffd21f' : j.warna; g.fill();
  g.lineWidth = 8; g.strokeStyle = tiang ? '#14181f' : '#fff'; g.stroke();
  if (!tiang) { g.fillStyle = '#fff'; g.font = `bold ${j.kode.length > 3 ? 16 : 20}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(j.kode, 32, 33); }
  return new Uint8Array(await (await new Promise(ok => c.toBlob(ok, 'image/png'))).arrayBuffer());
}

// Warna KML berurutan aabbggrr
const warnaKml = h => 'ff' + h.slice(5, 7) + h.slice(3, 5) + h.slice(1, 3);
// Garis jaringan semua penyulang di daftar (dipakai Export biasa); Peta aset memberi garisnya sendiri
function garisDaftar(daftar) {
  const per = new Map();
  for (const r of daftar) { const k = ulpRec(r) + '|' + r.penyulang; (per.get(k) || per.set(k, []).get(k)).push(r); }
  return [...per.values()].map((rs, i) => ({p: rs[0].penyulang, warna: WARNA_P[i % WARNA_P.length], ruas: ruasPenyulang(rs)})).filter(g => g.ruas.length);
}
async function buatKmz(daftar, judul, lapor = () => {}, garis = garisDaftar(daftar)) {
  const foto = await fotoExcel(daftar, lapor), berkas = [], gaya = [], folder = new Map();
  for (const id of new Set(daftar.map(r => r.jenis))) {
    const j = jenisOf(id); berkas.push([`files/${id}.png`, await ikonKmz(j)]);
    gaya.push(`<Style id="${xesc(id)}"><IconStyle><scale>${id === 'jtm_tiang' ? .6 : .9}</scale><Icon><href>files/${xesc(id)}.png</href></Icon></IconStyle><LabelStyle><scale>.7</scale></LabelStyle></Style>`);
  }
  daftar.forEach((r, i) => {
    const gambar = foto[i].map(p => { const nama = `files/foto-${berkas.length}.jpg`; berkas.push([nama, p.data]); return `<p><img src="${nama}" width="${p.w > p.h ? 400 : 300}"></p>`; }).join('');
    const data = isian(r), html = `${gambar}<table>${data.map(([k, v]) => `<tr><td><b>${esc(k)}</b></td><td>${esc(v)}</td></tr>`).join('')}</table>`;
    const tanda = `<Placemark><name>${xesc(r.nama || r.kode)}</name><styleUrl>#${xesc(r.jenis)}</styleUrl><description><![CDATA[${html}]]></description><ExtendedData>${data.map(([k, v]) => `<Data name="${xesc(k)}"><value>${xesc(v)}</value></Data>`).join('')}</ExtendedData><Point><coordinates>${r.lon},${r.lat},0</coordinates></Point></Placemark>`;
    const p = folder.get(r.penyulang) || folder.set(r.penyulang, new Map()).get(r.penyulang), n = jenisOf(r.jenis).nama;
    p.set(n, (p.get(n) || '') + tanda);
  });
  // Jaringan: satu garis berwarna per penyulang, disimpan di folder penyulangnya
  const jalur = new Map(garis.map(g => [g.p, g]));
  garis.forEach((g, i) => gaya.push(`<Style id="garis${i}"><LineStyle><color>${warnaKml(g.warna)}</color><width>4</width></LineStyle></Style>`));
  for (const g of garis) if (!folder.has(g.p)) folder.set(g.p, new Map());
  const garisKml = p => { const g = jalur.get(p); if (!g) return ''; const i = garis.indexOf(g);
    return `<Placemark><name>Jaringan ${xesc(p)}</name><description>${g.ruas.length} ruas · ${xesc(kmTeks(panjangRuas(g.ruas)))}</description><styleUrl>#garis${i}</styleUrl><MultiGeometry>${g.ruas.map(([a, b]) => `<LineString><tessellate>1</tessellate><coordinates>${a.lon},${a.lat},0 ${b.lon},${b.lat},0</coordinates></LineString>`).join('')}</MultiGeometry></Placemark>`; };
  const isi = [...folder].map(([p, js]) => `<Folder><name>${xesc(p)}</name>${garisKml(p)}${[...js].map(([n, t]) => `<Folder><name>${xesc(n)}</name>${t}</Folder>`).join('')}</Folder>`).join('\n');
  return zip([['doc.kml', `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${xesc(judul)}</name>${gaya.join('')}${isi}</Document></kml>`], ...berkas], KMZ_TYPE);
}

function buatGpx(daftar, judul) {
  const titik = daftar.map(r => `<wpt lat="${r.lat}" lon="${r.lon}"><name>${xesc(r.nama || r.kode)}</name><desc>${xesc(isian(r).filter(([k]) => !['Nama', 'Latitude', 'Longitude'].includes(k)).map(([k, v]) => `${k}: ${v}`).join('; '))}</desc><type>${xesc(jenisOf(r.jenis).nama)}</type></wpt>`).join('\n');
  return new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Tagging Aset JTM" xmlns="http://www.topografix.com/GPX/1/1"><metadata><name>${xesc(judul)}</name></metadata>\n${titik}\n</gpx>`], {type: GPX_TYPE});
}
