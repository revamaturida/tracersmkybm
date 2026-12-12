/* Laporan resmi: PDF (jsPDF) dan cetak (HTML) dari sumber isi yang sama */
(() => {
const U = TS.u;
const R = TS.reports = {};
const NAVY = [11, 31, 77];

const model = (list, scope) => {
  const c = TS.stats.count(list), n = U.num, p = U.fpct;
  const statusRows = TS.STATUS.map(s => [s.label, n(c[s.key]), p(c['p_' + s.key])]);
  statusRows.push(['Total Alumni', n(c.total), p(c.total ? 100 : 0)]);
  const sections = [
    { title: 'Ringkasan Status Alumni', head: ['Status', 'Jumlah', 'Persentase'], body: statusRows },
    { title: 'Indikator Keterserapan', head: ['Indikator', 'Jumlah', 'Persentase'], body: [
      ['Keterserapan kerja (bekerja saja)', n(c.bekerja), p(c.pKerja)],
      ['Keterserapan kerja + wirausaha', n(c.bekerja + c.wirausaha), p(c.pProduktif)],
      ['Cakupan pelacakan', n(c.total - c.terlacak), p(c.pTracked)] ] },
    { title: 'Rekapitulasi per Tahun Lulusan', head: ['Tahun', 'Total', 'Kerja', 'Belum', 'Usaha', 'Kuliah', 'Tak Terlacak', '% Kerja', '% Kerja+Usaha'],
      body: TS.stats.byYear(list).map(y => [String(y.year), n(y.total), n(y.bekerja), n(y.belum), n(y.wirausaha), n(y.kuliah), n(y.terlacak), p(y.pKerja), p(y.pProduktif)]) },
    { title: 'Rekapitulasi per Jurusan', head: ['Jurusan', 'Total', 'Kerja', 'Belum', 'Usaha', 'Kuliah', 'Tak Terlacak', '% Kerja'],
      body: TS.stats.byJurusan(list).map(j => [j.name, n(j.total), n(j.bekerja), n(j.belum), n(j.wirausaha), n(j.kuliah), n(j.terlacak), p(j.pKerja)]) },
    { title: 'Perusahaan Penyerap Alumni (maks. 15)', head: ['No', 'Perusahaan', 'Bidang Industri', 'Kota', 'Alumni'],
      body: TS.stats.companies(list).slice(0, 15).map((x, i) => [String(i + 1), x.name, x.industri || '-', x.kota || '-', n(x.count)]) }
  ];
  return { c, scope, sections, narrative: TS.stats.narrative(list), demo: list.filter(a => a.isDemo).length, settings: TS.db.settings };
};

const newDoc = () => new jspdf.jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

const letterhead = (doc, title, scope, demo) => {
  const s = TS.db.settings, w = doc.internal.pageSize.getWidth();
  if (s.logo) { try { doc.addImage(s.logo, s.logo.includes('image/png') ? 'PNG' : 'JPEG', 14, 10, 20, 20, undefined, 'FAST'); } catch (e) { console.warn('Logo tidak dapat dipakai', e); } }
  doc.setTextColor(...NAVY).setFont('helvetica', 'bold').setFontSize(16).text(s.schoolName.toUpperCase(), w / 2, 16, { align: 'center' });
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(60);
  doc.text([s.address, s.location].filter(Boolean).join(', '), w / 2, 22, { align: 'center' });
  doc.text(['Wakil Kepala Sekolah Bidang Hubungan Industri', s.contact].filter(Boolean).join('  |  '), w / 2, 27, { align: 'center' });
  doc.setDrawColor(...NAVY).setLineWidth(.9).line(14, 32, w - 14, 32); doc.setLineWidth(.25).line(14, 33.3, w - 14, 33.3);
  doc.setTextColor(...NAVY).setFont('helvetica', 'bold').setFontSize(12.5).text(title, w / 2, 41, { align: 'center' });
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(70).text(doc.splitTextToSize(`Cakupan: ${scope}`, w - 28), w / 2, 46.5, { align: 'center' });
  let y = 46.5 + doc.splitTextToSize(`Cakupan: ${scope}`, w - 28).length * 4.2;
  doc.text(`Data per ${U.date(TS.db.meta.lastModified || new Date().toISOString())}`, w / 2, y, { align: 'center' });
  if (demo) {
    y += 6;
    doc.setTextColor(180, 60, 20).setFont('helvetica', 'bold').text(`CONTOH - memuat ${demo} data DEMO (fiktif). Bukan laporan resmi.`, w / 2, y, { align: 'center' });
  }
  return y + 8;
};

const footer = doc => {
  const total = doc.getNumberOfPages(), w = doc.internal.pageSize.getWidth(), h = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i).setFont('helvetica', 'normal').setFontSize(8).setTextColor(120);
    doc.text(`Dicetak ${U.date(new Date().toISOString())}`, 14, h - 8);
    doc.text(`Halaman ${i} dari ${total}`, w - 14, h - 8, { align: 'right' });
  }
};

