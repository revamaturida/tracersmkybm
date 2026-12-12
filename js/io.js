/* Impor / ekspor Excel & CSV, backup */
(() => {
const U = TS.u;
const IO = TS.io = {};

const EXTRA = [{ k: 'updatedAt', label: 'Tanggal Terakhir Diperbarui' }, { k: 'label', label: 'Label Data' }];
const COLS = () => [{ k: 'no', label: 'No' }, ...TS.FIELDS, ...EXTRA];

const cell = (a, k) => {
  if (k === 'gender') return TS.GENDER[a.gender] || '';
  if (k === 'status') return TS.statusOf(a.status).label;
  if (k === 'updatedAt') return a.updatedAt ? a.updatedAt.slice(0, 10) : '';
  if (k === 'label') return a.isDemo ? 'DEMO' : '';
  return a[k] == null ? '' : a[k];
};

const styleSheet = (ws, widths) => {
  const head = ws.getRow(1);
  head.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  head.alignment = { vertical: 'middle', wrapText: true };
  head.height = 30;
  head.eachCell(c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B1F4D' } }; });
  widths.forEach((w, i) => ws.getColumn(i + 1).width = w);
  ws.views = [{ state: 'frozen', ySplit: 1 }];
};

const alumniSheet = (wb, name, list) => {
  const cols = COLS();
  const ws = wb.addWorksheet(name);
  ws.addRow(cols.map(c => c.label));
  list.forEach((a, i) => ws.addRow(cols.map(c => c.k === 'no' ? i + 1 : cell(a, c.k))));
  styleSheet(ws, cols.map(c => c.k === 'no' ? 6 : ['nama','perusahaan','alamat','catatan','kampus'].includes(c.k) ? 30 : 18));
  ['nisn', 'wa'].forEach(k => ws.getColumn(cols.findIndex(c => c.k === k) + 1).numFmt = '@');
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } };
};

const summarySheet = (wb, list, scope) => {
  const ws = wb.addWorksheet('Ringkasan');
  const c = TS.stats.count(list);
  ws.addRow(['Indikator', 'Jumlah', 'Persentase']);
  ws.addRow(['Total Alumni', c.total, c.total ? 1 : 0]);
  TS.STATUS.forEach(s => ws.addRow([s.label, c[s.key], c['p_' + s.key] / 100]));
  ws.addRow(['Keterserapan (Bekerja saja)', c.bekerja, c.pKerja / 100]);
  ws.addRow(['Keterserapan (Bekerja + Wirausaha)', c.bekerja + c.wirausaha, c.pProduktif / 100]);
  ws.addRow([]); ws.addRow(['Cakupan data', scope]);
  ws.addRow(['Diunduh', U.dateTime(new Date().toISOString())]);
  if (list.some(a => a.isDemo)) ws.addRow(['PERHATIAN', 'Berisi data DEMO (contoh fiktif), bukan data resmi.']);
  ws.addRow([]);
  const start = ws.rowCount + 1;
  ws.addRow(['Tahun Lulusan', 'Total', ...TS.STATUS.map(s => s.label), '% Bekerja', '% Bekerja+Wirausaha']);
  TS.stats.byYear(list).forEach(y => {
    const row = ws.addRow([y.year, y.total, ...TS.STATUS.map(s => y[s.key]), y.pKerja / 100, y.pProduktif / 100]);
    row.getCell(8).numFmt = '0.0%'; row.getCell(9).numFmt = '0.0%';
  });
  ws.getRow(start).font = { bold: true };
  for (let i = 2; i <= 9; i++) if (i <= 2 || ws.getRow(i).getCell(3).value != null) ws.getRow(i).getCell(3).numFmt = '0.0%';
  styleSheet(ws, [36, 18, 16, 14, 18, 15, 14, 14, 20]);
};

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const saveWb = async (wb, name) => U.download(new Blob([await wb.xlsx.writeBuffer()], { type: XLSX_TYPE }), name);

IO.exportExcel = async (list, scope, fileName) => {
  const wb = new ExcelJS.Workbook();
  alumniSheet(wb, 'Data Alumni', list);
  summarySheet(wb, list, scope);
  await saveWb(wb, fileName || `Data-Alumni-SMK-Budi-Mandiri-${U.today()}.xlsx`);
};

const TEMPLATE_KEYS = TS.FIELDS;
IO.template = async () => {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Data Alumni');
  ws.addRow(TEMPLATE_KEYS.map(f => f.label));
  styleSheet(ws, TEMPLATE_KEYS.map(() => 22));
  TEMPLATE_KEYS.forEach((f, i) => { if (f.k !== 'tahun') ws.getColumn(i + 1).numFmt = '@'; });
  const help = wb.addWorksheet('Petunjuk');
  help.addRow(['Kolom', 'Aturan pengisian']);
  [['Wajib', 'NIS/NISN, Nama Lengkap, Jenis Kelamin, Tahun Lulusan, Jurusan'],
   ['NIS/NISN', 'Format sel Teks agar angka 0 di depan tidak hilang. Tidak boleh ganda.'],
   ['Jenis Kelamin', 'L / P / Laki-laki / Perempuan'],
   ['Jurusan', 'TKJ/TJKT, TKR Otomotif, atau nama jurusan lain'],
   ['Status Alumni', TS.STATUS.map(s => s.label).join(', ') + '. Kosong = Belum Terlacak'],
   ['Kategori Pekerjaan', TS.KATEGORI.join(', ')],
   ['Tanggal Mulai Bekerja', 'TTTT-BB-HH atau HH/BB/TTTT'],
   ['Kolom khusus status', 'Kolom pekerjaan/kuliah/usaha hanya disimpan bila sesuai dengan Status Alumni']
  ].forEach(r => help.addRow(r));
  styleSheet(help, [24, 90]);
  await saveWb(wb, 'Template-Impor-Alumni.xlsx');
};

const parseCSV = text => {
  text = text.replace(/^﻿/, '');
  const first = text.split(/\r?\n/)[0] || '';
  const delim = [';', ',', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows = []; let row = [], v = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { v += '"'; i++; } else q = false; }
      else v += ch;
    } else if (ch === '"' && v === '') q = true;
    else if (ch === delim) { row.push(v); v = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(v); rows.push(row); row = []; v = ''; }
    else v += ch;
  }
  if (q) throw new Error('Berkas CSV rusak: ada tanda kutip yang tidak ditutup.');
  if (v !== '' || row.length) { row.push(v); rows.push(row); }
  return rows;
};

