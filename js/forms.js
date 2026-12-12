/* Modal, notifikasi, formulir, impor */
(() => {
const U = TS.u, I = (n, c) => TS.icon(n, c), e = U.esc;
const UI = TS.ui = {};
let current = null;

UI.toast = (msg, type = 'ok') => {
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  el.setAttribute('role', type === 'err' ? 'alert' : 'status');
  el.innerHTML = `${I(type === 'err' ? 'triangle-alert' : 'circle-check')}<span>${e(msg)}</span>`;
  document.getElementById('toasts').appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, type === 'err' ? 7000 : 3500);
};
UI.guard = async fn => { try { return await fn(); } catch (err) { console.warn(err); UI.toast(err.message || 'Terjadi kesalahan.', 'err'); } };

UI.close = () => {
  if (!current) return;
  const c = current; current = null;
  c.el.remove(); document.body.classList.remove('modal-open');
  if (c.onClose) c.onClose();
  if (c.opener && document.contains(c.opener)) c.opener.focus();
};
UI.modal = ({ title, body, foot, wide, onClose, beforeClose }) => {
  UI.close();
  const opener = document.activeElement;
  const el = document.createElement('div');
  el.className = 'modal-back';
  el.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${e(title)}">
    <header><h3>${e(title)}</h3><button class="icon-btn" data-close aria-label="Tutup">${I('x')}</button></header>
    <div class="modal-body">${body}</div>${foot ? `<footer>${foot}</footer>` : ''}</div>`;
  document.body.appendChild(el); document.body.classList.add('modal-open');
  current = { el, onClose, opener, beforeClose };
  el.addEventListener('click', ev => { if (ev.target.closest('[data-close]')) UI.tryClose(); });
  const first = el.querySelector('input:not([type=hidden]),select,textarea,button.btn');
  if (first) first.focus();
  return el;
};
UI.tryClose = () => { if (current && current.beforeClose && !current.beforeClose()) return; UI.close(); };
document.addEventListener('keydown', ev => {
  if (!current) return;
  if (ev.key === 'Escape') UI.tryClose();
  if (ev.key === 'Tab') {
    const f = [...current.el.querySelectorAll('button,input,select,textarea,a[href]')].filter(x => !x.disabled && x.offsetParent);
    if (!f.length) return;
    if (ev.shiftKey && document.activeElement === f[0]) { f[f.length - 1].focus(); ev.preventDefault(); }
    else if (!ev.shiftKey && document.activeElement === f[f.length - 1]) { f[0].focus(); ev.preventDefault(); }
  }
});

UI.confirm = ({ title, message, ok = 'Ya, lanjutkan', danger = true, requireText }) => new Promise(resolve => {
  let result = false;
  const el = UI.modal({ title, onClose: () => resolve(result),
    body: `<p>${e(message)}</p>${requireText ? `<label>Ketik <b>${e(requireText)}</b> untuk melanjutkan<input id="confirmText" autocomplete="off"></label>` : ''}`,
    foot: `<button class="btn" data-close>Batal</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="confirmOk" ${requireText ? 'disabled' : ''}>${e(ok)}</button>` });
  const btn = el.querySelector('#confirmOk');
  if (requireText) el.querySelector('#confirmText').addEventListener('input', ev => btn.disabled = ev.target.value.trim() !== requireText);
  btn.addEventListener('click', () => { result = true; UI.close(); });
});

/* ---------- Formulir alumni ---------- */
UI.alumniForm = id => {
  const a = id ? TS.db.alumni.find(x => x.id === id) : null;
  if (id && !a) return UI.toast('Data tidak ditemukan.', 'err');
  const v = a || { tahun: new Date().getFullYear(), status: 'terlacak' };
  const s = TS.db.settings;
  const years = [...new Set([...s.years, v.tahun])].sort((x, y) => y - x);
  const input = (k, label, o = {}) => `<label class="${o.cls || ''}">${label}${o.req ? ' <em>*</em>' : ''}<input name="${k}" type="${o.type || 'text'}" value="${e(v[k] || '')}" ${o.list ? `list="${o.list}"` : ''} placeholder="${o.ph || ''}" maxlength="${o.max || 120}" autocomplete="off"><span class="err" data-err="${k}"></span></label>`;
  const select = (k, label, opts, o = {}) => `<label>${label}${o.req ? ' <em>*</em>' : ''}<select name="${k}">${o.blank ? `<option value="">${o.blank}</option>` : ''}${opts.map(([val, t]) => `<option value="${e(val)}" ${String(v[k]) === String(val) ? 'selected' : ''}>${e(t)}</option>`).join('')}</select><span class="err" data-err="${k}"></span></label>`;
  const datalist = (name, key) => `<datalist id="${name}">${[...new Set(TS.db.alumni.map(x => x[key]).filter(Boolean))].sort().map(x => `<option value="${e(x)}">`).join('')}</datalist>`;
  let dirty = false, saving = false, added = 0, warned = false;
  const el = UI.modal({ title: a ? 'Edit Data Alumni' : 'Tambah Alumni', wide: true,
    beforeClose: () => {
      if (!dirty || warned) return true;
      warned = true;
      const body = document.querySelector('.modal-body');
      let w = body.querySelector('#dirtyNote');
      if (!w) { w = document.createElement('div'); w.id = 'dirtyNote'; w.className = 'alert warn'; body.prepend(w); }
      w.textContent = 'Perubahan belum disimpan. Klik Batal (atau ×) sekali lagi untuk menutup tanpa menyimpan, atau klik Simpan Data.';
      body.scrollTop = 0;
      return false;
    },
    body: `<form id="alumniForm" novalidate>
      <fieldset><legend>Identitas</legend><div class="form-grid">
        ${input('nisn', 'NIS/NISN', { req: true, ph: '10 angka NISN', max: 25 })}${input('nama', 'Nama lengkap', { req: true })}
        ${select('gender', 'Jenis kelamin', Object.entries(TS.GENDER), { req: true, blank: 'Pilih…' })}
        <label>Tahun lulusan <em>*</em><input name="tahun" type="number" inputmode="numeric" min="1990" max="2100" step="1" value="${e(v.tahun)}" list="dlYear" placeholder="mis. ${new Date().getFullYear()}" autocomplete="off"><span class="err" data-err="tahun"></span></label>
        ${select('jurusan', 'Jurusan', s.jurusan.map(j => [j, j]), { req: true, blank: 'Pilih…' })}
        ${input('wa', 'Nomor WhatsApp', { ph: '08xxxxxxxxxx', max: 20 })}
        <label class="full">Alamat<textarea name="alamat" rows="2" maxlength="300">${e(v.alamat || '')}</textarea></label></div></fieldset>
      <fieldset><legend>Status Alumni <em>*</em></legend>
        <div class="status-pick">${TS.STATUS.map(st => `<label style="--c:${st.color}"><input type="radio" name="status" value="${st.key}" ${v.status === st.key ? 'checked' : ''}><span><i></i>${st.label}</span></label>`).join('')}</div>
        <div class="form-grid" data-block="bekerja">
          ${input('perusahaan', 'Nama perusahaan/tempat bekerja', { list: 'dlCompany' })}${input('jabatan', 'Jabatan/posisi')}
          ${select('kategori', 'Kategori pekerjaan', TS.KATEGORI.map(k => [k, k]), { blank: 'Pilih kategori…' })}${input('industri', 'Bidang industri', { list: 'dlIndustry' })}
          ${input('kotaKerja', 'Kota tempat bekerja', { list: 'dlCity' })}${input('tglKerja', 'Tanggal mulai bekerja', { type: 'date' })}</div>
        <div class="form-grid" data-block="kuliah">${input('kampus', 'Nama perguruan tinggi', { list: 'dlCampus' })}${input('prodi', 'Program studi')}</div>
        <div class="form-grid" data-block="wirausaha">${input('bidangUsaha', 'Bidang usaha', { cls: 'full' })}</div>
        <p class="help" id="statusHint"></p></fieldset>
      <label>Catatan tambahan<textarea name="catatan" rows="2" maxlength="600">${e(v.catatan || '')}</textarea></label>
      ${a && a.isDemo ? `<label class="check"><input type="checkbox" name="isDemo" checked> Tetap tandai sebagai DEMO (hilangkan centang bila ini sudah menjadi data asli)</label>` : ''}
      ${a ? `<p class="help">Terakhir diperbarui: ${U.dateTime(a.updatedAt)}</p>` : ''}
      <datalist id="dlYear">${years.map(y => `<option value="${y}">`).join('')}</datalist>
      ${datalist('dlCompany', 'perusahaan')}${datalist('dlIndustry', 'industri')}${datalist('dlCity', 'kotaKerja')}${datalist('dlCampus', 'kampus')}
    </form>`,
    foot: `<button class="btn btn-primary" type="button" data-save="close" style="order:3">Simpan Data</button>${a ? '' : '<button class="btn" type="button" data-save="again" style="order:2">Simpan &amp; Tambah Lagi</button>'}<button class="btn" type="button" data-close style="order:1">Batal</button>` });
  const form = el.querySelector('form');
  const sync = () => {
    const st = form.elements.status.value;
    form.querySelectorAll('[data-block]').forEach(b => b.hidden = b.dataset.block !== st);
    const lost = a ? TS.CONDITIONAL.filter(k => a[k] && !(TS.STATUS_FIELDS[st] || []).includes(k)) : [];
    el.querySelector('#statusHint').textContent = lost.length ? 'Saat disimpan, kolom status sebelumnya akan dikosongkan (nilai lama tetap tercatat di Riwayat Perubahan).' : '';
  };
  sync();
  form.addEventListener('input', () => dirty = true);
  form.addEventListener('input', () => { warned = false; el.querySelector('#dirtyNote')?.remove(); });
  form.addEventListener('change', sync);
  const doSave = async again => {
    if (saving) return;
    saving = true;
    el.querySelectorAll('[data-save]').forEach(b => b.disabled = true);
    const data = Object.fromEntries(new FormData(form).entries());
    data.isDemo = a && a.isDemo ? form.elements.isDemo.checked : false;
    form.querySelectorAll('[data-err]').forEach(x => x.textContent = '');
    try {
      await TS.db.save(data, id, a && a.updatedAt);
      UI.toast(a ? 'Perubahan data berhasil disimpan.' : `Data ${data.nama} berhasil disimpan.`);
      dirty = false;
      if (again) {
        const keep = ['tahun', 'jurusan'].map(k => [k, form.elements[k].value]);
        form.reset(); keep.forEach(([k, val]) => form.elements[k].value = val);
        form.elements.status.value = 'terlacak';
        sync(); dirty = false; added++;
        let note = el.querySelector('#addedNote');
        if (!note) { note = document.createElement('div'); note.id = 'addedNote'; note.className = 'alert ok'; el.querySelector('.modal-body').prepend(note); }
        note.textContent = `✓ ${added} data tersimpan di sesi ini (terakhir: ${data.nama}). Formulir dikosongkan untuk data berikutnya. Klik Batal bila sudah selesai.`;
        el.querySelector('.modal-body').scrollTop = 0; form.elements.nisn.focus();
      } else UI.close();
    } catch (err) {
      if (err.fields) {
        Object.entries(err.fields).forEach(([k, m]) => { const t = form.querySelector(`[data-err="${k}"]`); if (t) t.textContent = m; });
        const f = form.elements[Object.keys(err.fields)[0]]; if (f && f.focus) f.focus();
      }
      UI.toast(err.message, 'err');
    } finally { saving = false; el.querySelectorAll('[data-save]').forEach(b => b.disabled = false); }
  };
  /* Tidak memakai event submit: pratinjau/iframe ber-sandbox memblokir pengiriman <form> */
  form.addEventListener('submit', ev => ev.preventDefault());
  el.querySelectorAll('[data-save]').forEach(b => b.addEventListener('click', () => UI.guard(() => doSave(b.dataset.save === 'again'))));
  form.addEventListener('keydown', ev => {
    if (ev.key === 'Enter' && !ev.isComposing && ev.target.tagName === 'INPUT' && ev.target.type !== 'checkbox' && ev.target.type !== 'radio') { ev.preventDefault(); UI.guard(() => doSave(false)); }
  });
};

UI.detail = id => {
  const a = TS.db.alumni.find(x => x.id === id);
  if (!a) return UI.toast('Data tidak ditemukan.', 'err');
  const val = f => f.k === 'gender' ? TS.GENDER[a.gender] : f.k === 'status' ? TS.statusOf(a.status).label : f.k === 'tglKerja' ? (a.tglKerja ? U.date(a.tglKerja) : '') : a[f.k];
  const shown = TS.FIELDS.filter(f => !TS.CONDITIONAL.includes(f.k) || (TS.STATUS_FIELDS[a.status] || []).includes(f.k));
  const wa = !a.isDemo && U.waLink(a.wa);
  const el = UI.modal({ title: 'Detail Alumni', wide: true,
    body: `<div class="profile"><div class="avatar">${e(a.nama.split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase())}</div><div><h4>${e(a.nama)} ${TS.views.demoTag(a)}</h4><p>Lulusan ${a.tahun} · ${e(a.jurusan)}</p>${TS.views.chip(a.status)}</div></div>
      <dl class="detail">${shown.map(f => `<div class="${['alamat', 'catatan'].includes(f.k) ? 'full' : ''}"><dt>${f.label}</dt><dd>${e(val(f) || '—')}</dd></div>`).join('')}<div><dt>Tanggal terakhir diperbarui</dt><dd>${U.dateTime(a.updatedAt)}</dd></div></dl>`,
    foot: `${wa ? `<a class="btn" href="${wa}" target="_blank" rel="noopener">${I('message-circle')} WhatsApp</a>` : ''}<button class="btn" data-close>Tutup</button><button class="btn btn-primary" id="detailEdit">${I('pencil')} Edit Data</button>` });
  el.querySelector('#detailEdit').addEventListener('click', () => UI.alumniForm(id));
};

/* ---------- Impor ---------- */
UI.importDialog = () => {
  let rows = null, fileName = '', result = null;
  const el = UI.modal({ title: 'Import Excel/CSV', wide: true,
    body: `<p class="help">Berkas .xlsx atau .csv dengan baris judul kolom. Data diperiksa dulu; belum ada yang tersimpan sebelum Anda menekan <b>Impor</b>.</p>
      <div class="btn-row"><button class="btn btn-sm" id="tplBtn">${I('download')} Unduh Template Excel</button></div>
      <label>Pilih berkas<input type="file" id="importFile" accept=".xlsx,.csv"></label>
      <label class="check"><input type="checkbox" id="importUpdate"> Perbarui data yang NIS/NISN-nya sudah ada (sel kosong tidak menimpa data lama)</label>
      <div id="importPreview"></div>`,
    foot: `<button class="btn" data-close>Batal</button><button class="btn btn-primary" id="importGo" disabled>Impor</button>` });
  const preview = el.querySelector('#importPreview'), go = el.querySelector('#importGo');
  const list = (title, items, cls) => items.length ? `<details class="issues ${cls}" ${cls === 'bad' ? 'open' : ''}><summary>${title} (${items.length})</summary><ul>${items.slice(0, 100).map(x => `<li>Baris ${x.line} — ${e(x.who)}: ${e(x.msg)}</li>`).join('')}</ul></details>` : '';
  const analyze = () => {
    result = null; go.disabled = true; go.textContent = 'Impor';
    if (!rows) return;
    try { result = TS.io.analyze(rows, el.querySelector('#importUpdate').checked); }
    catch (err) { preview.innerHTML = `<div class="alert err">${e(err.message)}</div>`; return; }
    const total = result.add.length + result.update.length;
    preview.innerHTML = `<div class="import-sum"><div><b>${result.add.length}</b><span>data baru</span></div><div><b>${result.update.length}</b><span>diperbarui</span></div><div><b>${result.skip.length}</b><span>dilewati</span></div><div><b>${result.errors.length}</b><span>bermasalah</span></div></div>
      ${result.newJurusan.size ? `<div class="alert warn">Jurusan baru akan ditambahkan: ${e([...result.newJurusan].join(', '))}</div>` : ''}
      ${list('Baris bermasalah (tidak diimpor)', result.errors, 'bad')}${list('Peringatan', result.warnings, 'warn')}${list('Dilewati', result.skip, '')}
      ${total ? `<div class="table-wrap scroll"><table class="tbl compact"><thead><tr><th>Baris</th><th>NIS/NISN</th><th>Nama</th><th>Angkatan</th><th>Status</th></tr></thead><tbody>${[...result.add, ...result.update].slice(0, 20).map(x => `<tr><td>${x.line}</td><td>${e(x.record.nisn)}</td><td>${e(x.record.nama)}</td><td>${x.record.tahun}</td><td>${TS.statusOf(x.record.status).label}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
    go.disabled = !total; go.textContent = total ? `Impor ${total} Data` : 'Impor';
  };
  el.querySelector('#tplBtn').addEventListener('click', () => UI.guard(TS.io.template));
  el.querySelector('#importUpdate').addEventListener('change', analyze);
  el.querySelector('#importFile').addEventListener('change', async ev => {
    const file = ev.target.files[0]; rows = null; result = null; go.disabled = true;
    if (!file) { preview.innerHTML = ''; return; }
    preview.innerHTML = '<p class="help">Membaca berkas…</p>'; fileName = file.name;
    try { rows = await TS.io.readFile(file); analyze(); }
    catch (err) { preview.innerHTML = `<div class="alert err">${e(err.message)}</div>`; }
  });
  go.addEventListener('click', () => UI.guard(async () => {
    if (!result) return;
    go.disabled = true;
    const items = [...result.add, ...result.update];
    await TS.db.bulkSave(items, fileName);
    UI.close();
    UI.toast(`${items.length} data berhasil diimpor.`);
  }));
};

UI.restoreDialog = () => {
  const input = document.createElement('input');
  input.type = 'file'; input.accept = '.json,application/json'; input.id = 'restoreFile'; input.hidden = true;
  document.getElementById('restoreFile')?.remove();
  document.body.appendChild(input);
  input.addEventListener('change', () => UI.guard(async () => {
    const file = input.files[0]; input.remove(); if (!file) return;
    let obj;
    try { obj = JSON.parse(await file.text()); } catch { throw new Error('Berkas backup rusak atau bukan JSON.'); }
    const records = TS.db.checkBackup(obj);
    const ok = await UI.confirm({ title: 'Restore Data', ok: 'Ganti dengan Backup',
      message: `Database saat ini (${TS.db.alumni.length} data) akan DIGANTI dengan isi backup tanggal ${U.dateTime(obj.exportedAt)} (${records.length} data). Backup data sekarang terlebih dahulu bila masih diperlukan.` });
    if (!ok) return;
    const count = await TS.db.restore(obj);
    UI.toast(`Restore berhasil: ${count} data dipulihkan.`);
  }));
  input.click();
};
})();
