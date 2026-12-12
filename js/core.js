/* Inti: konstanta, utilitas, ikon */
const TS = window.TS = {};

TS.APP_VERSION = '1.0.0';
TS.SCHEMA_VERSION = 1;

TS.STATUS = [
  { key: 'bekerja',   label: 'Bekerja',            short: 'Bekerja',    color: '#2a78d6', dark: '#3987e5' },
  { key: 'belum',     label: 'Belum Bekerja',      short: 'Belum Kerja',color: '#eb6834', dark: '#d95926' },
  { key: 'wirausaha', label: 'Wirausaha',          short: 'Wirausaha',  color: '#1baf7a', dark: '#199e70' },
  { key: 'kuliah',    label: 'Melanjutkan Kuliah', short: 'Kuliah',     color: '#4a3aa7', dark: '#9085e9' },
  { key: 'terlacak',  label: 'Belum Terlacak',     short: 'Belum Terlacak', color: '#a3adbf', dark: '#64718c' }
];
TS.statusOf = k => TS.STATUS.find(s => s.key === k) || TS.STATUS[4];

TS.KATEGORI = ['Operator Produksi','Teknisi','IT Support','Network Engineer','Administrasi','Mekanik','Wirausaha','Lainnya'];
TS.DEFAULT_JURUSAN = ['TKJ/TJKT','TKR Otomotif'];
TS.GENDER = { L: 'Laki-laki', P: 'Perempuan' };

/* Definisi kolom: dipakai formulir, detail, ekspor, impor, dan riwayat */
TS.FIELDS = [
  { k: 'nisn',        label: 'NIS/NISN' },
  { k: 'nama',        label: 'Nama Lengkap' },
  { k: 'gender',      label: 'Jenis Kelamin' },
  { k: 'tahun',       label: 'Tahun Lulusan' },
  { k: 'jurusan',     label: 'Jurusan' },
  { k: 'wa',          label: 'Nomor WhatsApp' },
  { k: 'alamat',      label: 'Alamat' },
  { k: 'status',      label: 'Status Alumni' },
  { k: 'perusahaan',  label: 'Nama Perusahaan/Tempat Bekerja' },
  { k: 'jabatan',     label: 'Jabatan/Posisi' },
  { k: 'kategori',    label: 'Kategori Pekerjaan' },
  { k: 'industri',    label: 'Bidang Industri' },
  { k: 'kotaKerja',   label: 'Kota Tempat Bekerja' },
  { k: 'tglKerja',    label: 'Tanggal Mulai Bekerja' },
  { k: 'kampus',      label: 'Perguruan Tinggi' },
  { k: 'prodi',       label: 'Program Studi' },
  { k: 'bidangUsaha', label: 'Bidang Usaha' },
  { k: 'catatan',     label: 'Catatan Tambahan' }
];
TS.STATUS_FIELDS = {
  bekerja: ['perusahaan','jabatan','kategori','industri','kotaKerja','tglKerja'],
  kuliah: ['kampus','prodi'],
  wirausaha: ['bidangUsaha'],
  belum: [], terlacak: []
};
TS.CONDITIONAL = ['perusahaan','jabatan','kategori','industri','kotaKerja','tglKerja','kampus','prodi','bidangUsaha'];

const U = TS.u = {};
U.esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
U.clean = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
U.uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10));
U.nisnKey = v => String(v || '').replace(/[^0-9a-z]/gi, '').toLowerCase();
U.companyKey = v => U.clean(v).toLowerCase().replace(/[.,]/g, ' ').replace(/\s+/g, ' ').trim();
U.num = n => new Intl.NumberFormat('id-ID').format(n);
U.pct = (a, b) => b ? (a / b) * 100 : 0;
U.fpct = v => new Intl.NumberFormat('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(v) + '%';
U.date = iso => {
  if (!iso) return '—';
  const d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(iso + 'T00:00:00') : new Date(iso);
  return isNaN(d) ? '—' : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
};
U.dateTime = iso => iso ? U.date(iso) + ', ' + new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '—';
U.today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
U.slug = s => String(s).replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '');
U.debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
U.download = (blob, name) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
};
U.waLink = wa => {
  let d = String(wa || '').replace(/\D/g, '');
  if (d.startsWith('0')) d = '62' + d.slice(1);
  else if (d.startsWith('8')) d = '62' + d;
  return d.length >= 10 ? 'https://wa.me/' + d : '';
};
TS.icon = (name, cls) => `<svg class="ic ${cls || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TS.ICONS[name] || ''}</svg>`;
