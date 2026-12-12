(() => {
const U = TS.u;
const C = TS.charts = {};
const live = { app: [], present: [], temp: [] };

C.destroy = scope => { live[scope].forEach(c => c.destroy()); live[scope] = []; };

Chart.defaults.font.family = 'Inter, system-ui, sans-serif';
Chart.defaults.maintainAspectRatio = false;

/* label nilai langsung pada batang/titik */
const valueLabels = {
  id: 'valueLabels',
  afterDatasetsDraw(chart, _args, o) {
    if (!o || !o.on) return;
    const { ctx } = chart; ctx.save();
    ctx.font = `600 ${o.size || 11}px Inter, sans-serif`; ctx.fillStyle = o.color;
    chart.data.datasets.forEach((ds, di) => {
      if (!chart.isDatasetVisible(di) || (o.only != null && !o.only.includes(di))) return;
      chart.getDatasetMeta(di).data.forEach((el, i) => {
        const v = ds.data[i]; if (v == null) return;
        const text = o.pct ? U.fpct(v) : U.num(v);
        if (chart.options.indexAxis === 'y') { ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(text, el.x + 6, el.y); }
        else if (o.pct && di === 0) { ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(text, el.x, el.y + 9); }
        else { ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillText(text, el.x, el.y - (o.pct ? 9 : 3)); }
      });
    });
    ctx.restore();
  }
};

const theme = opt => {
  const d = !!opt.dark;
  return { d, ink: d ? '#e8eefc' : '#0f1b33', muted: d ? '#9fb0d0' : '#5b6780', grid: d ? 'rgba(255,255,255,.09)' : '#e8ecf4',
    surface: d ? '#0f1d3a' : '#ffffff', total: d ? '#d5def2' : '#16294f', fs: opt.big ? 16 : 12,
    col: s => d ? s.dark : s.color };
};

const base = (t, extra) => Object.assign({
  responsive: true,
  animation: { duration: 650, easing: 'easeOutQuart' },
  devicePixelRatio: Math.max(window.devicePixelRatio || 1, 2),
  layout: { padding: { top: 6 } }
}, extra);

const legend = (t, show) => ({ display: show, position: 'bottom', labels: { color: t.muted, usePointStyle: true, pointStyle: 'rectRounded', boxWidth: 9, boxHeight: 9, padding: 14, font: { size: t.fs } } });
const tooltip = t => ({ backgroundColor: t.d ? '#f4f7ff' : '#0b1630', titleColor: t.d ? '#0b1630' : '#fff', bodyColor: t.d ? '#0b1630' : '#fff', padding: 11, cornerRadius: 8, titleFont: { size: 12, weight: '600' }, usePointStyle: true });
const axis = (t, o) => Object.assign({ grid: { color: t.grid, drawTicks: false }, border: { display: false }, ticks: { color: t.muted, font: { size: t.fs }, padding: 6 } }, o);

const make = (canvas, cfg, opt) => {
  if (!canvas) return null;
  const chart = new Chart(canvas, cfg);
  live[opt.scope || 'app'].push(chart);
  return chart;
};

/* A. Donut status */
C.status = (canvas, c, opt = {}) => {
  const t = theme(opt);
  return make(canvas, { type: 'doughnut',
    data: { labels: TS.STATUS.map(s => s.label), datasets: [{ data: TS.STATUS.map(s => c[s.key]), backgroundColor: TS.STATUS.map(t.col), borderColor: t.surface, borderWidth: 2, hoverOffset: 6 }] },
    options: base(t, { cutout: '70%', layout: { padding: 8 }, plugins: { legend: { display: false },
      tooltip: { ...tooltip(t), callbacks: { label: x => ` ${U.num(x.raw)} alumni (${U.fpct(U.pct(x.raw, c.total))})` } } } })
  }, opt);
};

/* B. Per tahun lulusan */
C.years = (canvas, rows, opt = {}) => {
  const t = theme(opt);
  const sets = [{ label: 'Total Lulusan', data: rows.map(r => r.total), backgroundColor: t.total }]
    .concat(TS.STATUS.map(s => ({ label: s.label, data: rows.map(r => r[s.key]), backgroundColor: t.col(s) })));
  sets.forEach(s => Object.assign(s, { borderRadius: { topLeft: 4, topRight: 4 }, borderColor: t.surface, borderWidth: { left: 1, right: 1 }, maxBarThickness: opt.big ? 34 : 22 }));
  return make(canvas, { type: 'bar', data: { labels: rows.map(r => 'Lulusan ' + r.year), datasets: sets }, plugins: [valueLabels],
    options: base(t, { interaction: { mode: 'index', intersect: false },
      scales: { x: axis(t, { grid: { display: false } }), y: axis(t, { beginAtZero: true, grace: '8%', ticks: { precision: 0, color: t.muted, font: { size: t.fs } } }) },
      plugins: { legend: legend(t, true), tooltip: tooltip(t), valueLabels: { on: opt.big && rows.length <= 5, color: t.muted, size: 12 } } })
  }, opt);
};

/* C. Tren keterserapan */
C.trend = (canvas, rows, opt = {}) => {
  const t = theme(opt);
  const r = rows.filter(x => x.total);
  const mk = (label, key, color, dash) => ({ label, data: r.map(x => +x[key].toFixed(1)), borderColor: color, backgroundColor: color, borderWidth: 2.5, borderDash: dash, pointRadius: 4.5, pointHoverRadius: 7, pointBorderColor: t.surface, pointBorderWidth: 2, tension: .25 });
  return make(canvas, { type: 'line', data: { labels: r.map(x => String(x.year)), datasets: [
      mk('Bekerja saja', 'pKerja', t.col(TS.STATUS[0]), []), mk('Bekerja + Wirausaha', 'pProduktif', t.col(TS.STATUS[2]), [6, 4])] },
    plugins: [valueLabels],
    options: base(t, { interaction: { mode: 'index', intersect: false }, layout: { padding: { top: 22, right: 22, left: 4 } },
      scales: { x: axis(t, { grid: { display: false }, offset: true }), y: axis(t, { min: 0, max: 100, ticks: { callback: v => v + '%', stepSize: 25, color: t.muted, font: { size: t.fs } } }) },
      plugins: { legend: legend(t, true), tooltip: { ...tooltip(t), callbacks: { label: x => ` ${x.dataset.label}: ${U.fpct(x.raw)} (n = ${r[x.dataIndex].total})` } },
        valueLabels: { on: r.length <= 8, pct: true, color: t.ink, size: opt.big ? 15 : 11 } } })
  }, opt);
};

/* D. Jurusan: batang bertumpuk per status */
C.jurusan = (canvas, rows, opt = {}) => {
  const t = theme(opt);
  return make(canvas, { type: 'bar', data: { labels: rows.map(r => `${r.name} (${r.total})`),
      datasets: TS.STATUS.map(s => ({ label: s.label, data: rows.map(r => r[s.key]), backgroundColor: t.col(s), borderColor: t.surface, borderWidth: { right: 2 }, maxBarThickness: opt.big ? 54 : 30 })) },
    options: base(t, { indexAxis: 'y', scales: { x: axis(t, { stacked: true, ticks: { precision: 0, color: t.muted, font: { size: t.fs } } }), y: axis(t, { stacked: true, grid: { display: false }, ticks: { color: t.ink, font: { size: t.fs, weight: '600' } } }) },
      plugins: { legend: legend(t, true), tooltip: tooltip(t) } })
  }, opt);
};

/* E. Batang horizontal satu warna (jenis pekerjaan, perusahaan) */
C.ranking = (canvas, rows, opt = {}) => {
  const t = theme(opt);
  const short = s => s.length > 30 ? s.slice(0, 29) + '…' : s;
  return make(canvas, { type: 'bar', data: { labels: rows.map(r => short(r.name)), datasets: [{ label: 'Alumni', data: rows.map(r => r.value), backgroundColor: t.col(TS.STATUS[0]), borderRadius: { topRight: 4, bottomRight: 4 }, maxBarThickness: opt.big ? 30 : 18 }] },
    plugins: [valueLabels],
    options: base(t, { indexAxis: 'y', layout: { padding: { right: 34 } },
      scales: { x: axis(t, { beginAtZero: true, display: false }), y: axis(t, { grid: { display: false }, ticks: { color: t.ink, autoSkip: false, font: { size: t.fs } } }) },
      plugins: { legend: { display: false }, tooltip: { ...tooltip(t), callbacks: { title: x => rows[x[0].dataIndex].name } }, valueLabels: { on: true, color: t.ink, size: t.fs } } })
  }, opt);
};

/* Perbandingan bekerja vs belum bekerja per angkatan */
C.compare = (canvas, rows, opt = {}) => {
  const t = theme(opt);
  return make(canvas, { type: 'bar', data: { labels: rows.map(r => 'Lulusan ' + r.year), datasets: [TS.STATUS[0], TS.STATUS[1]].map(s => ({ label: s.label, data: rows.map(r => r[s.key]), backgroundColor: t.col(s), borderRadius: { topLeft: 5, topRight: 5 }, borderColor: t.surface, borderWidth: { left: 1, right: 1 }, maxBarThickness: 56 })) },
    plugins: [valueLabels],
    options: base(t, { scales: { x: axis(t, { grid: { display: false } }), y: axis(t, { beginAtZero: true, grace: '10%', ticks: { precision: 0, color: t.muted, font: { size: t.fs } } }) },
      plugins: { legend: legend(t, true), tooltip: tooltip(t), valueLabels: { on: rows.length <= 8, color: t.ink, size: opt.big ? 15 : 11 } } })
  }, opt);
};
})();
