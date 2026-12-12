/* ===== Lapisan penyimpanan =====
   Antarmuka adapter: init(), readAll(namaTabel), apply(operasi[]) — operasi bersifat atomik.
   Untuk pindah ke Supabase/server: buat adapter baru dengan antarmuka yang sama
   lalu ganti pilihan adapter di DataService.init(). */
(() => {
const U = TS.u;
const TABLES = ['alumni', 'history', 'meta'];
const keyOf = t => t === 'meta' ? 'key' : 'id';

class IndexedDBAdapter {
  constructor() { this.name = 'IndexedDB'; this.persistent = true; }
  init() {
    return new Promise((res, rej) => {
      if (!window.indexedDB) return rej(new Error('IndexedDB tidak tersedia'));
      const timer = setTimeout(() => rej(new Error('IndexedDB tidak merespons')), 5000);
      const req = indexedDB.open('smkbm_tracer_study', 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        const a = db.createObjectStore('alumni', { keyPath: 'id' });
        a.createIndex('nisnKey', 'nisnKey', { unique: true });
        db.createObjectStore('history', { keyPath: 'id' });
        db.createObjectStore('meta', { keyPath: 'key' });
      };
      req.onsuccess = () => { clearTimeout(timer); this.db = req.result; this.db.onversionchange = () => this.db.close(); res(); };
      req.onerror = () => { clearTimeout(timer); rej(req.error); };
    });
  }
  readAll(table) {
    return new Promise((res, rej) => {
      const r = this.db.transaction(table).objectStore(table).getAll();
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  }
  apply(ops) {
    return new Promise((res, rej) => {
      const tx = this.db.transaction(TABLES, 'readwrite');
      tx.oncomplete = () => res();
      tx.onabort = tx.onerror = () => rej(tx.error || new Error('Transaksi dibatalkan'));
      try {
        for (const op of ops) {
          const s = tx.objectStore(op.table);
          if (op.type === 'put') s.put(op.value);
          else if (op.type === 'delete') s.delete(op.key);
          else if (op.type === 'clear') s.clear();
        }
      } catch (e) { tx.abort(); rej(e); }
    });
  }
}

class LocalStorageAdapter {
  constructor() { this.name = 'localStorage'; this.persistent = true; this.KEY = 'smkbm_tracer_study'; }
  async init() { localStorage.setItem(this.KEY + '_probe', '1'); localStorage.removeItem(this.KEY + '_probe'); }
  _read() { return JSON.parse(localStorage.getItem(this.KEY) || '{"alumni":[],"history":[],"meta":[]}'); }
  async readAll(table) { return this._read()[table] || []; }
  async apply(ops) {
    const data = this._read();
    for (const op of ops) {
      const k = keyOf(op.table);
      if (op.type === 'clear') data[op.table] = [];
      else {
        const key = op.type === 'put' ? op.value[k] : op.key;
        data[op.table] = data[op.table].filter(x => x[k] !== key);
        if (op.type === 'put') data[op.table].push(op.value);
      }
    }
    this._write(data);
  }
  _write(data) { localStorage.setItem(this.KEY, JSON.stringify(data)); }
}

class MemoryAdapter extends LocalStorageAdapter {
  constructor() { super(); this.name = 'Memori sementara'; this.persistent = false; this.mem = { alumni: [], history: [], meta: [] }; }
  async init() {}
  _read() { return JSON.parse(JSON.stringify(this.mem)); }
  _write(d) { this.mem = d; }
}

const DEFAULT_SETTINGS = () => ({
  schoolName: 'SMK Budi Mandiri', location: 'Tanjungsari, Sumedang', address: '', contact: '',
  headmaster: '', headmasterId: '', wakaHubin: '', wakaHubinId: '', logo: '',
  evaluation: '', jurusan: [...TS.DEFAULT_JURUSAN], years: [2023, 2024, 2025, 2026]
});
const HISTORY_LIMIT = 1000;

const DB = TS.db = {
  alumni: [], history: [], settings: DEFAULT_SETTINGS(), meta: {}, adapter: null, listeners: [],

  async init() {
    const errors = [];
    for (const A of [IndexedDBAdapter, LocalStorageAdapter, MemoryAdapter]) {
      try { const a = new A(); await a.init(); await a.readAll('meta'); this.adapter = a; break; }
      catch (e) { errors.push(e.message); }
    }
    if (errors.length) console.warn('Fallback penyimpanan:', errors.join('; '));
    await this.reload();
    if (!this.meta.seeded) {
      if (!this.alumni.length) await this.loadDemo(true);
      await this.setMeta('seeded', true);
    }
    if ('BroadcastChannel' in window) {
      this.channel = new BroadcastChannel('smkbm-tracer');
      this.channel.onmessage = async () => { await this.reload(); this.emit(); };
    }
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  },

  async reload() {
    const [alumni, history, meta] = await Promise.all(TABLES.map(t => this.adapter.readAll(t)));
    this.alumni = alumni;
    this.history = history.sort((a, b) => b.at.localeCompare(a.at) || b.seq - a.seq);
    this.meta = Object.fromEntries(meta.map(m => [m.key, m.value]));
    this.settings = Object.assign(DEFAULT_SETTINGS(), this.meta.settings || {});
  },

  onChange(fn) { this.listeners.push(fn); },
  emit() { this.listeners.forEach(f => f()); },

  async commit(ops) {
    try { await this.adapter.apply(ops); }
    catch (e) {
      await this.reload();
      if (e && e.name === 'ConstraintError') throw new Error('NIS/NISN sudah dipakai data lain.');
      if (e && e.name === 'QuotaExceededError') throw new Error('Ruang penyimpanan browser penuh. Lakukan backup lalu kosongkan ruang.');
      throw new Error('Gagal menyimpan ke ' + this.adapter.name + ': ' + (e && e.message || e));
    }
    await this.reload();
    if (this.channel) this.channel.postMessage('changed');
    this.emit();
  },

  _log(action, subject, detail) {
    this._seq = (this._seq || 0) + 1;
    return { table: 'history', type: 'put', value: { id: U.uid(), seq: this._seq, at: new Date().toISOString(), action, subject, detail: detail || '' } };
  },
  _stamp() { return { table: 'meta', type: 'put', value: { key: 'lastModified', value: new Date().toISOString() } }; },
  _trim(adding) {
    const over = this.history.length + adding - HISTORY_LIMIT;
    return over > 0 ? this.history.slice(-over).map(h => ({ table: 'history', type: 'delete', key: h.id })) : [];
  },
  async setMeta(key, value) { await this.adapter.apply([{ table: 'meta', type: 'put', value: { key, value } }]); this.meta[key] = value; },

  /* Normalisasi + validasi satu data alumni. Mengembalikan {record, errors} */
  prepare(input) {
    const r = {}, errors = {};
    for (const f of TS.FIELDS) r[f.k] = f.k === 'catatan' || f.k === 'alamat' ? String(input[f.k] || '').trim() : U.clean(input[f.k]);
    r.tahun = Number(r.tahun);
    r.status = r.status || 'terlacak';
    if (!r.nisn) errors.nisn = 'NIS/NISN wajib diisi.';
    else if (!/^[0-9][0-9.\/ -]{2,23}[0-9]$/.test(r.nisn)) errors.nisn = 'NIS/NISN berisi angka, 4–25 karakter.';
    if (!r.nama) errors.nama = 'Nama lengkap wajib diisi.';
    if (!TS.GENDER[r.gender]) errors.gender = 'Pilih jenis kelamin.';
    if (!Number.isInteger(r.tahun) || r.tahun < 1990 || r.tahun > 2100) errors.tahun = 'Tahun lulusan harus 1990–2100.';
    if (!r.jurusan) errors.jurusan = 'Pilih jurusan.';
    if (!TS.STATUS.some(s => s.key === r.status)) errors.status = 'Status tidak dikenal.';
    if (r.wa) {
      const d = r.wa.replace(/\D/g, '');
      if (d.length < 8 || d.length > 15 || /[^0-9+ ()-]/.test(r.wa)) errors.wa = 'Nomor WhatsApp tidak valid (8–15 angka).';
    }
    const keep = TS.STATUS_FIELDS[r.status] || [];
    TS.CONDITIONAL.forEach(k => { if (!keep.includes(k)) r[k] = ''; });
    if (r.tglKerja && (!/^\d{4}-\d{2}-\d{2}$/.test(r.tglKerja) || isNaN(Date.parse(r.tglKerja)))) errors.tglKerja = 'Format tanggal tidak valid.';
    r.nisnKey = U.nisnKey(r.nisn);
    return { record: r, errors };
  },

  findByNisn(nisn, exceptId) { const k = U.nisnKey(nisn); return this.alumni.find(a => a.nisnKey === k && a.id !== exceptId); },

  _diff(before, after) {
    const show = (k, v) => k === 'status' ? TS.statusOf(v).label : (v === '' || v == null ? '(kosong)' : v);
    return TS.FIELDS.filter(f => String(before[f.k] ?? '') !== String(after[f.k] ?? ''))
      .map(f => `${f.label}: ${show(f.k, before[f.k])} → ${show(f.k, after[f.k])}`).join('; ');
  },

  _settingsOp(records) {
    const s = { ...this.settings };
    const years = new Set(s.years), jur = [...s.jurusan];
    records.forEach(r => { years.add(r.tahun); if (!jur.includes(r.jurusan)) jur.push(r.jurusan); });
    s.years = [...years].sort((a, b) => a - b); s.jurusan = jur;
    return { table: 'meta', type: 'put', value: { key: 'settings', value: s } };
  },

  async save(input, id, expectedUpdatedAt) {
    const { record, errors } = this.prepare(input);
    if (Object.keys(errors).length) { const e = new Error(Object.values(errors)[0]); e.fields = errors; throw e; }
    await this.reload();
    const dup = this.findByNisn(record.nisn, id);
    if (dup) { const e = new Error(`NIS/NISN sudah terdaftar atas nama ${dup.nama}.`); e.fields = { nisn: e.message }; throw e; }
    const now = new Date().toISOString();
    const old = id && this.alumni.find(a => a.id === id);
    if (id && !old) throw new Error('Data ini sudah dihapus (mungkin dari tab lain).');
    if (old && expectedUpdatedAt && old.updatedAt !== expectedUpdatedAt) throw new Error('Data ini baru saja diubah dari tab lain. Tutup formulir lalu buka kembali.');
    const full = { ...record, id: id || U.uid(), createdAt: old ? old.createdAt : now, updatedAt: now, isDemo: !!input.isDemo };
    const detail = old ? (this._diff(old, full) || 'Disimpan tanpa perubahan isi') : `Status: ${TS.statusOf(full.status).label}`;
    await this.commit([{ table: 'alumni', type: 'put', value: full }, this._settingsOp([full]), this._stamp(),
      this._log(old ? 'Edit' : 'Tambah', `${full.nama} (${full.nisn})`, detail), ...this._trim(1)]);
    return full;
  },

  async remove(ids) {
    const list = this.alumni.filter(a => ids.includes(a.id));
    if (!list.length) return 0;
    const logs = list.length > 20
      ? [this._log('Hapus', `${list.length} data alumni`, list.map(a => a.nama).join(', '))]
      : list.map(a => this._log('Hapus', `${a.nama} (${a.nisn})`, `Lulusan ${a.tahun}, ${TS.statusOf(a.status).label}`));
    await this.commit([...list.map(a => ({ table: 'alumni', type: 'delete', key: a.id })), this._stamp(), ...logs, ...this._trim(logs.length)]);
    return list.length;
  },

  /* Impor massal: records sudah lolos prepare() */
  async bulkSave(items, fileName) {
    const now = new Date().toISOString();
    const records = items.map(({ record, existing }) => ({ ...record, id: existing ? existing.id : U.uid(),
      createdAt: existing ? existing.createdAt : now, updatedAt: now }));
    const added = items.filter(i => !i.existing).length;
    await this.commit([...records.map(value => ({ table: 'alumni', type: 'put', value })), this._settingsOp(records), this._stamp(),
      this._log('Impor', fileName, `${added} data baru, ${items.length - added} data diperbarui`), ...this._trim(1)]);
  },

  async loadDemo(silent) {
    const have = new Set(this.alumni.map(a => a.nisnKey));
    const rows = TS.demoData().filter(r => !have.has(r.nisnKey));
    if (!rows.length) return 0;
    await this.commit([...rows.map(value => ({ table: 'alumni', type: 'put', value })), this._settingsOp(rows), this._stamp(),
      this._log('Demo', 'Data contoh dimuat', `${rows.length} data berlabel DEMO${silent ? ' (pertama kali dibuka)' : ''}`)]);
    return rows.length;
  },
  async removeDemo() {
    const list = this.alumni.filter(a => a.isDemo);
    if (!list.length) return 0;
    await this.commit([...list.map(a => ({ table: 'alumni', type: 'delete', key: a.id })), this._stamp(),
      /* riwayat yang berasal dari data demo ikut tercatat sebagai satu peristiwa */
      this._log('Demo', 'Data demo dihapus', `${list.length} data berlabel DEMO dihapus`)]);
    return list.length;
  },

  async saveSettings(patch, note) {
    const value = { ...this.settings, ...patch };
    const ops = [{ table: 'meta', type: 'put', value: { key: 'settings', value } }];
    if (note) ops.push(this._log('Pengaturan', note, ''));
    await this.commit(ops);
  },

  async wipe() {
    await this.commit([{ table: 'alumni', type: 'clear' }, { table: 'history', type: 'clear' }, this._stamp(),
      this._log('Hapus', 'Seluruh database dikosongkan', '')]);
  },

  backupObject() {
    return { app: 'smkbm-tracer-study', schemaVersion: TS.SCHEMA_VERSION, exportedAt: new Date().toISOString(),
      alumni: this.alumni, history: this.history, settings: this.settings, lastModified: this.meta.lastModified || null };
  },

  /* Periksa isi backup sebelum menyentuh database */
  checkBackup(obj) {
    if (!obj || obj.app !== 'smkbm-tracer-study' || !Array.isArray(obj.alumni)) throw new Error('Berkas ini bukan backup aplikasi Tracer Study.');
    if (obj.schemaVersion > TS.SCHEMA_VERSION) throw new Error('Backup dibuat oleh versi aplikasi yang lebih baru.');
    const seen = new Set();
    return obj.alumni.map((a, i) => {
      const { record, errors } = this.prepare(a);
      if (Object.keys(errors).length) throw new Error(`Data ke-${i + 1} pada backup tidak valid: ${Object.values(errors)[0]}`);
      if (seen.has(record.nisnKey)) throw new Error(`Backup berisi NIS/NISN ganda: ${record.nisn}`);
      seen.add(record.nisnKey);
      const now = new Date().toISOString();
      return { ...record, id: String(a.id || U.uid()), createdAt: a.createdAt || now, updatedAt: a.updatedAt || now, isDemo: !!a.isDemo };
    });
  },

  async restore(obj) {
    const records = this.checkBackup(obj);
    const s = Object.assign(DEFAULT_SETTINGS(), obj.settings || {});
    if (!Array.isArray(s.jurusan)) s.jurusan = [...TS.DEFAULT_JURUSAN];
    s.years = (Array.isArray(s.years) ? s.years : []).map(Number).filter(Number.isInteger);
    if (typeof s.logo !== 'string' || !/^data:image\/(png|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(s.logo)) s.logo = '';
    records.forEach(r => { if (!s.years.includes(r.tahun)) s.years.push(r.tahun); if (!s.jurusan.includes(r.jurusan)) s.jurusan.push(r.jurusan); });
    s.years.sort((a, b) => a - b);
    const hist = (Array.isArray(obj.history) ? obj.history : []).filter(h => h && h.id && typeof h.at === 'string').slice(0, HISTORY_LIMIT - 1);
    await this.commit([{ table: 'alumni', type: 'clear' }, { table: 'history', type: 'clear' },
      ...records.map(value => ({ table: 'alumni', type: 'put', value })),
      ...hist.map(value => ({ table: 'history', type: 'put', value })),
      { table: 'meta', type: 'put', value: { key: 'settings', value: s } }, this._stamp(),
      this._log('Restore', 'Database dipulihkan dari backup', `${records.length} data alumni`)]);
    return records.length;
  }
};
})();
