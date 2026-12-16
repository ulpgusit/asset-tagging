'use strict';
/* Nama area (desa, atau setingkat di atasnya) dari OpenStreetMap, disimpan di HP untuk dipakai tanpa sinyal. */
const AREA_JARAK = 150;        // meter; dalam jarak ini nama area tidak ditanyakan lagi
const AREA_OFFLINE = 500;      // meter; tanpa sinyal, pakai nama tersimpan paling jauh sejauh ini
// Dari yang terkecil. Nama jalan sengaja tidak dipakai.
const AREA_URUT = ['neighbourhood', 'hamlet', 'quarter', 'village', 'suburb', 'town', 'subdistrict', 'city_district', 'district', 'municipality', 'city', 'county'];

let areaSimpan = [];           // [{lat, lon, nama}]
try { areaSimpan = JSON.parse(localStorage.getItem('area')) || []; } catch {}
let areaAntre = Promise.resolve(), areaMinta = 0, areaGagal = 0;

function areaDekat(t, batas) {
  let hasil = null;
  for (const a of areaSimpan) { const d = meter(t, a); if (d <= batas) { batas = d; hasil = a.nama; } }
  return hasil;
}
// Satu permintaan bergantian dengan jeda, sesuai aturan pakai layanan OpenStreetMap.
function cariArea(t) {
  return areaAntre = areaAntre.then(async () => {
    const ada = areaDekat(t, AREA_JARAK); if (ada) return ada;
    if (!navigator.onLine || Date.now() - areaGagal < 30000) return areaDekat(t, AREA_OFFLINE);
    try {
      const tunggu = areaMinta + 1500 - Date.now(); if (tunggu > 0) await new Promise(r => setTimeout(r, tunggu));
      areaMinta = Date.now();
      const batal = new AbortController(), jam = setTimeout(() => batal.abort(), 8000);
      const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${t.lat.toFixed(5)}&lon=${t.lon.toFixed(5)}&zoom=18&addressdetails=1&accept-language=id`, {signal: batal.signal});
      if (!r.ok) throw Error(r.status);
      const a = (await r.json()).address || {}; clearTimeout(jam);
      const nama = AREA_URUT.map(k => a[k]).find(Boolean); if (!nama) return null;
      const rapi = nama.replace(/\b(i{1,3}|iv|vi{0,3}|ix|x)\b/gi, m => m.toUpperCase());
      areaSimpan.push({lat: t.lat, lon: t.lon, nama: rapi}); areaSimpan = areaSimpan.slice(-500);
      try { localStorage.setItem('area', JSON.stringify(areaSimpan)); } catch {}
      return rapi;
    } catch { areaGagal = Date.now(); return areaDekat(t, AREA_OFFLINE); }
  });
}

/* Nama area di bawah kamera */
let areaKini = null, areaTitik = null, areaSibuk = false;
async function tampilArea() {
  const t = titik(); if (!t || areaSibuk) return;
  if (areaKini && meter(areaTitik, t) < AREA_JARAK) return;
  areaSibuk = true;
  try { areaKini = await cariArea(t); areaTitik = t; } finally { areaSibuk = false; }
  $('area').hidden = !areaKini; $('areaTeks').textContent = areaKini || '';
}

/* Petunjuk contoh nama: jenis aset + nama area terdekat, misalnya "Contoh: LBS DAHANA" */
const contohNama = () => `Contoh: ${(SARAN[f.jenis] || jenisOf(f.jenis).nama).toUpperCase()} ${(areaDekat(f, AREA_OFFLINE) || 'nama lokasi').toUpperCase()}`;
async function muatContoh() {
  const form = f; if (!form?.jenis || form.jenis === 'jtm_tiang' || isGardu(form.jenis)) return;
  await cariArea({lat: form.lat, lon: form.lon});
  const i = $('i_nama'); if (f === form && i && form.jenis !== 'jtm_tiang' && !isGardu(form.jenis)) i.placeholder = contohNama();
}

/* Saran nama FCO: "FCO HAR" + nama area */
const SARAN = {jtm_fco_jar: 'FCO HAR', jtm_fco_lat: 'FCO LATERAL'};
async function saranNama() {
  const form = f, awal = SARAN[form?.jenis];
  if (!awal || (form.nama && !form.namaAuto)) return;
  const pasang = nama => {
    form.nama = nama; form.namaAuto = true;
    const i = $('i_nama'); if (i) i.value = nama;
    $('fT').textContent = nama; simpanDraf();
  };
  pasang(awal);
  const area = await cariArea({lat: form.lat, lon: form.lon});
  if (area && f === form && form.namaAuto && SARAN[form.jenis] === awal) pasang(`${awal} ${area.toUpperCase()}`);
}
