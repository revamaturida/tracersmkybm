/* Data contoh. Semua nama, perusahaan, kampus, dan nomor bersifat FIKTIF dan diberi tanda DEMO. */
TS.demoData = () => {
  const U = TS.u;
  let seed = 20261208;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const pick = a => a[Math.floor(rnd() * a.length)];
  const male = ['Ahmad','Rizki','Dede','Asep','Fajar','Ilham','Yoga','Dimas','Agus','Reza','Iqbal','Hendra','Cecep','Gilang','Bayu','Rian'];
  const female = ['Siti','Neng','Rina','Dewi','Putri','Ayu','Nisa','Lilis','Wulan','Intan','Rahma','Fitri'];
  const last = ['Pratama','Nugraha','Maulana','Hidayat','Ramdani','Permana','Saputra','Lestari','Anggraeni','Kurniawan','Firmansyah','Suryana'];
  const co = [
    ['PT Demo Manufaktur Nusantara','Manufaktur','Sumedang','Operator Produksi','Operator Produksi', 9],
    ['PT Contoh Tekstil Priangan','Tekstil','Sumedang','Operator Produksi','Operator Line', 6],
    ['PT Demo Otomotif Sejahtera','Otomotif','Bandung','Mekanik','Mekanik', 5],
    ['CV Contoh Jaringan Data','Teknologi Informasi','Bandung','Network Engineer','Teknisi Jaringan', 4],
    ['PT Demo Solusi Digital','Teknologi Informasi','Bandung','IT Support','Staf IT Support', 3],
    ['PT Contoh Komponen Presisi','Manufaktur','Karawang','Teknisi','Teknisi Mesin', 3],
    ['Bengkel Demo Maju Motor','Otomotif','Sumedang','Mekanik','Mekanik', 2],
    ['Koperasi Contoh Mandiri','Jasa','Sumedang','Administrasi','Staf Administrasi', 2]
  ];
  const weighted = list => { const t = list.reduce((s, x) => s + x[5], 0); let r = rnd() * t; return list.find(x => (r -= x[5]) < 0) || list[0]; };
  const plan = {
    2023: { n: 30, mix: [18, 4, 3, 3, 2] }, 2024: { n: 34, mix: [20, 5, 3, 3, 3] },
    2025: { n: 38, mix: [21, 7, 3, 3, 4] }, 2026: { n: 42, mix: [20, 10, 3, 3, 6] }
  };
  const keys = ['bekerja','belum','wirausaha','kuliah','terlacak'];
  const out = []; let i = 0;
  for (const [year, p] of Object.entries(plan)) {
    const statuses = p.mix.flatMap((n, idx) => Array(n).fill(keys[idx]));
    for (let j = statuses.length - 1; j > 0; j--) { const k = Math.floor(rnd() * (j + 1)); [statuses[j], statuses[k]] = [statuses[k], statuses[j]]; }
    for (const status of statuses) {
      i++;
      const jurusan = rnd() < .55 ? 'TKJ/TJKT' : 'TKR Otomotif';
      const gender = rnd() < (jurusan === 'TKJ/TJKT' ? .55 : .9) ? 'L' : 'P';
      const r = { id: 'demo-' + i, nisn: '99' + String(i).padStart(8, '0'), nama: pick(gender === 'L' ? male : female) + ' ' + pick(last),
        gender, tahun: Number(year), jurusan, wa: '0800000' + String(i).padStart(5, '0'), alamat: 'Alamat contoh (DEMO), Kab. Sumedang',
        status, perusahaan: '', jabatan: '', kategori: '', industri: '', kotaKerja: '', tglKerja: '', kampus: '', prodi: '', bidangUsaha: '',
        catatan: 'Data contoh (DEMO)', isDemo: true };
      if (status === 'bekerja') {
        const fit = co.filter(c => jurusan === 'TKJ/TJKT' ? c[3] !== 'Mekanik' : !['IT Support','Network Engineer'].includes(c[3]));
        const c = weighted(fit);
        Object.assign(r, { perusahaan: c[0], industri: c[1], kotaKerja: c[2], kategori: c[3], jabatan: c[4],
          tglKerja: `${year}-${String(7 + Math.floor(rnd() * 5)).padStart(2, '0')}-01` });
      } else if (status === 'kuliah') {
        r.kampus = pick(['Universitas Contoh Sumedang','Politeknik Demo Bandung']);
        r.prodi = jurusan === 'TKJ/TJKT' ? 'Teknik Informatika' : 'Teknik Mesin';
      } else if (status === 'wirausaha') {
        r.bidangUsaha = jurusan === 'TKJ/TJKT' ? pick(['Jasa servis komputer','Pemasangan internet','Toko online']) : pick(['Bengkel motor','Cuci kendaraan','Suku cadang']);
      }
      r.nisnKey = U.nisnKey(r.nisn);
      r.createdAt = r.updatedAt = new Date().toISOString();
      out.push(r);
    }
  }
  return out;
};