const cellValue = v => {
  if (v == null) return '';
  if (v instanceof Date) return v;
  if (typeof v === 'object') {
    if (v.richText) return v.richText.map(t => t.text).join('');
    if ('result' in v) return cellValue(v.result);
    if ('text' in v) return cellValue(v.text);
    return '';
  }
  return v;
};

IO.readFile = async file => {
  if (file.size > 10 * 1024 * 1024) throw new Error('Ukuran berkas melebihi 10 MB.');
  const name = file.name.toLowerCase();
  if (name.endsWith('.csv')) {
    const buf = await file.arrayBuffer();
    let text;
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); }
    catch { text = new TextDecoder('windows-1252').decode(buf); }
    return parseCSV(text);
  }
  if (name.endsWith('.xlsx')) {
    const wb = new ExcelJS.Workbook();
    try { await wb.xlsx.load(await file.arrayBuffer()); }
    catch { throw new Error('Berkas Excel tidak dapat dibaca. Pastikan formatnya .xlsx yang tidak rusak atau terkunci.'); }
    const ws = wb.worksheets[0];
    if (!ws) throw new Error('Berkas Excel tidak memiliki lembar kerja.');
    const rows = [];
    for (let r = 1; r <= ws.rowCount; r++) {
      const row = ws.getRow(r), out = [];
      for (let c = 1; c <= ws.columnCount; c++) out.push(cellValue(row.getCell(c).value));
      rows.push(out);
    }
    return rows;
  }
  throw new Error('Gunakan berkas .xlsx atau .csv. Untuk .xls lama, simpan ulang sebagai .xlsx.');
};

const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const ALIASES = {
  nisn: ['nisn','nis','nisnisn','nomorinduk'], nama: ['nama','namalengkap','namaalumni'], gender: ['jeniskelamin','jk','gender','lp'],
  tahun: ['tahunlulusan','tahunlulus','angkatan','tahun'], jurusan: ['jurusan','kompetensikeahlian','programkeahlian'],
  wa: ['nomorwhatsapp','whatsapp','nowa','wa','nohp','nomorhp'], alamat: ['alamat'], status: ['statusalumni','status'],
  perusahaan: ['namaperusahaantempatbekerja','namaperusahaan','perusahaan','tempatbekerja'], jabatan: ['jabatanposisi','jabatan','posisi','jabatanposisipekerjaan'],
  kategori: ['kategoripekerjaan','jenispekerjaan'], industri: ['bidangindustri','industri'], kotaKerja: ['kotatempatbekerja','kotakerja'],
  tglKerja: ['tanggalmulaibekerja','tglmulaikerja'], kampus: ['perguruantinggi','namaperguruantinggi','kampus','universitas'],
  prodi: ['programstudi','prodi'], bidangUsaha: ['bidangusaha'], catatan: ['catatantambahan','catatan','keterangan'],
  label: ['labeldata']
};

