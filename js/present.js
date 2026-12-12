/* Presentation Mode: panggung 1600x900 yang diskalakan agar pas di layar/proyektor apa pun */
(() => {
const U = TS.u, I = (n, c) => TS.icon(n, c), e = U.esc, n = U.num, p = U.fpct;
const P = TS.present = { open: false, index: 0 };
let root, data, idleTimer;

const stat = (label, value, sub, color) => `<div class="p-stat" style="--c:${color || '#4f8bff'}"><span>${label}</span><strong>${value}</strong>${sub ? `<em>${sub}</em>` : ''}</div>`;
const chartBox = (id, title, cls) => `<div class="p-panel ${cls || ''}"><h4>${title}</h4><div class="p-chart"><canvas id="${id}"></canvas></div></div>`;
const legendBig = c => `<ul class="p-legend">${TS.STATUS.map(s => `<li><i style="background:${s.dark}"></i><span>${s.label}</span><b>${n(c[s.key])}</b><em>${p(c['p_' + s.key])}</em></li>`).join('')}</ul>`;
const opt = { scope: 'present', dark: true, big: true };
const none = '<div class="p-empty">Belum ada data pada cakupan ini.</div>';

const SLIDES = [
  { title: 'Profil dan Ringkasan Alumni', render: d => ({ html: `
    <div class="p-cover"><div class="p-cover-id">${d.s.logo ? `<img src="${e(d.s.logo)}" alt="">` : '<div class="p-mono">BM</div>'}<div><h1>${e(d.s.schoolName.toUpperCase())}</h1><p>${e(d.s.location)}</p></div></div>
      <h2>ALUMNI &amp; TRACER STUDY</h2><p class="p-lead">Monitoring Keterserapan Lulusan dan Pemetaan Karier Alumni.</p>
      <div class="p-row">${stat('Total Alumni', n(d.c.total), d.range)}${stat('Bekerja', p(d.c.pKerja), n(d.c.bekerja) + ' alumni', TS.STATUS[0].dark)}${stat('Bekerja + Wirausaha', p(d.c.pProduktif), n(d.c.bekerja + d.c.wirausaha) + ' alumni', TS.STATUS[2].dark)}${stat('Cakupan Pelacakan', p(d.c.pTracked), n(d.c.total - d.c.terlacak) + ' terlacak', '#d5def2')}</div></div>` }) },
  { title: 'Total Alumni dan Status Keterserapan', render: d => ({ html: `
    <div class="p-row six">${stat('Total Alumni', n(d.c.total), '100% data terdaftar')}${TS.STATUS.map(s => stat(s.label, n(d.c[s.key]), p(d.c['p_' + s.key]), s.dark)).join('')}</div>
    ${d.c.total ? `<div class="p-panel grow p-split"><div class="p-donut"><canvas id="p2"></canvas><div class="donut-center"><strong>${n(d.c.total)}</strong><span>alumni</span></div></div>${legendBig(d.c)}</div>` : none}`,
    after: () => d.c.total && TS.charts.status(document.getElementById('p2'), d.c, opt) }) },
  { title: 'Perbandingan Bekerja dan Belum Bekerja', render: d => ({ html: `
    <div class="p-cols narrow-left"><div class="p-col">${stat('Sudah Bekerja', n(d.c.bekerja), p(d.c.pKerja) + ' dari total alumni', TS.STATUS[0].dark)}${stat('Belum Bekerja', n(d.c.belum), p(d.c.p_belum) + ' dari total alumni', TS.STATUS[1].dark)}
      <p class="p-note">Belum Terlacak (${n(d.c.terlacak)} alumni) tidak dihitung sebagai Belum Bekerja. Wirausaha dan Kuliah ditampilkan terpisah.</p></div>
      ${d.years.length ? chartBox('p3', 'Per tahun lulusan', 'grow') : none}</div>`,
    after: () => d.years.length && TS.charts.compare(document.getElementById('p3'), d.years, opt) }) },
  { title: 'Statistik Keterserapan per Tahun Lulusan', render: d => {
    const rows = d.years.slice(-6);
    return { html: d.years.length ? `<div class="p-cols"><div class="p-col grow">${chartBox('p4a', 'Jumlah alumni per status', 'grow')}</div><div class="p-col side">${chartBox('p4b', 'Tren persentase keterserapan', 'grow')}</div></div>
      <table class="p-table"><thead><tr><th>Lulusan</th><th>Total</th>${TS.STATUS.map(s => `<th>${s.short}</th>`).join('')}<th>% Bekerja</th><th>% Kerja+Usaha</th></tr></thead><tbody>${rows.map(r => `<tr><td>${r.year}</td><td>${n(r.total)}</td>${TS.STATUS.map(s => `<td>${n(r[s.key])}</td>`).join('')}<td><b>${p(r.pKerja)}</b></td><td><b>${p(r.pProduktif)}</b></td></tr>`).join('')}</tbody></table>${d.years.length > 6 ? '<p class="p-note">Tabel menampilkan 6 angkatan terbaru; grafik memuat semua.</p>' : ''}` : none,
      after: () => { if (!d.years.length) return; TS.charts.years(document.getElementById('p4a'), d.years, { ...opt, big: d.years.length <= 4 }); TS.charts.trend(document.getElementById('p4b'), d.years, opt); } };
  } },
  { title: 'Sebaran Alumni Berdasarkan Jurusan', render: d => ({ html: d.jur.length ? `
    <div class="p-row">${d.jur.slice(0, 4).map(j => stat(e(j.name), n(j.total), p(j.pKerja) + ' bekerja · ' + p(U.pct(j.total, d.c.total)) + ' dari alumni')).join('')}</div>
    ${chartBox('p5', 'Status alumni per jurusan', 'grow')}` : none,
    after: () => d.jur.length && TS.charts.jurusan(document.getElementById('p5'), d.jur, opt) }) },
  { title: 'Perusahaan Tempat Alumni Bekerja', render: d => ({ html: d.comp.length ? `
    <div class="p-cols"><div class="p-col grow">${chartBox('p6', `${Math.min(8, d.comp.length)} penyerap terbanyak`, 'grow')}</div>
    <div class="p-col side">${stat('Perusahaan / tempat kerja', n(d.comp.length), 'menyerap alumni')}${chartBox('p6b', 'Jenis pekerjaan', 'grow')}</div></div>` : none,
    after: () => { if (!d.comp.length) return; TS.charts.ranking(document.getElementById('p6'), d.comp.slice(0, 8).map(x => ({ name: x.name, value: x.count })), opt); TS.charts.ranking(document.getElementById('p6b'), TS.stats.jobs(d.list).filter(x => x.value), { ...opt, big: false }); } }) },
  { title: 'Kesimpulan dan Evaluasi Tracer Study', render: d => {
    const ev = d.s.evaluation.split('\n').map(x => x.trim()).filter(Boolean);
    return { html: `<div class="p-cols"><div class="p-panel grow"><h4>Temuan dari data</h4><ul class="p-list">${d.story.points.slice(0, 6).map(t => `<li>${e(t)}</li>`).join('')}</ul></div>
      <div class="p-col grow"><div class="p-panel grow"><h4>Rekomendasi tindak lanjut</h4><ul class="p-list">${d.story.actions.slice(0, 4).map(t => `<li>${e(t)}</li>`).join('')}</ul></div>
      ${ev.length ? `<div class="p-panel"><h4>Catatan evaluasi Waka Hubin</h4><ul class="p-list">${ev.slice(0, 5).map(t => `<li>${e(t)}</li>`).join('')}</ul></div>` : ''}</div></div>` };
  } }
];
P.count = SLIDES.length;

const build = () => {
  const list = TS.app.filtered(), years = TS.stats.byYear(list).filter(y => y.total);
  data = { list, s: TS.db.settings, c: TS.stats.count(list), years, jur: TS.stats.byJurusan(list), comp: TS.stats.companies(list), story: TS.stats.narrative(list),
    range: years.length ? (years.length === 1 ? 'Lulusan ' + years[0].year : `Lulusan ${years[0].year}–${years[years.length - 1].year}`) : 'Belum ada data' };
};

const scale = () => {
  if (!root) return;
  const stage = root.querySelector('.p-stage');
  const k = Math.min(window.innerWidth / 1600, window.innerHeight / 900);
  stage.style.transform = `translate(-50%,-50%) scale(${k})`;
};

const show = i => {
  P.index = Math.max(0, Math.min(SLIDES.length - 1, i));
  TS.charts.destroy('present');
  const sl = SLIDES[P.index], out = sl.render(data), demo = data.list.some(a => a.isDemo);
  root.querySelector('.p-stage').innerHTML = `<div class="p-slide s${P.index + 1}">
    <header><div><span>${e(data.s.schoolName.toUpperCase())} · TRACER STUDY</span><h3>${sl.title}</h3></div>
      <div class="p-meta">${demo ? '<b class="p-demo">MEMUAT DATA DEMO</b>' : ''}<span>Data diperbarui ${U.date(TS.db.meta.lastModified)}</span>${TS.app.hasFilter() ? `<span class="p-filter">Filter: ${e(TS.app.scopeText())}</span>` : ''}</div></header>
    <main>${out.html}</main>
    <footer><span>Persentase dihitung terhadap total alumni</span><span>${P.index + 1} / ${SLIDES.length}</span></footer></div>`;
  if (out.after) out.after();
  root.querySelectorAll('.p-dots button').forEach((b, j) => b.classList.toggle('on', j === P.index));
  root.querySelector('[data-p="prev"]').disabled = P.index === 0;
  root.querySelector('[data-p="next"]').disabled = P.index === SLIDES.length - 1;
};

const wake = () => { root.classList.remove('idle'); clearTimeout(idleTimer); idleTimer = setTimeout(() => root && root.classList.add('idle'), 3500); };
const fullscreen = () => {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else if (root.requestFullscreen) root.requestFullscreen().catch(() => TS.ui.toast('Layar penuh tidak diizinkan di jendela ini. Tekan F11, atau buka aplikasi langsung di Chrome.', 'err'));
};

const onKey = ev => {
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const k = ev.key;
  /* Spasi/Enter pada tombol navigasi sudah menjadi klik */
  if ((k === ' ' || k === 'Enter') && ev.target.closest && ev.target.closest('.p-nav button')) return;
  if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(k)) show(P.index + 1);
  else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(k)) show(P.index - 1);
  else if (k === 'Home') show(0);
  else if (k === 'End') show(SLIDES.length - 1);
  else if (/^[1-9]$/.test(k) && +k <= SLIDES.length) show(+k - 1);
  else if (k === 'f' || k === 'F') fullscreen();
  else if (k === 'Escape') P.stop();
  else return;
  ev.preventDefault();
};
const onFs = () => { if (P.open) setTimeout(scale, 60); };