const table = (doc, y, head, body, extra) => {
  doc.autoTable(Object.assign({ startY: y, head: [head], body: body.length ? body : [[{ content: 'Belum ada data', colSpan: head.length, styles: { halign: 'center' } }]],
    margin: { left: 14, right: 14, bottom: 14 }, theme: 'grid', styles: { fontSize: 8.5, cellPadding: 1.8, lineColor: [210, 216, 228] },
    headStyles: { fillColor: NAVY, textColor: 255 }, alternateRowStyles: { fillColor: [245, 247, 251] } }, extra));
  return doc.lastAutoTable.finalY;
};

const ensure = (doc, y, need) => { if (y + need > doc.internal.pageSize.getHeight() - 14) { doc.addPage(); return 18; } return y; };

R.fileName = (kind, scopeName) => `${kind}-${U.slug(scopeName || 'Semua')}-${U.today()}.pdf`;

R.pdf = (list, scope, scopeName) => {
  const m = model(list, scope), doc = newDoc(), s = m.settings;
  const w = doc.internal.pageSize.getWidth();
  let y = letterhead(doc, 'LAPORAN TRACER STUDY ALUMNI', scope, m.demo);
  const heading = (t, need) => { y = ensure(doc, y, need || 30); doc.setFont('helvetica', 'bold').setFontSize(10.5).setTextColor(...NAVY).text(t, 14, y); y += 3; };
  m.sections.forEach((sec, i) => { heading(`${String.fromCharCode(65 + i)}. ${sec.title}`); y = table(doc, y, sec.head, sec.body) + 9; });
  const bullets = (items) => items.forEach(t => {
    const lines = doc.splitTextToSize(t, w - 36);
    y = ensure(doc, y, lines.length * 4.6 + 2);
    doc.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(30).text('•', 16, y + 2).text(lines, 20, y + 2); y += lines.length * 4.6 + 1;
  });
  heading('F. Ringkasan Berdasarkan Data'); y += 1; bullets(m.narrative.points); y += 6;
  heading('G. Rekomendasi Tindak Lanjut'); y += 1; bullets(m.narrative.actions); y += 6;
  if (s.evaluation.trim()) { heading('H. Catatan Evaluasi Waka Hubin'); y += 1; bullets(s.evaluation.split('\n').filter(x => x.trim())); y += 6; }
  y = ensure(doc, y, 22);
  doc.setFontSize(8).setTextColor(100).setFont('helvetica', 'italic');
  doc.text(doc.splitTextToSize('Definisi: persentase memakai Total Alumni sebagai penyebut. Belum Terlacak tidak dihitung sebagai Belum Bekerja.', w - 28), 14, y);
  y = ensure(doc, y + 10, 42);
  doc.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(20);
  const city = s.location.split(',')[0];
  doc.text(`${city}, ${U.date(new Date().toISOString())}`, w - 70, y);
  doc.text('Mengetahui,', 20, y + 5).text('Kepala Sekolah', 20, y + 10);
  doc.text('Wakil Kepala Sekolah', w - 70, y + 5).text('Bidang Hubungan Industri', w - 70, y + 10);
  doc.text(s.headmaster || '(..........................................)', 20, y + 32);
  doc.text(s.wakaHubin || '(..........................................)', w - 70, y + 32);
  if (s.headmasterId) doc.text(s.headmasterId, 20, y + 36.5);
  if (s.wakaHubinId) doc.text(s.wakaHubinId, w - 70, y + 36.5);
  footer(doc);
  doc.save(R.fileName('Laporan-Tracer-Study', scopeName));
};