const mapGender = v => { const s = norm(v); return ['l','lakilaki','pria','lk'].includes(s) ? 'L' : ['p','perempuan','wanita','pr'].includes(s) ? 'P' : v; };
const mapStatus = v => {
  const s = norm(v);
  if (!s) return '';
  const m = { bekerja: 'bekerja', sudahbekerja: 'bekerja', kerja: 'bekerja', belumbekerja: 'belum', wirausaha: 'wirausaha', wiraswasta: 'wirausaha',
    melanjutkankuliah: 'kuliah', kuliah: 'kuliah', belumterlacak: 'terlacak', tidakterlacak: 'terlacak' };
  return m[s] || '?';
};
const mapJurusan = (v, known) => {
  const s = norm(v);
  if (['tkj','tjkt','tkjtjkt'].includes(s)) return 'TKJ/TJKT';
  if (['tkr','tkro','tkrotomotif','tkrtkrotomotif','teknikkendaraanringan','teknikkendaraanringanotomotif'].includes(s)) return 'TKR Otomotif';
  return known.find(j => norm(j) === s) || U.clean(v);
};
const mapDate = v => {
  if (v instanceof Date) return isNaN(v) ? '' : v.toISOString().slice(0, 10);
  const s = U.clean(v); if (!s) return '';
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/), y, mo, d;
  if (m) [, y, mo, d] = m;
  else if ((m = s.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/))) [, d, mo, y] = m;
  else return s;
  const iso = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const check = new Date(iso + 'T00:00:00Z');
  return !isNaN(check) && check.toISOString().slice(0, 10) === iso ? iso : s;
};

/* Menganalisis baris berkas TANPA menyimpan apa pun */
IO.analyze = (rows, updateExisting) => {
  const headerIndex = rows.findIndex(r => r.some(c => ALIASES.nisn.includes(norm(c))));
  if (headerIndex < 0) throw new Error('Baris judul tidak ditemukan. Berkas harus memiliki kolom "NIS/NISN". Unduh template sebagai acuan.');
  const map = {};
  rows[headerIndex].forEach((h, i) => { const k = Object.keys(ALIASES).find(key => ALIASES[key].includes(norm(h))); if (k && !(k in map)) map[k] = i; });
  if (!('nama' in map)) throw new Error('Kolom "Nama Lengkap" tidak ditemukan.');
  const result = { add: [], update: [], skip: [], errors: [], warnings: [], newJurusan: new Set() };
  const seen = new Set(), known = [...TS.db.settings.jurusan];
  rows.slice(headerIndex + 1).forEach((r, idx) => {
    const line = headerIndex + idx + 2;
    if (!r.some(c => U.clean(c) !== '')) return;
    const raw = {};
    Object.entries(map).forEach(([k, i]) => raw[k] = r[i] instanceof Date ? r[i] : U.clean(r[i]));
    const who = raw.nama || '(tanpa nama)';
    const fail = msg => result.errors.push({ line, who, msg });
    if (typeof raw.nisn === 'string' && /e\+/i.test(raw.nisn)) return fail('NIS/NISN berubah menjadi notasi ilmiah. Format kolomnya sebagai Teks.');
    const existing = raw.nisn ? TS.db.findByNisn(raw.nisn) : null;
    const key = U.nisnKey(raw.nisn);
    if (key && seen.has(key)) return fail('NIS/NISN muncul dua kali di dalam berkas.');
    if (key) seen.add(key);
    if (existing && !updateExisting) return result.skip.push({ line, who, msg: 'NIS/NISN sudah ada di database' });

    const incoming = {};
    Object.entries(raw).forEach(([k, v]) => { if (v !== '' && k !== 'label') incoming[k] = v; });
    if (incoming.gender) incoming.gender = mapGender(incoming.gender);
    if (incoming.status) {
      const s = mapStatus(incoming.status);
      if (s === '?') return fail(`Status "${incoming.status}" tidak dikenal.`);
      incoming.status = s;
    }
    if (incoming.jurusan) incoming.jurusan = mapJurusan(incoming.jurusan, known);
    if (incoming.tglKerja) incoming.tglKerja = mapDate(incoming.tglKerja);
    if (incoming.kategori) incoming.kategori = TS.KATEGORI.find(k => norm(k) === norm(incoming.kategori)) || 'Lainnya';
    if (incoming.wa && /^8\d{7,}$/.test(incoming.wa)) incoming.wa = '0' + incoming.wa;

    /* Pembaruan: sel kosong tidak menimpa data lama */
    const { record, errors } = TS.db.prepare({ ...(existing || {}), ...incoming });
    if (Object.keys(errors).length) return fail(Object.values(errors).join(' '));
    record.isDemo = norm(raw.label || '') === 'demo';
    const dropped = TS.CONDITIONAL.filter(k => incoming[k] && !record[k]);
    if (dropped.length) result.warnings.push({ line, who, msg: 'Kolom diabaikan karena tidak sesuai status: ' + dropped.map(k => TS.FIELDS.find(f => f.k === k).label).join(', ') });
    if (/^\d{1,9}$/.test(record.nisn) && record.nisn.length >= 7) result.warnings.push({ line, who, msg: `NIS/NISN "${record.nisn}" kurang dari 10 angka. Periksa apakah angka 0 di depan hilang.` });
    if (!known.includes(record.jurusan)) result.newJurusan.add(record.jurusan);
    (existing ? result.update : result.add).push({ record, existing, line, who });
  });
  return result;
};

IO.backup = async () => {
  const stamp = new Date().toISOString();
  U.download(new Blob([JSON.stringify(TS.db.backupObject(), null, 1)], { type: 'application/json' }), `Backup-Tracer-Study-${U.today()}.json`);
  await TS.db.setMeta('lastBackup', stamp);
};
})();
