/* AMI SALUD 360 Nube · REPORTE SEMESTRAL RES. 256 (v45, 12 dic 2026)
   Se agrega al final del Tablero de calidad: por semestre, cada indicador con numerador, denominador, resultado, meta y semáforo.
   Botones: Excel y PDF (imprimir) para entregar el reporte. Datos: cal_res256_semestre (solo gerencia y calidad).
   Usa del index: sb, YO, $, esc, toast. */
(function () {
  const R = { anio: null, sem: null };
  const puede = () => typeof YO !== 'undefined' && YO && ['GERENCIA', 'CALIDAD'].indexOf(YO.rol) >= 0;
  const fec = f => f ? String(f).slice(0, 10).split('-').reverse().join('/') : '';
  function resultado(i) {
    if (i.num == null || !Number(i.den)) return null;
    const v = i.unidad === '%' ? Number(i.num) * 100 / Number(i.den) : Number(i.num) / Number(i.den);
    return Math.round(v * 10) / 10;
  }
  function sem(i, v) {
    if (v == null) return ['#95a5a6', '⚪ Sin datos'];
    const ok = i.mejor === 'menor' ? v <= i.meta : v >= i.meta;
    const cerca = i.mejor === 'menor' ? v <= i.meta * 1.3 : v >= i.meta * 0.9;
    return ok ? ['#13a37f', '🟢 Cumple'] : cerca ? ['#d68910', '🟠 Cerca'] : ['#c0392b', '🔴 Actuar'];
  }
  function montar() {
    if (!puede()) return;
    const s = $('t-tcal'); if (!s || $('r256')) return;
    const hoy = new Date(); R.anio = R.anio || hoy.getFullYear(); R.sem = R.sem || (hoy.getMonth() < 6 ? 1 : 2);
    const anios = []; for (let a = hoy.getFullYear(); a >= 2025; a--) anios.push(a);
    s.insertAdjacentHTML('beforeend', '<div class="card" id="r256"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><h3 style="margin:0;color:var(--v)">🗂 Reporte semestral de indicadores (Res. 256 de 2016)</h3>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap"><select id="r256A" style="width:auto">' + anios.map(a => '<option' + (a === R.anio ? ' selected' : '') + '>' + a + '</option>').join('') + '</select>' +
      '<select id="r256S" style="width:auto"><option value="1"' + (R.sem === 1 ? ' selected' : '') + '>Enero – junio</option><option value="2"' + (R.sem === 2 ? ' selected' : '') + '>Julio – diciembre</option></select>' +
      '<button class="btn sec peq" id="r256X">⬇ Excel</button><button class="btn sec peq" id="r256P">🖨 PDF</button></div></div><div id="r256C" style="overflow:auto;margin-top:8px"><p class="muted">Cargando…</p></div></div>');
    $('r256A').onchange = e => { R.anio = +e.target.value; cargar(); };
    $('r256S').onchange = e => { R.sem = +e.target.value; cargar(); };
    $('r256X').onclick = excel; $('r256P').onclick = pdf;
    cargar();
  }
  async function cargar() {
    const c = $('r256C'); c.innerHTML = '<p class="muted">Cargando…</p>';
    const { data, error } = await sb.rpc('cal_res256_semestre', { p_anio: R.anio, p_sem: R.sem });
    if (error) { c.innerHTML = '<div class="aviso mal">No se pudo cargar: ' + esc(error.message) + '</div>'; return; }
    R.d = data;
    c.innerHTML = '<p class="muted" style="font-size:12.5px;margin:0 0 6px">Periodo ' + fec(data.desde) + ' a ' + fec(data.hasta) + '. ' + esc(data.extra && data.extra.nota || '') + '</p>' +
      '<table><tr><th>Indicador</th><th>Numerador</th><th>Denominador</th><th>Resultado</th><th>Meta</th><th>Estado</th><th>Fuente</th></tr>' +
      (data.indicadores || []).map(i => { const v = resultado(i), s = sem(i, v); return '<tr><td style="white-space:normal;min-width:240px"><b>' + esc(i.nombre) + '</b></td>' +
        '<td style="white-space:normal;min-width:150px">' + (i.num != null ? '<b>' + i.num + '</b><br>' : '') + '<span class="muted" style="font-size:11.5px">' + esc(i.num_txt) + '</span></td>' +
        '<td style="white-space:normal;min-width:130px">' + (i.den != null ? '<b>' + i.den + '</b><br>' : '') + '<span class="muted" style="font-size:11.5px">' + esc(i.den_txt) + '</span></td>' +
        '<td><b style="font-size:16px">' + (v == null ? '—' : String(v).replace('.', ',') + ' ' + i.unidad) + '</b></td><td>' + (i.mejor === 'menor' ? '≤ ' : '≥ ') + i.meta + ' ' + i.unidad + '</td>' +
        '<td><b style="color:' + s[0] + ';font-size:12px">' + s[1] + '</b></td><td style="font-size:12px">' + esc(i.fuente) + '</td></tr>'; }).join('') + '</table>' +
      '<p class="muted" style="font-size:12px;margin:6px 0 0">Las metas son internas de AMI SALUD (medicina general ≤ 3 días; especialistas ≤ 15; satisfacción y recomendación ≥ 90 %; PQRS a tiempo 100 %). Para que la oportunidad salga completa, todas las citas deben quedar en la agenda del 360 con la fecha que pidió el paciente.</p>';
  }
  function filas() { return (R.d && R.d.indicadores || []).map(i => { const v = resultado(i); return [i.nombre, i.num_txt, i.num == null ? '' : i.num, i.den_txt, i.den == null ? '' : i.den, v == null ? 'Sin datos' : v, i.unidad, (i.mejor === 'menor' ? '<= ' : '>= ') + i.meta, sem(i, v)[1].replace(/^\S+\s/, ''), i.fuente]; }); }
  const titulo = () => 'Indicadores de calidad Res. 256 · ' + (R.sem === 1 ? 'Enero–junio ' : 'Julio–diciembre ') + R.anio;
  function excel() {
    if (!R.d) return;
    const cab = ['Indicador', 'Numerador (definición)', 'Numerador', 'Denominador (definición)', 'Denominador', 'Resultado', 'Unidad', 'Meta', 'Estado', 'Fuente'];
    const h = '<html><head><meta charset="utf-8"></head><body><h3>AMI SALUD IPS · NIT 901.164.275-0 · ' + esc(titulo()) + '</h3><table border="1"><tr>' + cab.map(c => '<th style="background:#0f6f5c;color:#fff">' + c + '</th>').join('') + '</tr>' +
      filas().map(f => '<tr>' + f.map(v => '<td>' + esc(v) + '</td>').join('') + '</tr>').join('') + '</table></body></html>';
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + h], { type: 'application/vnd.ms-excel' })); a.download = 'Res256_' + R.anio + '_S' + R.sem + '.xls'; a.click();
  }
  function pdf() {
    if (!R.d) return;
    const w = window.open('', '_blank'); if (!w) return toast('Permita las ventanas emergentes');
    w.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>' + esc(titulo()) + '</title><style>body{font-family:system-ui,Arial;margin:24px;color:#18322c}h1{color:#0f6f5c;font-size:19px;margin:0 0 4px}table{width:100%;border-collapse:collapse;margin-top:12px}td,th{border:1px solid #cfdcd9;padding:5px;text-align:left;font-size:11.5px;vertical-align:top}th{background:#0f6f5c;color:#fff}</style></head><body>' +
      '<h1>AMI SALUD IPS · ' + esc(titulo()) + '</h1><p style="font-size:12px;margin:0">NIT 901.164.275-0 · Carrera 4 # 6-23, Anserma, Caldas · Código REPS 1704202639-01</p>' +
      '<table><tr><th>Indicador</th><th>Numerador</th><th>Denominador</th><th>Resultado</th><th>Meta</th><th>Estado</th></tr>' +
      filas().map(f => '<tr><td><b>' + esc(f[0]) + '</b><br><small>' + esc(f[9]) + '</small></td><td>' + esc(f[2]) + '<br><small>' + esc(f[1]) + '</small></td><td>' + esc(f[4]) + '<br><small>' + esc(f[3]) + '</small></td><td><b>' + esc(f[5]) + ' ' + esc(f[5] === 'Sin datos' ? '' : f[6]) + '</b></td><td>' + esc(f[7]) + ' ' + esc(f[6]) + '</td><td>' + esc(f[8]) + '</td></tr>').join('') +
      '</table><p style="font-size:11px">' + esc(R.d.extra && R.d.extra.nota || '') + '</p><p style="font-size:11px">Generado por AMI SALUD 360 el ' + new Date().toLocaleString('es-CO') + '.</p><script>window.onload=()=>print()<\/script></body></html>');
    w.document.close();
  }
  const espera = setInterval(() => {
    if (typeof window.cqCargar === 'function' && typeof YO !== 'undefined' && YO) {
      clearInterval(espera);
      const orig = window.cqCargar;
      window.cqCargar = function () { const r = orig.apply(this, arguments); setTimeout(montar, 300); return r; };
      const t = $('t-tcal'); if (t && t.dataset.ok) montar();
    }
  }, 1000);
})();
