(() => {
const U = TS.u, I = (n, c) => TS.icon(n, c), e = U.esc, UI = TS.ui;
const $ = s => document.querySelector(s);

const ROUTES = {
  dashboard: ['Dashboard Overview', 'layout-dashboard'], database: ['Database Alumni', 'database'],
  status: ['Status Keterserapan', 'target'], angkatan: ['Statistik per Angkatan', 'calendar-range'],
  perusahaan: ['Perusahaan Penyerap Alumni', 'building-2'], laporan: ['Analisis dan Laporan', 'chart-column'],
  presentasi: ['Presentation Mode', 'presentation'], pengaturan: ['Pengaturan dan Backup', 'settings']
};
const EMPTY_FILTER = () => ({ tahun: '', jurusan: '', status: '', gender: '', perusahaan: '', q: '' });
const state = { route: 'dashboard', filter: EMPTY_FILTER(), page: 1, sort: ['updatedAt', -1] };

const app = TS.app = {
  state,
  hasFilter: () => Object.values(state.filter).some(Boolean),
  filtered(override) {
    const f = { ...state.filter, ...override }, q = f.q.trim().toLowerCase(), qk = /\d/.test(q) ? U.nisnKey(q) : '';
    return TS.db.alumni.filter(a =>
      (!f.tahun || a.tahun === Number(f.tahun)) && (!f.jurusan || a.jurusan === f.jurusan) &&
      (!f.status || a.status === f.status) && (!f.gender || a.gender === f.gender) &&
      (!f.perusahaan || (a.status === 'bekerja' && U.companyKey(a.perusahaan) === f.perusahaan)) &&
      (!q || a.nama.toLowerCase().includes(q) || a.nisn.toLowerCase().includes(q) || (qk && /^[\d .\/-]+$/.test(q) && a.nisnKey.includes(qk))));
  },
  scopeText(override) {
    const f = { ...state.filter, ...override }, parts = [];
    if (f.tahun) parts.push('Lulusan ' + f.tahun);
    if (f.jurusan) parts.push('Jurusan ' + f.jurusan);
    if (f.status) parts.push('Status ' + TS.statusOf(f.status).label);
    if (f.gender) parts.push(TS.GENDER[f.gender]);
    if (f.perusahaan) parts.push('Perusahaan ' + (TS.stats.companies(TS.db.alumni).find(c => c.key === f.perusahaan)?.name || f.perusahaan));
    if (f.q) parts.push(`Pencarian "${f.q}"`);
    return parts.length ? parts.join(', ') : 'Seluruh alumni';
  }
};

const shell = () => {
  document.getElementById('app').innerHTML = `
  <aside class="sidebar" id="sidebar">
    <div class="brand"><div class="brand-mark" id="brandMark">BM</div><div><strong id="brandName"></strong><span>Alumni &amp; Tracer Study</span></div></div>
    <nav>${Object.entries(ROUTES).map(([k, [label, icon]]) => k === 'presentasi'
      ? `<button class="nav-item nav-present" data-action="present">${I(icon)}<span>${label}</span></button>`
      : `<a class="nav-item" href="#${k}" data-route="${k}">${I(icon)}<span>${label}</span></a>`).join('')}</nav>
    <div class="side-foot"><span>Database terakhir diperbarui</span><strong id="sideUpdated"></strong></div>
  </aside>
  <div class="scrim" data-action="menu"></div>
  <div class="main">
    <header class="topbar">
      <button class="icon-btn menu-btn" data-action="menu" aria-label="Buka menu">${I('menu')}</button>
      <div class="top-title"><h1 id="pageTitle"></h1><span id="topUpdated"></span></div>
      <div class="clock" role="timer" aria-label="Waktu saat ini"><strong id="clockTime">--:--:--</strong><span id="clockDate"></span></div>
      <button class="btn btn-primary" data-action="present">${I('presentation')} <span class="hide-sm">PRESENTATION MODE</span></button>
    </header>
    <div id="notices"></div>
    <div class="filters" id="filters">
      <div class="search">${I('search')}<input id="f-q" type="search" placeholder="Cari nama atau NIS/NISN…" aria-label="Cari nama atau NIS/NISN"></div>
      <select id="f-tahun" aria-label="Filter tahun lulusan"></select><select id="f-jurusan" aria-label="Filter jurusan"></select>
      <select id="f-status" aria-label="Filter status"></select><select id="f-gender" aria-label="Filter jenis kelamin"></select>
      <select id="f-perusahaan" aria-label="Filter perusahaan"></select>
      <button class="btn" data-action="reset" id="resetBtn">${I('rotate-ccw')} RESET FILTER</button>
      <p id="filterInfo" aria-live="polite"></p>
    </div>
    <main id="view"></main>
    <footer class="credit">Waka Hubin - Reva Maturida Sihabuddin, S.Kom.</footer>
  </div>`;
  const apply = () => { state.page = 1; render(); };
  const q = $('#f-q');
  q.addEventListener('input', U.debounce(() => { if (state.filter.q !== q.value) { state.filter.q = q.value; apply(); } }, 120));
  ['tahun', 'jurusan', 'status', 'gender', 'perusahaan'].forEach(k => $('#f-' + k).addEventListener('change', ev => { state.filter[k] = ev.target.value; apply(); }));
};

/* Jam realtime mengikuti waktu perangkat; diperbarui tiap detik, sehingga menit berganti tepat waktu */
const tick = () => {
  const t = $('#clockTime'), d = $('#clockDate');
  if (!t) return;
  const now = new Date();
  const time = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).replace(/\./g, ':');
  const zone = (new Intl.DateTimeFormat('id-ID', { timeZoneName: 'short' }).formatToParts(now).find(x => x.type === 'timeZoneName') || {}).value || '';
  const date = now.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  if (t.textContent !== time) t.textContent = time;
  const label = date + (zone ? ' · ' + zone.replace('GMT+7', 'WIB').replace('GMT+8', 'WITA').replace('GMT+9', 'WIT') : '');
  if (d.textContent !== label) d.textContent = label;
};

const fillFilters = () => {
  const s = TS.db.settings;
  const opts = {
    tahun: ['Semua tahun', [...s.years].sort((a, b) => b - a).map(y => [y, 'Lulusan ' + y])],
    jurusan: ['Semua jurusan', s.jurusan.map(j => [j, j])],
    status: ['Semua status', TS.STATUS.map(x => [x.key, x.label])],
    gender: ['Semua L/P', Object.entries(TS.GENDER)],
    perusahaan: ['Semua perusahaan', TS.stats.companies(TS.db.alumni).sort((a, b) => a.name.localeCompare(b.name)).map(c => [c.key, c.name])]
  };
  Object.entries(opts).forEach(([k, [all, list]]) => {
    if (state.filter[k] && !list.some(([v]) => String(v) === String(state.filter[k]))) state.filter[k] = '';
    const sel = $('#f-' + k);
    sel.innerHTML = `<option value="">${all}</option>` + list.map(([v, t]) => `<option value="${e(v)}">${e(t)}</option>`).join('');
    sel.value = state.filter[k]; sel.classList.toggle('on', !!state.filter[k]);
  });
  const q = $('#f-q'); if (q.value !== state.filter.q) q.value = state.filter.q;
};

const notices = () => {
  const demo = TS.db.alumni.filter(a => a.isDemo).length, out = [];
  let framed = false; try { framed = window.self !== window.top; } catch (e) { framed = true; }
  if (!TS.db.adapter.persistent) out.push(`<div class="notice err">${I('triangle-alert')}<span><b>Data belum tersimpan permanen.</b> ${framed ? 'Anda membuka aplikasi di dalam pratinjau (jendela terbatas) yang memblokir penyimpanan browser, sehingga data hilang saat pratinjau ditutup. Unduh berkas HTML, lalu buka langsung dengan klik dua kali di Chrome/Edge agar data tersimpan permanen.' : 'Penyimpanan browser diblokir (mode privat atau pengaturan browser). Data akan hilang saat halaman ditutup. Buka dengan Chrome/Edge biasa, atau unduh Backup sebelum menutup.'}</span></div>`);
  else if (framed) out.push(`<div class="notice demo">${I('info')}<span>Anda memakai pratinjau. Fitur cetak dan layar penuh dapat dibatasi di sini; untuk pemakaian penuh buka berkas HTML langsung di Chrome/Edge.</span></div>`);
  if (demo) out.push(`<div class="notice demo">${I('flask-conical')}<span><b>Mode contoh:</b> ${demo} dari ${TS.db.alumni.length} data berlabel <b>DEMO</b> (fiktif) dan ikut dihitung di statistik.</span><button class="btn btn-sm" data-action="demo-remove">Hapus Seluruh Data Demo</button></div>`);
  $('#notices').innerHTML = out.join('');
};

const render = (keepScroll = true) => {
  const y = window.scrollY, route = state.route;
  fillFilters();
  const list = app.filtered();
  $('#pageTitle').textContent = ROUTES[route][0];
  document.title = `${ROUTES[route][0]} — ${TS.db.settings.schoolName}`;
  document.querySelectorAll('[data-route]').forEach(a => { const on = a.dataset.route === route; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  $('#brandName').textContent = TS.db.settings.schoolName.toUpperCase();
  $('#brandMark').innerHTML = TS.db.settings.logo ? `<img src="${e(TS.db.settings.logo)}" alt="">` : 'BM';
  const upd = U.dateTime(TS.db.meta.lastModified);
  $('#sideUpdated').textContent = upd; $('#topUpdated').textContent = 'Data diperbarui ' + upd;
  $('#filters').hidden = route === 'pengaturan';
  $('#resetBtn').disabled = !app.hasFilter();
  $('#filterInfo').textContent = app.hasFilter() ? `Filter aktif: ${list.length} dari ${TS.db.alumni.length} alumni · ${app.scopeText()}` : '';
  notices();
  TS.charts.destroy('app');
  const view = $('#view');
  const out = TS.views[route](list);
  view.innerHTML = out.html;
  view.classList.toggle('enter', !keepScroll);
  if (out.after) out.after();
  window.scrollTo(0, keepScroll ? y : 0);
};
app.render = render;

const go = () => {
  const r = location.hash.slice(1);
  if (r === 'presentasi') { history.replaceState(null, '', '#' + state.route); TS.present.start(); return; }
  state.route = TS.views[r] ? r : 'dashboard';
  document.body.classList.remove('menu-open');
  UI.close();
  render(false);
};

const reportScope = () => {
  const y = $('#reportYear')?.value;
  if (!y) return { list: app.filtered(), scope: app.scopeText(), name: app.hasFilter() ? 'Terfilter' : 'Semua' };
  return { list: TS.db.alumni.filter(a => a.tahun === Number(y)), scope: 'Lulusan ' + y, name: 'Angkatan-' + y };
};
const yearList = y => TS.db.alumni.filter(a => a.tahun === Number(y));
const need = list => { if (!list.length) throw new Error('Tidak ada data untuk diekspor pada cakupan ini.'); return list; };
const sorted = () => state.route === 'database' && state.sorted ? state.sorted : app.filtered();

const ACTIONS = {
  menu: () => document.body.classList.toggle('menu-open'),
  present: () => { document.body.classList.remove('menu-open'); TS.present.start(); },
  reset: () => { state.filter = EMPTY_FILTER(); state.page = 1; $('#f-q').value = ''; render(); UI.toast('Filter direset.'); },
  kpi: b => { state.filter.status = b.dataset.status === 'total' ? '' : b.dataset.status; state.page = 1; location.hash === '#database' ? render(false) : location.hash = 'database'; },
  add: () => UI.alumniForm(),
  edit: (b, id) => UI.alumniForm(id),
  detail: (b, id) => UI.detail(id),
  delete: async (b, id) => {
    const a = TS.db.alumni.find(x => x.id === id); if (!a) return;
    if (await UI.confirm({ title: 'Hapus Data Alumni', ok: 'Hapus Data', message: `Hapus data ${a.nama} (${a.nisn})? Tindakan ini tidak dapat dibatalkan.` })) {
      await TS.db.remove([id]); UI.toast('Data alumni berhasil dihapus.');
    }
  },
  sort: b => { const k = b.dataset.key; state.sort = [k, state.sort[0] === k ? -state.sort[1] : 1]; state.page = 1; render(); },
  page: b => { state.page += Number(b.dataset.d); render(); },
  import: () => UI.importDialog(),
  'export-xlsx': async () => { await TS.io.exportExcel(need(sorted()), app.scopeText()); UI.toast('File Excel berhasil dibuat.'); },
  'export-pdf': () => { TS.reports.listPdf(need(sorted()), app.scopeText()); UI.toast('File PDF berhasil dibuat.'); },
  'year-view': b => { state.filter = { ...EMPTY_FILTER(), tahun: b.dataset.year }; state.page = 1; location.hash = 'database'; },
  'year-pdf': b => { const y = b.dataset.year; TS.reports.pdf(need(yearList(y)), 'Lulusan ' + y, 'Angkatan-' + y); UI.toast(`Laporan angkatan ${y} berhasil dibuat.`); },
  'year-xlsx': async b => { const y = b.dataset.year; await TS.io.exportExcel(need(yearList(y)), 'Lulusan ' + y, `Tracer-Study-Angkatan-${y}.xlsx`); UI.toast(`Excel angkatan ${y} berhasil dibuat.`); },
  'year-remove': async b => {
    const y = Number(b.dataset.year);
    if (await UI.confirm({ title: 'Hapus Tahun', message: `Hapus tahun lulusan ${y} dari daftar?`, ok: 'Hapus' })) { await TS.db.saveSettings({ years: TS.db.settings.years.filter(x => x !== y) }, `Tahun ${y} dihapus`); UI.toast('Tahun dihapus.'); }
  },
  'company-view': b => { state.filter = { ...state.filter, perusahaan: b.dataset.key }; state.page = 1; location.hash = 'database'; },
  'report-pdf': () => { const r = reportScope(); TS.reports.pdf(need(r.list), r.scope, r.name); UI.toast('Laporan PDF berhasil dibuat.'); },
  'report-print': () => { const r = reportScope(); TS.reports.print(need(r.list), r.scope); },
  'report-preview': () => {
    const r = reportScope(); need(r.list);
    const el = UI.modal({ title: 'Pratinjau Laporan', wide: true, body: TS.reports.html(r.list, r.scope), foot: '<button class="btn" data-close>Tutup</button><button class="btn btn-primary" id="pvPrint">Cetak</button>' });
    el.querySelector('#pvPrint').addEventListener('click', () => TS.reports.print(r.list, r.scope));
  },
  'report-xlsx': async () => { const r = reportScope(); await TS.io.exportExcel(need(r.list), r.scope, `Rekap-Tracer-Study-${U.slug(r.name)}-${U.today()}.xlsx`); UI.toast('Rekap Excel berhasil dibuat.'); },
  'save-eval': async () => { await TS.db.saveSettings({ evaluation: $('#evaluation').value.trim() }, 'Catatan evaluasi diperbarui'); UI.toast('Catatan evaluasi disimpan.'); },
  backup: async () => { await TS.io.backup(); render(); UI.toast('Backup berhasil diunduh. Simpan di tempat aman.'); },
  restore: () => UI.restoreDialog(),
  'demo-remove': async () => {
    const count = TS.db.alumni.filter(a => a.isDemo).length;
    if (await UI.confirm({ title: 'Hapus Seluruh Data Demo', ok: 'Hapus Data Demo', message: `${count} data berlabel DEMO akan dihapus. Data asli tidak terpengaruh.` })) {
      await TS.db.removeDemo(); UI.toast(`${count} data demo dihapus.`);
    }
  },
  'demo-load': async () => { const c = await TS.db.loadDemo(); UI.toast(c ? `${c} data demo dimuat.` : 'Data demo sudah ada.'); },
  'logo-remove': async () => { await TS.db.saveSettings({ logo: '' }, 'Logo dihapus'); UI.toast('Logo dihapus.'); },
  'jurusan-remove': async b => { await TS.db.saveSettings({ jurusan: TS.db.settings.jurusan.filter(j => j !== b.dataset.name) }, 'Jurusan dihapus: ' + b.dataset.name); UI.toast('Jurusan dihapus.'); },
  'year-add': async () => {
    const box = $('#newYear'), raw = box.value.trim();
    if (!raw) { box.focus(); throw new Error('Ketik tahun lulusan terlebih dahulu, misalnya ' + (new Date().getFullYear() + 1) + '.'); }
    const y = Number(raw);
    if (!/^\d{4}$/.test(raw) || y < 1990 || y > 2100) { box.focus(); throw new Error('Tahun tidak valid. Masukkan 4 angka antara 1990 dan 2100.'); }
    if (TS.db.settings.years.includes(y)) { box.focus(); throw new Error(`Tahun ${y} sudah ada di daftar angkatan.`); }
    await TS.db.saveSettings({ years: [...TS.db.settings.years, y].sort((a, b) => a - b) }, `Tahun lulusan ${y} ditambahkan`);
    UI.toast(`Tahun lulusan ${y} berhasil ditambahkan.`);
    const card = document.querySelector(`.cohort[data-year="${y}"]`);
    if (card) { card.scrollIntoView({ block: 'center', behavior: 'smooth' }); card.classList.add('flash'); }
  },
  'year-quick': async b => {
    const y = Number(b.dataset.year);
    await TS.db.saveSettings({ years: [...new Set([...TS.db.settings.years, y])].sort((a, c) => a - c) }, `Tahun lulusan ${y} ditambahkan`);
    UI.toast(`Tahun lulusan ${y} berhasil ditambahkan.`);
  },
  'jurusan-add': async () => {
    const j = U.clean($('#newJurusan').value);
    if (!j) { $('#newJurusan').focus(); throw new Error('Ketik nama jurusan terlebih dahulu.'); }
    if (TS.db.settings.jurusan.some(x => x.toLowerCase() === j.toLowerCase())) throw new Error('Jurusan sudah ada.');
    await TS.db.saveSettings({ jurusan: [...TS.db.settings.jurusan, j] }, 'Jurusan ditambahkan: ' + j);
    UI.toast('Jurusan ditambahkan.');
  },
  'settings-save': async () => {
    const patch = Object.fromEntries([...new FormData($('#settingsForm')).entries()].filter(([, v]) => typeof v === 'string').map(([k, v]) => [k, U.clean(v)]));
    if (!patch.schoolName) throw new Error('Nama sekolah wajib diisi.');
    await TS.db.saveSettings(patch, 'Identitas sekolah diperbarui');
    UI.toast('Pengaturan berhasil disimpan.');
  },
  wipe: async () => {
    if (await UI.confirm({ title: 'Kosongkan Database', ok: 'Kosongkan', requireText: 'HAPUS SEMUA', message: `Seluruh ${TS.db.alumni.length} data alumni dan riwayat akan dihapus permanen. Lakukan Backup terlebih dahulu.` })) {
      await TS.db.wipe(); UI.toast('Database telah dikosongkan.');
    }
  }
};

const readLogo = file => new Promise((res, rej) => {
  if (!/^image\/(png|jpeg)$/.test(file.type)) return rej(new Error('Logo harus berupa PNG atau JPG.'));
  const url = URL.createObjectURL(file), img = new Image();
  img.onload = () => {
    const k = Math.min(1, 320 / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url); res(c.toDataURL('image/png'));
  };
  img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Gambar tidak dapat dibaca.')); };
  img.src = url;
});

const bind = () => {
  document.addEventListener('click', ev => {
    const b = ev.target.closest('[data-action]');
    if (!b || b.disabled) return;
    const id = b.closest('[data-id]')?.dataset.id;
    const fn = ACTIONS[b.dataset.action];
    if (fn) UI.guard(() => fn(b, id));
  });
  /* Pengiriman <form> diblokir di pratinjau ber-sandbox; semua form diproses lewat klik tombol / tombol Enter */
  document.addEventListener('submit', ev => ev.preventDefault());
  document.addEventListener('keydown', ev => {
    if (ev.key !== 'Enter' || ev.isComposing || ev.target.tagName !== 'INPUT') return;
    const f = ev.target.closest('form[data-enter]');
    if (!f) return;
    ev.preventDefault();
    f.querySelector(`[data-action="${f.dataset.enter}"]`)?.click();
  });
  document.addEventListener('change', ev => {
    if (ev.target.id !== 'logoInput' || !ev.target.files[0]) return;
    UI.guard(async () => { await TS.db.saveSettings({ logo: await readLogo(ev.target.files[0]) }, 'Logo diperbarui'); UI.toast('Logo disimpan.'); });
  });
  window.addEventListener('hashchange', go);
  window.addEventListener('unhandledrejection', ev => { console.error(ev.reason); UI.toast('Terjadi kesalahan: ' + (ev.reason?.message || ev.reason), 'err'); });
};

(async () => {
  try {
    await TS.db.init();
    shell(); bind(); tick(); setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    TS.db.onChange(() => { render(); TS.present.refresh(); });
    if (document.fonts) await document.fonts.ready;
    go();
  } catch (err) {
    console.error(err);
    document.getElementById('app').innerHTML = `<div class="fatal"><h1>Aplikasi gagal dimuat</h1><p>${e(err.message)}</p><p>Muat ulang halaman. Jika tetap gagal, buka dengan Chrome atau Edge versi terbaru.</p></div>`;
  }
})();
})();
