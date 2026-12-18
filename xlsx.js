// Penulis dan pembaca .xlsx kecil tanpa library, supaya tetap jalan offline.
const XLSX_HEAD = ['Penyulang','Kode','Nama','Jenis Aset','Section','Layer','Latitude','Longitude','Konstruksi','Tanggal Operasi','Kapasitas','Jumlah Jurusan','Merk','Vendor','Nomor Seri','Keterangan'];

const crcTable = Array.from({length:256}, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
function crc32(u8) { let c = 0xFFFFFFFF; for (const b of u8) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
function zip(files, type = XLSX_TYPE) {
  const enc = new TextEncoder(), parts = [], central = [];
  let off = 0;
  for (const [name, text] of files) {
    const n = enc.encode(name), d = typeof text === 'string' ? enc.encode(text) : text, crc = crc32(d);
    const meta = [20, 0x0800, 0, 0, 0x21]; // versi, UTF-8, tanpa kompresi, jam, tanggal 1980-01-01
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); meta.forEach((v, i) => h.setUint16(4 + i * 2, v, true));
    h.setUint32(14, crc, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, n.length, true);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); meta.forEach((v, i) => c.setUint16(6 + i * 2, v, true));
    c.setUint32(16, crc, true); c.setUint32(20, d.length, true); c.setUint32(24, d.length, true); c.setUint16(28, n.length, true); c.setUint32(42, off, true);
    parts.push(h.buffer, n, d); central.push(c.buffer, n);
    off += 30 + n.length + d.length;
  }
  const size = central.reduce((s, b) => s + b.byteLength, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...central, e.buffer], {type});
}

const xesc = s => String(s).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const colName = i => String.fromCharCode(65 + i);

