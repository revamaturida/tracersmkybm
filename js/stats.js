/* Seluruh perhitungan dipusatkan di sini. Penyebut persentase = total alumni. */
(() => {
const U = TS.u;
const S = TS.stats = {};

S.count = list => {
  const c = { total: list.length, bekerja: 0, belum: 0, wirausaha: 0, kuliah: 0, terlacak: 0 };
  list.forEach(a => { c[a.status in c && a.status !== 'total' ? a.status : 'terlacak']++; });
  TS.STATUS.forEach(s => c['p_' + s.key] = U.pct(c[s.key], c.total));
  c.pKerja = U.pct(c.bekerja, c.total);
  c.pProduktif = U.pct(c.bekerja + c.wirausaha, c.total);
  c.pTracked = U.pct(c.total - c.terlacak, c.total);
  return c;
};

S.group = (list, fn) => list.reduce((m, a) => { const k = fn(a); (m.get(k) || m.set(k, []).get(k)).push(a); return m; }, new Map());

S.byYear = (list, extraYears) => {
  const g = S.group(list, a => a.tahun);
  (extraYears || []).forEach(y => { if (!g.has(y)) g.set(y, []); });
  return [...g.keys()].sort((a, b) => a - b).map(y => ({ year: y, ...S.count(g.get(y)) }));
};

S.byJurusan = (list, all) => {
  const g = S.group(list, a => a.jurusan);
  (all || []).forEach(j => { if (!g.has(j)) g.set(j, []); });
  return [...g.entries()].map(([name, l]) => ({ name, ...S.count(l) })).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
};

S.jobs = list => {
  const out = Object.fromEntries(TS.KATEGORI.map(k => [k, 0]));
  let empty = 0;
  list.forEach(a => {
    if (a.status === 'wirausaha') out['Wirausaha']++;
    else if (a.status === 'bekerja') {
      if (!a.kategori) empty++;
      else out[TS.KATEGORI.includes(a.kategori) ? a.kategori : 'Lainnya']++;
    }
  });
  const rows = TS.KATEGORI.map(k => ({ name: k, value: out[k] }));
  if (empty) rows.push({ name: 'Belum diisi', value: empty });
  return rows;
};

/* Hanya status "Bekerja". Penulisan PT/titik/kapital yang berbeda digabung. */
S.companies = list => {
  const g = S.group(list.filter(a => a.status === 'bekerja' && a.perusahaan), a => U.companyKey(a.perusahaan));
  const mode = arr => {
    const m = S.group(arr.filter(Boolean), x => x);
    return [...m.entries()].sort((a, b) => b[1].length - a[1].length)[0]?.[0] || '';
  };
  return [...g.entries()].map(([key, l]) => ({
    key, name: mode(l.map(a => a.perusahaan)), industri: mode(l.map(a => a.industri)), kota: mode(l.map(a => a.kotaKerja)),
    count: l.length, members: l
  })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
};

S.incomplete = list => list.map(a => {
  const miss = [];
  if (!a.wa) miss.push('WhatsApp');
  if (a.status === 'bekerja') { if (!a.perusahaan) miss.push('Perusahaan'); if (!a.kategori) miss.push('Kategori pekerjaan'); }
  if (a.status === 'kuliah' && !a.kampus) miss.push('Perguruan tinggi');
  if (a.status === 'wirausaha' && !a.bidangUsaha) miss.push('Bidang usaha');
  return { a, miss };
}).filter(x => x.miss.length);

/* Ringkasan naratif — hanya menyatakan hal yang bisa dihitung dari data */
S.narrative = list => {
  const c = S.count(list), points = [], actions = [];
  if (!c.total) return { points: ['Belum ada data alumni pada cakupan ini.'], actions: ['Masukkan data melalui menu Database Alumni atau Impor Excel/CSV.'] };
  const n = U.num, p = U.fpct;
  points.push(`Terdata ${n(c.total)} alumni; ${n(c.total - c.terlacak)} di antaranya sudah terlacak (${p(c.pTracked)}).`);
  points.push(`${n(c.bekerja)} alumni bekerja (${p(c.pKerja)}). Digabung dengan wirausaha, keterserapan menjadi ${p(c.pProduktif)}.`);
  points.push(`${n(c.kuliah)} alumni melanjutkan kuliah (${p(c.p_kuliah)}) dan ${n(c.belum)} belum bekerja (${p(c.p_belum)}).`);
  const years = S.byYear(list).filter(y => y.total);
  if (years.length > 1) {
    const best = [...years].sort((a, b) => b.pKerja - a.pKerja)[0];
    const last = years[years.length - 1], prev = years[years.length - 2];
    const d = last.pKerja - prev.pKerja;
    points.push(`Persentase bekerja tertinggi ada pada lulusan ${best.year} (${p(best.pKerja)}). Lulusan ${last.year} ${Math.abs(d) < .05 ? 'setara dengan' : (d > 0 ? 'lebih tinggi ' + p(d).replace('%', ' poin') + ' dari' : 'lebih rendah ' + p(-d).replace('%', ' poin') + ' dari')} lulusan ${prev.year}.`);
  }
  const comp = S.companies(list);
  if (comp.length) {
    const top = comp.filter(x => x.count === comp[0].count);
    points.push(top.length === 1 ? `Penyerap terbanyak: ${top[0].name} (${n(top[0].count)} alumni).`
      : `Penyerap terbanyak (masing-masing ${n(comp[0].count)} alumni): ${top.slice(0, 3).map(x => x.name).join(', ')}${top.length > 3 ? ', dan lainnya' : ''}.`);
  }
  if (c.terlacak) actions.push(`Lacak ${n(c.terlacak)} alumni yang belum terdata (${p(c.p_terlacak)}) melalui wali kelas, grup angkatan, dan WhatsApp.`);
  if (c.p_terlacak >= 20) points.push('Porsi belum terlacak masih besar, sehingga persentase keterserapan perlu dibaca sebagai angka sementara.');
  if (c.belum) actions.push(`Tindak lanjuti ${n(c.belum)} alumni belum bekerja lewat BKK: info lowongan, pembekalan wawancara, dan rekrutmen bersama mitra industri.`);
  if (comp.length) actions.push('Perkuat kerja sama (MoU, PKL, rekrutmen) dengan perusahaan penyerap terbanyak.');
  const miss = S.incomplete(list).length;
  if (miss) actions.push(`Lengkapi ${n(miss)} data alumni yang kolom pentingnya masih kosong.`);
  if (!actions.length) actions.push('Perbarui data tracer study secara berkala agar tetap akurat.');
  return { points, actions };
};

S.DEFINITIONS = [
  ['Keterserapan kerja (bekerja saja)', 'Jumlah status Bekerja ÷ Total Alumni × 100%.'],
  ['Keterserapan kerja + wirausaha', '(Jumlah Bekerja + Wirausaha) ÷ Total Alumni × 100%.'],
  ['Cakupan pelacakan', '(Total Alumni − Belum Terlacak) ÷ Total Alumni × 100%.'],
  ['Catatan', 'Belum Terlacak tidak dihitung sebagai Belum Bekerja. Semua persentase status memakai Total Alumni sebagai penyebut; pembulatan satu desimal dapat membuat jumlahnya 99,9% atau 100,1%.']
];
})();
