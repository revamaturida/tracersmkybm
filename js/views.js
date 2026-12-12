/* Halaman. Setiap view menerima data TERFILTER dan mengembalikan {html, after()} */
(() => {
const U = TS.u, I = (n, c) => TS.icon(n, c), e = U.esc, n = U.num, p = U.fpct;
const V = TS.views = {};

const demoTag = a => a.isDemo ? '<span class="demo-tag">DEMO</span>' : '';
const chip = k => { const s = TS.statusOf(k); return `<span class="chip"><i style="background:${s.color}"></i>${s.label}</span>`; };
const empty = (msg, action) => `<div class="empty">${I('inbox')}<p>${msg}</p>${action || ''}</div>`;
const card = (title, sub, body, cls, right) => `<section class="card ${cls || ''}"><header class="card-h"><div><h3>${title}</h3>${sub ? `<p>${sub}</p>` : ''}</div>${right || ''}</header>${body}</section>`;
const canvas = (id, label, h) => `<div class="chart" style="height:${h || 280}px"><canvas id="${id}" role="img" aria-label="${e(label)}"></canvas></div>`;
V.chip = chip; V.demoTag = demoTag;

const KPI = [
  { k: 'total', label: 'Total Alumni', icon: 'users', sub: () => 'Seluruh data terdaftar', color: '#2f6bff' },
  { k: 'bekerja', label: 'Sudah Bekerja', icon: 'briefcase-business' },
  { k: 'belum', label: 'Belum Bekerja', icon: 'user-search' },
  { k: 'wirausaha', label: 'Wirausaha', icon: 'store' },
  { k: 'kuliah', label: 'Melanjutkan Kuliah', icon: 'graduation-cap' },
  { k: 'terlacak', label: 'Total Belum Terlacak', icon: 'circle-help' }
];
V.KPI = KPI;
const kpis = c => `<div class="kpis">${KPI.map(m => {
  const color = m.color || TS.statusOf(m.k).color;
  return `<button class="kpi" data-action="kpi" data-status="${m.k}" style="--c:${color}" title="Lihat daftar di Database Alumni">
    <span class="kpi-top"><span class="kpi-label">${m.label}</span><span class="kpi-ic">${I(m.icon)}</span></span>
    <span class="kpi-val" data-kpi="${m.k}">${n(c[m.k])}</span>
    <span class="kpi-sub">${m.sub ? m.sub() : `<b>${p(c['p_' + m.k])}</b> dari total alumni`}</span></button>`;
}).join('')}</div>`;

const meter = (label, def, value, count, total, color) => `<div class="meter">
  <div class="meter-h"><span>${label}</span><strong>${p(value)}</strong></div>
  <div class="track"><i style="width:${Math.min(value, 100)}%;background:${color}"></i></div>
  <small>${def} — ${n(count)} dari ${n(total)} alumni</small></div>`;
const indicators = c => card('Indikator Keterserapan', 'Penyebut: total alumni pada cakupan yang dipilih',
  meter('Bekerja saja', 'Bekerja ÷ Total', c.pKerja, c.bekerja, c.total, TS.STATUS[0].color) +
  meter('Bekerja + Wirausaha', '(Bekerja + Wirausaha) ÷ Total', c.pProduktif, c.bekerja + c.wirausaha, c.total, TS.STATUS[2].color) +
  meter('Cakupan pelacakan', '(Total − Belum Terlacak) ÷ Total', c.pTracked, c.total - c.terlacak, c.total, '#16294f'));

const donut = (c, id) => `<div class="donut-wrap"><div class="donut"><canvas id="${id}" role="img" aria-label="Grafik donat status alumni"></canvas>
  <div class="donut-center"><strong>${n(c.total)}</strong><span>alumni</span></div></div>
  <ul class="legend-list">${TS.STATUS.map(s => `<li><i style="background:${s.color}"></i><span>${s.label}</span><b>${n(c[s.key])}</b><em>${p(c['p_' + s.key])}</em></li>`).join('')}</ul></div>`;

const yearTable = rows => `<div class="table-wrap"><table class="tbl compact"><thead><tr><th>Tahun</th><th class="num">Total</th>${TS.STATUS.map(s => `<th class="num">${s.short}</th>`).join('')}<th class="num">% Bekerja</th><th class="num">% Kerja+Usaha</th></tr></thead>
  <tbody>${rows.map(r => `<tr><td><b>${r.year}</b></td><td class="num">${n(r.total)}</td>${TS.STATUS.map(s => `<td class="num">${n(r[s.key])}</td>`).join('')}<td class="num">${p(r.pKerja)}</td><td class="num">${p(r.pProduktif)}</td></tr>`).join('')}</tbody></table></div>`;

const jobRows = list => TS.stats.jobs(list).map(r => ({ name: r.name, value: r.value }));
const companyRows = (list, limit) => TS.stats.companies(list).slice(0, limit).map(x => ({ name: x.name, value: x.count }));

/* ---------- Dashboard ---------- */
V.dashboard = list => {
  const s = TS.db.settings, c = TS.stats.count(list);
  const years = TS.stats.byYear(list), jur = TS.stats.byJurusan(list, TS.app.hasFilter() ? [] : s.jurusan);
  const top = TS.stats.companies(list).slice(0, 5), story = TS.stats.narrative(list);
  const html = `
  <section class="hero">
    <div><span class="hero-school">${e(s.schoolName.toUpperCase())}</span>
      <h2>ALUMNI &amp; TRACER STUDY DASHBOARD</h2>
      <p>Monitoring Keterserapan Lulusan dan Pemetaan Karier Alumni.</p></div>
    <div class="hero-side">
      <div class="hero-stat"><strong>${p(c.pKerja)}</strong><span>Bekerja</span></div>
      <div class="hero-stat"><strong>${p(c.pProduktif)}</strong><span>Bekerja + Wirausaha</span></div>
      <button class="btn btn-light" data-action="present">${I('presentation')} PRESENTATION MODE</button>
    </div>
  </section>
  ${kpis(c)}
  <div class="grid g-12">
    ${card('Status Alumni', 'Komposisi kondisi saat ini', c.total ? donut(c, 'chStatus') : empty('Belum ada data.'), 'span-7')}
    <div class="span-5">${indicators(c)}</div>
    ${card('Keterserapan per Tahun Lulusan', 'Jumlah alumni tiap angkatan menurut status', c.total ? canvas('chYears', 'Grafik batang status per tahun lulusan', 320) + `<details class="tbl-toggle"><summary>Lihat sebagai tabel</summary>${yearTable(years)}</details>` : empty('Belum ada data.'), 'span-12')}
    ${card('Tren Keterserapan', 'Persentase per tahun lulusan', c.total ? canvas('chTrend', 'Grafik garis tren keterserapan', 270) : empty('Belum ada data.'), 'span-6')}
    ${card('Alumni per Jurusan', 'Angka dalam kurung = total alumni', canvas('chJurusan', 'Grafik jurusan', 270), 'span-6')}
    ${card('Jenis Pekerjaan', 'Alumni bekerja dan wirausaha', canvas('chJobs', 'Grafik jenis pekerjaan', 290), 'span-6')}
    ${card('Perusahaan Penyerap Teratas', 'Berdasarkan alumni berstatus Bekerja', top.length ? `<ol class="rank">${top.map((x, i) => `<li><span class="rank-n">${i + 1}</span><span class="rank-name"><b>${e(x.name)}</b><small>${e([x.industri, x.kota].filter(Boolean).join(' · ') || '—')}</small></span><span class="rank-v">${n(x.count)}</span></li>`).join('')}</ol>` : empty('Belum ada data perusahaan.'), 'span-6', `<a class="link" href="#perusahaan">Lihat semua</a>`)}
    ${card('Ringkasan Otomatis', 'Disusun dari data yang sedang ditampilkan', `<ul class="story">${story.points.map(t => `<li>${e(t)}</li>`).join('')}</ul>`, 'span-12', `<a class="link" href="#laporan">Analisis lengkap</a>`)}
  </div>`;
  return { html, after() {
    if (c.total) { TS.charts.status(document.getElementById('chStatus'), c); TS.charts.years(document.getElementById('chYears'), years); TS.charts.trend(document.getElementById('chTrend'), years); }
    TS.charts.jurusan(document.getElementById('chJurusan'), jur);
    TS.charts.ranking(document.getElementById('chJobs'), jobRows(list));
  } };
};

/* ---------- Database ---------- */
const PAGE = 25;
V.database = list => {
  const st = TS.app.state, [key, dir] = st.sort;
  const rows = [...list].sort((a, b) => {
    const r = key === 'tahun' ? a.tahun - b.tahun : String(a[key] || '').localeCompare(String(b[key] || ''), 'id');
    return (r || a.nama.localeCompare(b.nama, 'id')) * dir;
  });
  st.sorted = rows;
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  st.page = Math.min(Math.max(1, st.page), pages);
  const view = rows.slice((st.page - 1) * PAGE, st.page * PAGE);
  const th = (k, label) => `<th><button class="th-sort" data-action="sort" data-key="${k}">${label}${key === k ? (dir > 0 ? ' ▲' : ' ▼') : ''}</button></th>`;
  const place = a => a.status === 'bekerja' ? [a.perusahaan, a.jabatan] : a.status === 'kuliah' ? [a.kampus, a.prodi] : a.status === 'wirausaha' ? [a.bidangUsaha, 'Usaha sendiri'] : ['', ''];
  const html = `
  <div class="toolbar">
    <button class="btn btn-primary" data-action="add">${I('plus')} Tambah Alumni</button>
    <button class="btn" data-action="import">${I('upload')} Import Excel/CSV</button>
    <button class="btn" data-action="export-xlsx">${I('file-spreadsheet')} Export Excel</button>
    <button class="btn" data-action="export-pdf">${I('file-text')} Export PDF</button>
    <span class="toolbar-note">${n(rows.length)} data ditampilkan${TS.app.hasFilter() ? ' (sesuai filter; ekspor mengikuti filter)' : ''}</span>
  </div>
  <section class="card flush">
    ${rows.length ? `<div class="table-wrap"><table class="tbl" id="alumniTable"><thead><tr><th>No</th>${th('nama', 'Nama / NISN')}<th>L/P</th>${th('tahun', 'Angkatan')}${th('jurusan', 'Jurusan')}${th('status', 'Status')}<th>Tempat / Keterangan</th>${th('updatedAt', 'Diperbarui')}<th class="act">Aksi</th></tr></thead>
    <tbody>${view.map((a, i) => { const [m, s] = place(a); return `<tr data-id="${e(a.id)}">
      <td class="muted">${(st.page - 1) * PAGE + i + 1}</td>
      <td><b>${e(a.nama)}</b> ${demoTag(a)}<small>${e(a.nisn)}</small></td>
      <td>${e(a.gender)}</td><td>${a.tahun}</td><td>${e(a.jurusan)}</td><td>${chip(a.status)}</td>
      <td>${m ? e(m) : '<span class="muted">—</span>'}${s && m ? `<small>${e(s)}</small>` : ''}</td>
      <td class="muted nowrap">${new Date(a.updatedAt).toLocaleDateString('id-ID')}</td>
      <td class="act"><button class="icon-btn" data-action="detail" title="Detail Alumni" aria-label="Detail ${e(a.nama)}">${I('eye')}</button><button class="icon-btn" data-action="edit" title="Edit Data" aria-label="Edit ${e(a.nama)}">${I('pencil')}</button><button class="icon-btn danger" data-action="delete" title="Hapus Data" aria-label="Hapus ${e(a.nama)}">${I('trash-2')}</button></td></tr>`; }).join('')}</tbody></table></div>
    <div class="pager"><span>Halaman ${st.page} dari ${pages}</span><div><button class="btn btn-sm" data-action="page" data-d="-1" ${st.page <= 1 ? 'disabled' : ''}>Sebelumnya</button><button class="btn btn-sm" data-action="page" data-d="1" ${st.page >= pages ? 'disabled' : ''}>Berikutnya</button></div></div>`
    : empty(TS.db.alumni.length ? 'Tidak ada data yang cocok dengan filter.' : 'Database masih kosong.',
        TS.db.alumni.length ? '<button class="btn" data-action="reset">Reset Filter</button>' : '<button class="btn btn-primary" data-action="add">Tambah Alumni</button>')}
  </section>`;
  return { html };
};

/* ---------- Status Keterserapan ---------- */
const followList = (list, status) => {
  const rows = list.filter(a => a.status === status).sort((a, b) => b.tahun - a.tahun || a.nama.localeCompare(b.nama, 'id'));
  if (!rows.length) return empty('Tidak ada alumni pada daftar ini.');
  return `<div class="table-wrap scroll"><table class="tbl compact"><thead><tr><th>Nama</th><th>Angkatan</th><th>Jurusan</th><th>Kontak</th><th class="act">Aksi</th></tr></thead><tbody>
  ${rows.map(a => `<tr data-id="${e(a.id)}"><td><b>${e(a.nama)}</b> ${demoTag(a)}<small>${e(a.nisn)}</small></td><td>${a.tahun}</td><td>${e(a.jurusan)}</td>
    <td>${!a.wa ? '<span class="muted">Belum ada</span>' : !a.isDemo && U.waLink(a.wa) ? `<a class="link" href="${U.waLink(a.wa)}" target="_blank" rel="noopener">${e(a.wa)}</a>` : e(a.wa)}</td>
    <td class="act"><button class="icon-btn" data-action="detail" title="Detail" aria-label="Detail ${e(a.nama)}">${I('eye')}</button><button class="icon-btn" data-action="edit" title="Perbarui status" aria-label="Edit ${e(a.nama)}">${I('pencil')}</button></td></tr>`).join('')}</tbody></table></div>`;
};
V.status = list => {
  const c = TS.stats.count(list);
  const html = `${kpis(c)}<div class="grid g-12">
    ${card('Komposisi Status', '', c.total ? donut(c, 'chStatus2') : empty('Belum ada data.'), 'span-7')}
    <div class="span-5">${indicators(c)}</div>
    ${card(`Alumni Belum Bekerja (${n(c.belum)})`, 'Prioritas pendampingan penyaluran kerja', followList(list, 'belum'), 'span-6')}
    ${card(`Belum Mengisi Tracer Study (${n(c.terlacak)})`, 'Status belum diketahui; tidak dihitung sebagai belum bekerja', followList(list, 'terlacak'), 'span-6')}
    ${card('Definisi Perhitungan', '', `<dl class="defs">${TS.stats.DEFINITIONS.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`, 'span-12')}
  </div>`;
  return { html, after() { if (c.total) TS.charts.status(document.getElementById('chStatus2'), c); } };
};

/* ---------- Angkatan ---------- */
V.angkatan = list => {
  const f = TS.app.state.filter;
  const extra = f.tahun ? [Number(f.tahun)] : TS.app.hasFilter() ? [] : TS.db.settings.years;
  const rows = TS.stats.byYear(list, extra);
  const now = new Date().getFullYear(), have = new Set(TS.db.settings.years);
  const quick = [now + 1, now, now - 1, now - 2, now - 3].filter(y => !have.has(y));
  const html = `
  <div class="toolbar year-add"><form id="yearForm" class="inline-form" data-enter="year-add"><label for="newYear">Tambah tahun lulusan</label>
    <input id="newYear" type="number" inputmode="numeric" min="1990" max="2100" step="1" placeholder="ketik tahun, mis. ${new Date().getFullYear() + 1}" autocomplete="off">
    <button class="btn btn-primary" type="button" data-action="year-add">${I('plus')} Tambah Tahun</button></form>
    ${quick.length ? `<div class="quick-years"><span>Tambah cepat:</span>${quick.map(y => `<button class="chip-btn" type="button" data-action="year-quick" data-year="${y}">+ ${y}</button>`).join('')}</div>` : ''}</div>
  ${rows.length ? `<div class="cohorts">${[...rows].reverse().map(r => `<article class="card cohort" data-year="${r.year}">
    <header><div><span>Lulusan</span><h3>${r.year}</h3></div><div class="cohort-pct"><strong>${p(r.pKerja)}</strong><span>keterserapan kerja</span></div></header>
    <div class="stack" aria-hidden="true">${r.total ? TS.STATUS.filter(s => r[s.key]).map(s => `<i style="flex:${r[s.key]};background:${s.color}" title="${s.label}: ${r[s.key]}"></i>`).join('') : ''}</div>
    <dl><div><dt>Total lulusan</dt><dd>${n(r.total)}</dd></div>${TS.STATUS.map(s => `<div><dt><i style="background:${s.color}"></i>${s.label}</dt><dd>${n(r[s.key])}</dd></div>`).join('')}
    <div><dt>Bekerja + Wirausaha</dt><dd>${p(r.pProduktif)}</dd></div></dl>
    <footer>${r.total ? `<button class="btn btn-sm" data-action="year-view" data-year="${r.year}">Lihat data</button><button class="btn btn-sm" data-action="year-pdf" data-year="${r.year}">${I('download')} Laporan PDF</button><button class="btn btn-sm" data-action="year-xlsx" data-year="${r.year}">${I('download')} Excel</button>`
      : `<span class="muted">Belum ada data.</span>${!TS.db.alumni.some(a => a.tahun === r.year) ? `<button class="btn btn-sm btn-danger-ghost" data-action="year-remove" data-year="${r.year}">Hapus tahun</button>` : ''}`}</footer>
  </article>`).join('')}</div>
  ${card('Perbandingan Antar Angkatan', '', canvas('chCohort', 'Grafik perbandingan angkatan', 320) + yearTable(rows))}` : empty(TS.app.hasFilter() ? 'Tidak ada angkatan yang cocok dengan filter.' : 'Belum ada tahun lulusan. Ketik tahun pada kolom di atas lalu klik Tambah Tahun, atau pilih Tambah cepat.')}`;
  return { html, after() { if (rows.length) TS.charts.years(document.getElementById('chCohort'), rows); } };
};

/* ---------- Perusahaan ---------- */
V.perusahaan = list => {
  const comp = TS.stats.companies(list), working = list.filter(a => a.status === 'bekerja');
  const noName = working.filter(a => !a.perusahaan).length;
  const tally = key => [...TS.stats.group(working.filter(a => a[key]), a => a[key]).entries()].map(([name, l]) => ({ name, value: l.length })).sort((a, b) => b.value - a.value).slice(0, 8);
  const ind = tally('industri'), city = tally('kotaKerja');
  const html = comp.length ? `
  <div class="mini-kpis"><div class="card"><strong>${n(comp.length)}</strong><span>Perusahaan / tempat kerja</span></div><div class="card"><strong>${n(working.length - noName)}</strong><span>Alumni dengan nama perusahaan</span></div><div class="card"><strong>${n(noName)}</strong><span>Bekerja, nama perusahaan kosong</span></div></div>
  <div class="grid g-12">
    ${card('Grafik Perusahaan Penyerap Lulusan', '10 teratas', canvas('chCompany', 'Grafik perusahaan', Math.max(220, Math.min(comp.length, 10) * 36 + 30)), 'span-12')}
    ${card('Bidang Industri', '', ind.length ? canvas('chInd', 'Grafik bidang industri', 250) : empty('Belum diisi.'), 'span-6')}
    ${card('Kota Tempat Bekerja', '', city.length ? canvas('chCity', 'Grafik kota kerja', 250) : empty('Belum diisi.'), 'span-6')}
    ${card('Ranking Perusahaan', 'Peringkat sama untuk jumlah yang sama', `<div class="table-wrap"><table class="tbl"><thead><tr><th>Peringkat</th><th>Perusahaan</th><th>Bidang Industri</th><th>Kota</th><th class="num">Alumni</th><th class="num">% dari yang bekerja</th><th class="act">Aksi</th></tr></thead><tbody>
      ${comp.map(x => `<tr><td><span class="rank-n">${comp.findIndex(y => y.count === x.count) + 1}</span></td><td><b>${e(x.name)}</b></td><td>${e(x.industri || '—')}</td><td>${e(x.kota || '—')}</td><td class="num"><b>${n(x.count)}</b></td><td class="num">${p(U.pct(x.count, working.length))}</td>
      <td class="act"><button class="btn btn-sm" data-action="company-view" data-key="${e(x.key)}">Lihat alumni</button></td></tr>`).join('')}</tbody></table></div>`, 'span-12')}
  </div>` : empty('Belum ada alumni berstatus Bekerja dengan nama perusahaan pada cakupan ini.');
  return { html, after() {
    TS.charts.ranking(document.getElementById('chCompany'), companyRows(list, 10));
    TS.charts.ranking(document.getElementById('chInd'), ind);
    TS.charts.ranking(document.getElementById('chCity'), city);
  } };
};

/* ---------- Analisis & Laporan ---------- */
V.laporan = list => {
  const story = TS.stats.narrative(list), miss = TS.stats.incomplete(list), hist = TS.db.history;
  const years = TS.stats.byYear(list), c = TS.stats.count(list);
  const html = `<div class="grid g-12">
    ${card('Laporan Resmi Sekolah', 'Mengikuti filter aktif, atau pilih satu angkatan', `
      <div class="report-actions"><label>Cakupan laporan<select id="reportYear"><option value="">Sesuai filter aktif</option>${TS.db.settings.years.filter(y => TS.db.alumni.some(a => a.tahun === y)).map(y => `<option value="${y}">Angkatan ${y} saja</option>`).join('')}</select></label>
      <button class="btn btn-primary" data-action="report-pdf">${I('download')} Download Laporan PDF</button>
      <button class="btn" data-action="report-print">${I('printer')} Cetak Laporan Resmi</button>
      <button class="btn" data-action="report-preview">${I('eye')} Pratinjau</button>
      <button class="btn" data-action="report-xlsx">${I('file-spreadsheet')} Rekap Excel</button></div>`, 'span-12')}
    ${card('Ringkasan Otomatis', '', `<ul class="story">${story.points.map(t => `<li>${e(t)}</li>`).join('')}</ul>`, 'span-6')}
    ${card('Rekomendasi Tindak Lanjut', 'Saran berbasis aturan dari data aktual', `<ul class="story">${story.actions.map(t => `<li>${e(t)}</li>`).join('')}</ul>`, 'span-6')}
    ${card('Catatan Evaluasi Waka Hubin', 'Tampil di laporan dan slide kesimpulan. Satu poin per baris.', `<textarea id="evaluation" rows="5" maxlength="1200" placeholder="Tulis evaluasi program Hubin, kendala, dan rencana tindak lanjut…">${e(TS.db.settings.evaluation)}</textarea><div class="right"><button class="btn btn-primary" data-action="save-eval">Simpan Catatan</button></div>`, 'span-12')}
    ${card('Tren Keterserapan', '', c.total ? canvas('chTrend2', 'Grafik tren', 280) : empty('Belum ada data.'), 'span-6')}
    ${card('Jenis Pekerjaan', '', canvas('chJobs2', 'Grafik jenis pekerjaan', 280), 'span-6')}
    ${card(`Data Perlu Dilengkapi (${n(miss.length)})`, 'Kolom penting yang masih kosong', miss.length ? `<div class="table-wrap scroll"><table class="tbl compact"><thead><tr><th>Nama</th><th>Angkatan</th><th>Belum diisi</th><th class="act">Aksi</th></tr></thead><tbody>${miss.slice(0, 200).map(x => `<tr data-id="${e(x.a.id)}"><td><b>${e(x.a.nama)}</b> ${demoTag(x.a)}</td><td>${x.a.tahun}</td><td>${e(x.miss.join(', '))}</td><td class="act"><button class="icon-btn" data-action="edit" aria-label="Edit ${e(x.a.nama)}">${I('pencil')}</button></td></tr>`).join('')}</tbody></table></div>` : empty('Semua data penting sudah terisi.'), 'span-12')}
    ${card('Riwayat Perubahan Data', `${n(hist.length)} catatan tersimpan (maks. 1.000), tidak mengikuti filter`, hist.length ? `<div class="table-wrap scroll tall"><table class="tbl compact" id="historyTable"><thead><tr><th>Waktu</th><th>Aksi</th><th>Objek</th><th>Rincian</th></tr></thead><tbody>${hist.slice(0, 200).map(h => `<tr><td class="nowrap muted">${U.dateTime(h.at)}</td><td><span class="tag">${e(h.action)}</span></td><td>${e(h.subject)}</td><td class="wrap">${e(h.detail)}</td></tr>`).join('')}</tbody></table></div>` : empty('Belum ada riwayat.'), 'span-12')}
  </div>`;
  return { html, after() { if (c.total) TS.charts.trend(document.getElementById('chTrend2'), years); TS.charts.ranking(document.getElementById('chJobs2'), jobRows(list)); } };
};

/* ---------- Pengaturan & Backup ---------- */
V.pengaturan = () => {
  const s = TS.db.settings, demo = TS.db.alumni.filter(a => a.isDemo).length;
  const field = (k, label, ph) => `<label>${label}<input name="${k}" value="${e(s[k])}" placeholder="${ph || ''}" maxlength="160"></label>`;
  const html = `<div class="grid g-12">
    ${card('Identitas Sekolah & Penandatangan', 'Dipakai pada kop laporan, dashboard, dan presentasi', `<form id="settingsForm" class="form-grid" data-enter="settings-save">
      ${field('schoolName', 'Nama sekolah')}${field('location', 'Kota/Kecamatan')}${field('address', 'Alamat lengkap', 'Isi alamat resmi sekolah')}${field('contact', 'Telepon / email')}
      ${field('headmaster', 'Nama Kepala Sekolah')}${field('headmasterId', 'NIP/NUPTK Kepala Sekolah')}${field('wakaHubin', 'Nama Waka Hubin')}${field('wakaHubinId', 'NIP/NUPTK Waka Hubin')}
      <label class="full">Logo sekolah (PNG/JPG)<input type="file" id="logoInput" accept="image/png,image/jpeg"></label>
      ${s.logo ? `<div class="full logo-prev"><img src="${e(s.logo)}" alt="Logo sekolah"><button type="button" class="btn btn-sm" data-action="logo-remove">Hapus logo</button></div>` : ''}
      <div class="full right"><button class="btn btn-primary" type="button" data-action="settings-save">Simpan Pengaturan</button></div></form>`, 'span-7')}
    <div class="span-5 stack-col">
    ${card('Backup & Restore', `Penyimpanan: ${TS.db.adapter.name} di browser ini`, `
      <p class="help">Data hanya tersimpan pada browser dan komputer ini. Unduh backup secara rutin; menghapus data browser akan menghapus database.</p>
      <p class="help">Backup terakhir: <b>${TS.db.meta.lastBackup ? U.dateTime(TS.db.meta.lastBackup) : 'belum pernah'}</b></p>
      <div class="btn-row"><button class="btn btn-primary" data-action="backup">${I('download')} Backup Data</button><button class="btn" data-action="restore">${I('upload')} Restore dari Backup</button></div>`)}
    ${card('Data Demo', `${n(demo)} data berlabel DEMO di database`, `<div class="btn-row"><button class="btn btn-danger" data-action="demo-remove" ${demo ? '' : 'disabled'}>${I('trash-2')} Hapus Seluruh Data Demo</button><button class="btn" data-action="demo-load">Muat Data Demo</button></div>`)}
    ${card('Daftar Jurusan', '', `<ul class="tag-list">${s.jurusan.map(j => { const used = TS.db.alumni.filter(a => a.jurusan === j).length; return `<li>${e(j)} <small>${used} data</small>${used ? '' : `<button data-action="jurusan-remove" data-name="${e(j)}" aria-label="Hapus jurusan ${e(j)}">×</button>`}</li>`; }).join('')}</ul>
      <form id="jurusanForm" class="inline-form" data-enter="jurusan-add"><input id="newJurusan" placeholder="Nama jurusan baru" maxlength="50"><button class="btn" type="button" data-action="jurusan-add">Tambah</button></form>`)}
    ${card('Zona Berbahaya', 'Menghapus semua data alumni dan riwayat', `<button class="btn btn-danger-ghost" data-action="wipe">Kosongkan Database</button>`)}
    </div></div>`;
  return { html };
};
})();