// rows: larik berisi 16 nilai. number => angka, {date:'yyyy-mm-dd'} => tanggal Excel, lainnya => teks.
// photos[i]: larik {data, w, h} (JPEG) untuk baris ke-i, masuk ke kolom Foto di ujung kanan.
// Bawaan: gambar di dalam sel (Excel 2024/365). atas=true: gambar mengambang di atas sel (semua versi).
function writeXlsx(rows, photos = [], atas = false) {
  const nf = photos.reduce((m, p) => Math.max(m, p.length), 0), last = colName(XLSX_HEAD.length - 1 + nf), pics = [];
  const cell = (v, ref, head) => {
    if (v === '' || v == null) return '';
    if (typeof v === 'number') return `<c r="${ref}"><v>${v}</v></c>`;
    if (v.pic) return atas ? '' : `<c r="${ref}" t="e" vm="${v.pic}"><v>#VALUE!</v></c>`;
    if (v.date) return `<c r="${ref}" s="1"><v>${Date.parse(v.date + 'T00:00:00Z') / 864e5 + 25569}</v></c>`;
    return `<c r="${ref}"${head ? ' s="2"' : ''} t="inlineStr"><is><t xml:space="preserve">${xesc(v)}</t></is></c>`;
  };
  const all = [[...XLSX_HEAD, ...Array.from({length: nf}, (_, i) => i ? 'Foto ' + (i + 1) : 'Foto')],
    ...rows.map((r, y) => [...r, ...(photos[y] || []).map((p, i) => ({pic: pics.push({...p, x: XLSX_HEAD.length + i, y: y + 1})}))])];
  const body = all.map((r, y) => `<row r="${y + 1}"${nf ? ` ht="${y ? 96 : 15.75}" customHeight="1"` : ''}>${r.map((v, x) => cell(v, colName(x) + (y + 1), !y)).join('')}</row>`).join('');
  const lebar = [11, 10, 24, 22, 9, 8, 13, 13, 12, 16, 11, 15, 14, 14, 16, 30, ...Array(nf).fill(22)];
  const widths = lebar.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('');
  const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006/';
  const CT = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const n = pics.length, sel = n && !atas, gambar = n && atas;
  const V = 'http://schemas.microsoft.com/office/spreadsheetml/2017/richdata', rel = (i, type, target) => `<Relationship Id="rId${i}" Type="${type}" Target="${target}"/>`;
  const over = (p, t) => `<Override PartName="/xl/${p}" ContentType="${t}"/>`, each = fn => pics.map((p, i) => fn(p, i)).join('');
  const imgRels = `${X}<Relationships xmlns="${P}relationships">${each((p, i) => rel(i + 1, R + '/image', `../media/image${i + 1}.jpg`))}</Relationships>`;
  const tipe = n ? '<Default Extension="jpg" ContentType="image/jpeg"/>' : '';
  const tipeSel = sel ? over('metadata.xml', CT + 'sheetMetadata+xml') + ['rdrichvalue', 'rdrichvaluestructure', 'rdRichValueTypes', 'richValueRel'].map(x => over(`richData/${x}.xml`, `application/vnd.ms-excel.${x.toLowerCase()}+xml`)).join('') : gambar ? over('drawings/drawing1.xml', 'application/vnd.openxmlformats-officedocument.drawing+xml') : '';
  const MS = 'http://schemas.microsoft.com/office/', relSel = sel ? rel(3, R + '/sheetMetadata', 'metadata.xml') + rel(4, MS + '2022/10/relationships/richValueRel', 'richData/richValueRel.xml') + rel(5, MS + '2017/06/relationships/rdRichValue', 'richData/rdrichvalue.xml') + rel(6, MS + '2017/06/relationships/rdRichValueStructure', 'richData/rdrichvaluestructure.xml') + rel(7, MS + '2017/06/relationships/rdRichValueTypes', 'richData/rdRichValueTypes.xml') : '';
  const extra = pics.map((p, i) => [`xl/media/image${i + 1}.jpg`, p.data]);
  if (sel) extra.push(
    ['xl/metadata.xml', `${X}<metadata xmlns="${M}" xmlns:xlrd="${V}"><metadataTypes count="1"><metadataType name="XLRICHVALUE" minSupportedVersion="120000" copy="1" pasteAll="1" pasteValues="1" merge="1" splitFirst="1" rowColShift="1" clearFormats="1" clearComments="1" assign="1" coerce="1"/></metadataTypes><futureMetadata name="XLRICHVALUE" count="${n}">${each((p, i) => `<bk><extLst><ext uri="{3e2802c4-a4d2-4d8b-9148-e3be6c30e623}"><xlrd:rvb i="${i}"/></ext></extLst></bk>`)}</futureMetadata><valueMetadata count="${n}">${each((p, i) => `<bk><rc t="1" v="${i}"/></bk>`)}</valueMetadata></metadata>`],
    ['xl/richData/rdrichvalue.xml', `${X}<rvData xmlns="${V}" count="${n}">${each((p, i) => `<rv s="0"><v>${i}</v><v>5</v></rv>`)}</rvData>`],
    ['xl/richData/rdrichvaluestructure.xml', `${X}<rvStructures xmlns="${V}" count="1"><s t="_localImage"><k n="_rvRel:LocalImageIdentifier" t="i"/><k n="CalcOrigin" t="i"/></s></rvStructures>`],
    ['xl/richData/rdRichValueTypes.xml', `${X}<rvTypesInfo xmlns="${V}2"><global><keyFlags><key name="_Self"><flag name="ExcludeFromFile" value="1"/><flag name="ExcludeFromCalcComparison" value="1"/></key></keyFlags></global></rvTypesInfo>`],
    ['xl/richData/richValueRel.xml', `${X}<richValueRels xmlns="${MS}spreadsheetml/2022/richvaluerel" xmlns:r="${R}">${each((p, i) => `<rel r:id="rId${i + 1}"/>`)}</richValueRels>`],
    ['xl/richData/_rels/richValueRel.xml.rels', imgRels]);
  if (gambar) {
    // Posisi ditulis dua kali: menempel ke sel (dibaca Excel) dan absolut (dibaca sebagian aplikasi HP).
    const A = 'http://schemas.openxmlformats.org/drawingml/2006/', EMU = 9525, anchor = (p, i) => {
      const kiri = (lebar.slice(0, p.x).reduce((s, w) => s + w * 8, 0) + 4) * EMU, atasnya = (21 + (p.y - 1) * 128 + 4) * EMU; // kolom 8 piksel per huruf; judul 21, baris foto 128 piksel
      const k = Math.min(148 / p.w, 120 / p.h), cx = Math.round(p.w * k), cy = Math.round(p.h * k);
      return `<xdr:twoCellAnchor editAs="twoCell"><xdr:from><xdr:col>${p.x}</xdr:col><xdr:colOff>${4 * EMU}</xdr:colOff><xdr:row>${p.y}</xdr:row><xdr:rowOff>${4 * EMU}</xdr:rowOff></xdr:from><xdr:to><xdr:col>${p.x}</xdr:col><xdr:colOff>${(4 + cx) * EMU}</xdr:colOff><xdr:row>${p.y}</xdr:row><xdr:rowOff>${(4 + cy) * EMU}</xdr:rowOff></xdr:to><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${i + 2}" name="Foto ${i + 1}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId${i + 1}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="${kiri}" y="${atasnya}"/><a:ext cx="${cx * EMU}" cy="${cy * EMU}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:twoCellAnchor>`;
    };
    extra.push(['xl/drawings/drawing1.xml', `${X}<xdr:wsDr xmlns:xdr="${A}spreadsheetDrawing" xmlns:a="${A}main" xmlns:r="${R}">${each(anchor)}</xdr:wsDr>`],
      ['xl/drawings/_rels/drawing1.xml.rels', imgRels],
      ['xl/worksheets/_rels/sheet1.xml.rels', `${X}<Relationships xmlns="${P}relationships">${rel(1, R + '/drawing', '../drawings/drawing1.xml')}</Relationships>`]);
  }
  return zip([
    ['[Content_Types].xml', `${X}<Types xmlns="${P}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${tipe}<Override PartName="/xl/workbook.xml" ContentType="${CT}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${CT}worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${CT}styles+xml"/>${tipeSel}</Types>`],
    ['_rels/.rels', `${X}<Relationships xmlns="${P}relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${X}<workbook xmlns="${M}" xmlns:r="${R}"><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${X}<Relationships xmlns="${P}relationships"><Relationship Id="rId1" Type="${R}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${R}/styles" Target="styles.xml"/>${relSel}</Relationships>`],
    ['xl/styles.xml', `${X}<styleSheet xmlns="${M}"><numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd"/></numFmts><fonts count="2"><font><sz val="12"/><name val="Calibri"/></font><font><b/><sz val="12"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ['xl/worksheets/sheet1.xml', `${X}<worksheet xmlns="${M}" xmlns:r="${R}"><dimension ref="A1:${last}${all.length}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths}</cols><sheetData>${body}</sheetData><autoFilter ref="A1:${last}${all.length}"/>${gambar ? '<drawing r:id="rId1"/>' : ''}</worksheet>`],
    ...extra
  ]);
}

// Membuka file zip (xlsx, kmz, swmz): daftar nama berkas, lalu isi per berkas bila diminta.
async function bukaZip(blob) {
  const buf = await blob.arrayBuffer(), v = new DataView(buf), dec = new TextDecoder(), files = {};
  let e = buf.byteLength - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw Error('File rusak atau formatnya tidak dikenali.');
  let p = v.getUint32(e + 16, true);
  for (let i = v.getUint16(e + 10, true); i--;) {
    const nl = v.getUint16(p + 28, true);
    files[dec.decode(new Uint8Array(buf, p + 46, nl))] = {m: v.getUint16(p + 10, true), s: v.getUint32(p + 20, true), o: v.getUint32(p + 42, true)};
    p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  const bytes = async name => {
    const f = files[name]; if (!f) return null;
    const raw = new Uint8Array(buf, f.o + 30 + v.getUint16(f.o + 26, true) + v.getUint16(f.o + 28, true), f.s);
    return f.m ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()) : raw.slice();
  };
  const text = async name => { const b = await bytes(name); return b && dec.decode(b); };
  const xml = async name => { const t = await text(name); return t && new DOMParser().parseFromString(t, 'application/xml'); };
  return {names: Object.keys(files), bytes, text, xml};
}

// Membaca sheet pertama; hasilnya larik objek {Penyulang:…, Kode:…}.
// Foto di baris itu (mengambang di atas sel atau di dalam sel) ada di o.__foto sebagai larik byte gambar.
async function readXlsx(blob) {
  const z = await bukaZip(blob), xml = z.xml, RNS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const tags = (n, t) => n ? [...n.getElementsByTagNameNS('*', t)] : [];
  const texts = n => tags(n, 't').map(t => t.textContent).join('');
  const sst = await xml('xl/sharedStrings.xml'), ss = sst ? tags(sst, 'si').map(texts) : [];
  const sheetPath = z.names.filter(n => /^xl\/worksheets\/[^/]+\.xml$/.test(n)).sort()[0], sheet = sheetPath && await xml(sheetPath);
  if (!sheet) throw Error('Tidak ada sheet di file ini.');
  const vm = []; // [nomor baris, indeks nilai gambar di dalam sel]
  const rows = tags(sheet, 'row').map(r => {
    const o = {__baris: +r.getAttribute('r')};
    for (const c of tags(r, 'c')) {
      const t = c.getAttribute('t'), val = tags(c, 'v')[0]?.textContent ?? '';
      if (c.getAttribute('vm')) { vm.push([o.__baris, +c.getAttribute('vm')]); continue; }
      o[c.getAttribute('r').replace(/\d/g, '')] = (t === 's' ? ss[+val] ?? '' : t === 'inlineStr' ? texts(c) : val).trim();
    }
    return o;
  });
  const head = rows.shift() || {}, names = Object.values(head);
  for (const n of ['Penyulang', 'Jenis Aset', 'Latitude', 'Longitude']) if (!names.includes(n)) throw Error(`Kolom "${n}" tidak ada. Pakai file dengan format template aset.`);

  // Foto
  const folder = p => p.slice(0, p.lastIndexOf('/') + 1);
  const jalur = (dasar, t) => { if (t.startsWith('/')) return t.slice(1); const out = []; for (const s of (folder(dasar) + t).split('/')) s === '..' ? out.pop() : s !== '.' && out.push(s); return out.join('/'); };
  const relasi = async p => { const d = await xml(folder(p) + '_rels/' + p.split('/').pop() + '.rels'); return Object.fromEntries(tags(d, 'Relationship').map(r => [r.getAttribute('Id'), {type: r.getAttribute('Type'), target: jalur(p, r.getAttribute('Target'))}])); };
  const foto = {}, tambah = async (baris, p) => { const b = p && await z.bytes(p); if (b) (foto[baris] ||= []).push(b); };
  try {
    for (const r of Object.values(await relasi(sheetPath)).filter(r => r.type.endsWith('/drawing'))) {
      const d = await xml(r.target); if (!d) continue;
      const dr = await relasi(r.target);
      for (const a of [...tags(d, 'twoCellAnchor'), ...tags(d, 'oneCellAnchor')]) {
        const baris = +tags(tags(a, 'from')[0], 'row')[0]?.textContent + 1, id = tags(a, 'blip')[0]?.getAttributeNS(RNS, 'embed');
        if (baris && dr[id]) await tambah(baris, dr[id].target);
      }
    }
    if (vm.length) {
      const wb = Object.values(await relasi('xl/workbook.xml')), cari = s => wb.find(r => r.type.endsWith(s))?.target;
      const meta = await xml(cari('/sheetMetadata') || 'xl/metadata.xml'), rv = await xml(cari('/rdRichValue') || 'xl/richData/rdrichvalue.xml');
      const st = await xml(cari('/rdRichValueStructure') || 'xl/richData/rdrichvaluestructure.xml'), relPath = cari('/richValueRel') || 'xl/richData/richValueRel.xml', rel = await xml(relPath);
      const fm = tags(meta, 'futureMetadata').find(x => x.getAttribute('name') === 'XLRICHVALUE');
      const fmb = tags(fm, 'bk').map(b => +tags(b, 'rvb')[0]?.getAttribute('i'));
      const vmb = tags(tags(meta, 'valueMetadata')[0], 'bk').map(b => fmb[+tags(b, 'rc')[0]?.getAttribute('v')]);
      const kunci = tags(st, 's').map(s => tags(s, 'k').map(k => k.getAttribute('n')).indexOf('_rvRel:LocalImageIdentifier'));
      const gambar = tags(rv, 'rv').map(x => { const k = kunci[+x.getAttribute('s')]; return k >= 0 ? +tags(x, 'v')[k]?.textContent : NaN; });
      const rid = tags(rel, 'rel').map(e => e.getAttributeNS(RNS, 'id')), rr = await relasi(relPath);
      for (const [baris, v] of vm) await tambah(baris, rr[rid[gambar[vmb[v - 1]]]]?.target);
    }
  } catch { /* foto yang tidak terbaca dilewati, datanya tetap dimuat */ }
  return rows.map(r => ({...Object.fromEntries(Object.entries(head).filter(([c]) => c !== '__baris').map(([c, n]) => [n, r[c] ?? ''])), __foto: foto[r.__baris] || []}));
}