P.start = () => {
  if (P.open) return;
  TS.ui.close();
  P.open = true; build();
  root = document.createElement('div'); root.id = 'present';
  root.innerHTML = `<div class="p-stage"></div>
    <nav class="p-nav" aria-label="Navigasi slide"><button data-p="prev" aria-label="Slide sebelumnya">${I('chevron-left')}</button>
    <div class="p-dots">${SLIDES.map((s, i) => `<button data-go="${i}" title="${s.title}" aria-label="Slide ${i + 1}: ${s.title}"></button>`).join('')}</div>
    <button data-p="next" aria-label="Slide berikutnya">${I('chevron-right')}</button><button data-p="fs" aria-label="Layar penuh" title="Layar penuh (F)">${I('maximize')}</button><button data-p="exit" aria-label="Keluar presentasi" title="Keluar (Esc)">${I('x')}</button></nav>`;
  document.body.appendChild(root); document.body.classList.add('presenting');
  root.addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.go) show(+b.dataset.go);
    else if (b.dataset.p === 'prev') show(P.index - 1);
    else if (b.dataset.p === 'next') show(P.index + 1);
    else if (b.dataset.p === 'fs') fullscreen();
    else if (b.dataset.p === 'exit') P.stop();
  });
  root.addEventListener('mousemove', wake);
  window.addEventListener('keydown', onKey); window.addEventListener('resize', scale); document.addEventListener('fullscreenchange', onFs);
  scale(); show(0); wake(); fullscreen();
};
P.refresh = () => { if (P.open) { build(); show(P.index); } };
P.stop = () => {
  if (!P.open) return;
  P.open = false; clearTimeout(idleTimer);
  window.removeEventListener('keydown', onKey); window.removeEventListener('resize', scale); document.removeEventListener('fullscreenchange', onFs);
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  TS.charts.destroy('present'); root.remove(); root = null; document.body.classList.remove('presenting');
};
})();