R.listPdf = (list, scope) => {
  const doc = new jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const y = letterhead(doc, 'DAFTAR ALUMNI', scope, list.filter(a => a.isDemo).length);
  table(doc, y, ['No', 'NIS/NISN', 'Nama', 'L/P', 'Lulus', 'Jurusan', 'WhatsApp', 'Status', 'Tempat Bekerja / Kuliah / Usaha', 'Posisi / Prodi'],
    list.map((a, i) => [i + 1, a.nisn, a.nama + (a.isDemo ? ' [DEMO]' : ''), a.gender, a.tahun, a.jurusan, a.wa || '-', TS.statusOf(a.status).label,
      a.perusahaan || a.kampus || a.bidangUsaha || '-', a.jabatan || a.prodi || '-']), { styles: { fontSize: 7.5, cellPadding: 1.4 } });
  footer(doc);
  doc.save(R.fileName('Daftar-Alumni'));
};

R.html = (list, scope) => {
  const m = model(list, scope), s = m.settings, e = U.esc;
  const tbl = sec => `<table><thead><tr>${sec.head.map(h => `<th>${e(h)}</th>`).join('')}</tr></thead><tbody>${
    sec.body.length ? sec.body.map(r => `<tr>${r.map(v => `<td>${e(v)}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${sec.head.length}">Belum ada data</td></tr>`}</tbody></table>`;
  const ul = items => `<ul>${items.map(t => `<li>${e(t)}</li>`).join('')}</ul>`;
  return `<div class="paper">
    <header class="kop">${s.logo ? `<img src="${e(s.logo)}" alt="Logo sekolah">` : ''}<div><h1>${e(s.schoolName.toUpperCase())}</h1><p>${e([s.address, s.location].filter(Boolean).join(', '))}</p><p>${e(['Wakil Kepala Sekolah Bidang Hubungan Industri', s.contact].filter(Boolean).join(' | '))}</p></div></header>
    <h2>LAPORAN TRACER STUDY ALUMNI</h2>
    <p class="center">Cakupan: ${e(scope)}<br>Data per ${U.date(TS.db.meta.lastModified || new Date().toISOString())}</p>
    ${m.demo ? `<p class="demo-warn">CONTOH — memuat ${m.demo} data DEMO (fiktif). Bukan laporan resmi.</p>` : ''}
    ${m.sections.map((sec, i) => `<h3>${String.fromCharCode(65 + i)}. ${e(sec.title)}</h3>${tbl(sec)}`).join('')}
    <h3>F. Ringkasan Berdasarkan Data</h3>${ul(m.narrative.points)}
    <h3>G. Rekomendasi Tindak Lanjut</h3>${ul(m.narrative.actions)}
    ${s.evaluation.trim() ? `<h3>H. Catatan Evaluasi Waka Hubin</h3>${ul(s.evaluation.split('\n').filter(x => x.trim()))}` : ''}
    <p class="note">Definisi: persentase memakai Total Alumni sebagai penyebut. Belum Terlacak tidak dihitung sebagai Belum Bekerja.</p>
    <div class="sign"><div><p>Mengetahui,<br>Kepala Sekolah</p><p class="name">${e(s.headmaster || '(..........................................)')}<br>${e(s.headmasterId)}</p></div>
    <div><p>${e(s.location.split(',')[0])}, ${U.date(new Date().toISOString())}<br>Waka Bidang Hubungan Industri</p><p class="name">${e(s.wakaHubin || '(..........................................)')}<br>${e(s.wakaHubinId)}</p></div></div>
  </div>`;
};

R.print = (list, scope) => {
  document.getElementById('print-root').innerHTML = R.html(list, scope);
  window.print();
  let framed = false; try { framed = window.self !== window.top; } catch (e) { framed = true; }
  if (framed) TS.ui.toast('Jika dialog cetak tidak muncul, pratinjau memblokirnya. Gunakan Download Laporan PDF atau buka aplikasi langsung di Chrome.', 'err');
};
})();
