/* AMI SALUD 360 Nube · SISTEMA DE CALIDAD EN CUADRITOS (v290 · 22 dic 2026; v292: ⚡ Llenar rápido, 🗓️ Plan del año y «lo que vence en 7 días»)
   Un cuadrito por cada estándar de habilitación (Res. 3100 de 2019) y por cada programa: seguridad del paciente, PAMEC,
   comités, indicadores (Res. 256), PQRS, encuestas, residuos, mantenimiento, talento humano, vencimientos, reportes y rondas.
   Cada cuadrito abre su lista de chequeo con responsable, fecha, estado y evidencia (foto o PDF desde el celular).
   Producto configurable: los datos de la institución salen de meta.q_config; aquí no hay nada propio de una IPS.
   Tablas: q_criterios, q_evidencias, q_comites, q_actas, q_pamec, q_tareas, q_rondas_puntos, q_rondas, q_mediciones,
   obligaciones y obligaciones_cumplidas. Usa del index: sb, YO, $, esc, toast, hoyISO, tpModal, tpCerrar, obPeriodo, obEstado. */
(function () {
  const S = { cfg: {}, crit: [], ev: [], com: [], actas: [], pam: [], tar: [], pun: [], ron: [], med: [], ob: [], obc: [], enc: [], pq: [], eventos: [], per: [] };
  const DEF = { institucion: 'Mi institución', habilita_vence: null, encuesta_url: null, indicadores: [], areas_ronda: [] };
  const ESTADOS = ['CUMPLE', 'PARCIAL', 'NO CUMPLE', 'SIN REVISAR', 'NO APLICA'];
  const ICO = { 'Talento humano': '👩‍⚕️', 'Infraestructura': '🏥', 'Dotación': '🩺', 'Medicamentos, dispositivos e insumos': '💊', 'Procesos prioritarios': '📋', 'Historia clínica y registros': '📁', 'Interdependencia': '🔗',
    'Seguridad del paciente': '🛡️', 'Residuos (PGIRASA)': '♻️', 'Mantenimiento y calibración': '🔧', 'Talento humano y capacitación': '🎓', 'Atención al usuario y PQRS': '🗣', 'Vencimientos de documentos': '📅' };
  const EST7 = ['Talento humano', 'Infraestructura', 'Dotación', 'Medicamentos, dispositivos e insumos', 'Procesos prioritarios', 'Historia clínica y registros', 'Interdependencia'];
  const puede = () => YO && ['GERENCIA', 'CALIDAD'].indexOf(YO.rol) >= 0;
  const dias = f => Math.round((new Date(f + 'T12:00:00') - new Date(hoyISO() + 'T12:00:00')) / 864e5);
  const fmt = f => f ? String(f).slice(0, 10).split('-').reverse().join('/') : '—';
  const enl = t => esc(t || '').replace(/https?:\/\/[^\s<]+/g, u => '<a href="' + u + '" target="_blank" rel="noopener">abrir ↗</a>');
  const sem = p => p == null ? 'gris' : p >= 85 ? 'verde' : p >= 60 ? 'amar' : 'rojo';
  const mesesMas = (f, n) => { const d = new Date(f + 'T12:00:00'); d.setMonth(d.getMonth() + (n || 1)); return d.toISOString().slice(0, 10); };
  const lunes = () => { const h = new Date(hoyISO() + 'T12:00:00'); h.setDate(h.getDate() - ((h.getDay() + 6) % 7)); return h.toISOString().slice(0, 10); };
  const CSS = `.sq .sq-hero{background:linear-gradient(135deg,#0d5e74,#13a37f);color:#fff;border-radius:20px;padding:18px 20px;display:grid;grid-template-columns:auto 1fr auto;gap:18px;align-items:center;margin-bottom:12px}
.sq .sq-ring{width:104px;height:104px;border-radius:50%;display:grid;place-items:center;background:conic-gradient(#fff var(--p),#ffffff33 0)}.sq .sq-ring div{width:80px;height:80px;border-radius:50%;background:#0f6f5c;display:grid;place-items:center;text-align:center;line-height:1.05}
.sq .sq-ring b{font-size:28px;display:block}.sq .sq-ring small{font-size:11px;opacity:.9}.sq .sq-hero h2{margin:0;font-size:21px}.sq .sq-hero p{margin:4px 0 0;opacity:.92;font-size:14px}
.sq .sq-cd{background:#ffffff22;border:1px solid #fff6;border-radius:16px;padding:10px 14px;text-align:center}.sq .sq-cd b{font-size:30px;display:block;line-height:1.1}.sq .sq-cd small{font-size:12px}
.sq .sq-btns{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.sq .sq-btns button{background:#fff;color:#0f6f5c;border:0;border-radius:10px;padding:7px 12px;font-weight:600;cursor:pointer;font-size:13px}
.sq .sq-mis{background:#fff;border:2px solid #13a37f55;border-radius:18px;padding:12px 16px;margin-bottom:12px}.sq .sq-mis h3{margin:0 0 6px;color:#0f6f5c;font-size:16px}
.sq .sq-mi{display:flex;gap:10px;align-items:center;padding:7px 0;border-bottom:1px dashed #d8e6e2;cursor:pointer}.sq .sq-mi:last-child{border:0}.sq .sq-mi i{font-style:normal;font-size:18px}.sq .sq-mi span{flex:1;font-size:14px}.sq .sq-mi small{color:#7a4b00;font-size:12px;white-space:nowrap}
.sq .sq-bar{height:9px;background:#e6efed;border-radius:9px;overflow:hidden}.sq .sq-bar i{display:block;height:100%;background:#13a37f;border-radius:9px}
.sq .sq-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(178px,1fr));gap:10px}.sq h3.sq-t{margin:18px 0 8px;color:#18322c;font-size:15px;text-transform:uppercase;letter-spacing:.04em}
.sq .sq-c{background:#fff;border-radius:16px;padding:12px 13px;border:1px solid #e3ecea;border-left:6px solid var(--c);cursor:pointer;transition:transform .12s,box-shadow .12s;min-height:104px;display:flex;flex-direction:column;gap:3px}
.sq .sq-c:hover,.sq .sq-c:focus{transform:translateY(-2px);box-shadow:0 6px 18px #0001;outline:none}.sq .sq-c .n{font-size:13px;color:#3f5752;font-weight:600}.sq .sq-c b{font-size:24px;color:#18322c;line-height:1.15}.sq .sq-c small{font-size:12px;color:#5b6f6a}
.sq .verde{--c:#13a37f}.sq .amar{--c:#e3a21a}.sq .rojo{--c:#d64545}.sq .gris{--c:#b8c6c2}
.sqm .sq-f{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 10px}.sqm .sq-f button{border:1px solid #cfe0db;background:#fff;border-radius:20px;padding:4px 11px;font-size:12px;cursor:pointer}.sqm .sq-f button.on{background:#0f6f5c;color:#fff;border-color:#0f6f5c}
.sqm .sq-it{border:1px solid #e3ecea;border-left:5px solid var(--c);border-radius:12px;padding:9px 11px;margin:7px 0;background:#fff}.sqm .sq-it p{margin:0 0 6px;font-size:14px}.sqm .sq-it .ev{font-size:12px;color:#4a5f5a;max-height:64px;overflow:auto;margin:4px 0}
.sqm .sq-es{display:flex;gap:4px;flex-wrap:wrap}.sqm .sq-es button{border:1px solid #d6e3df;background:#f7faf9;border-radius:8px;padding:3px 8px;font-size:11px;cursor:pointer}.sqm .sq-es button.on{color:#fff}
.sqm .sq-es button.on[data-e="CUMPLE"]{background:#13a37f}.sqm .sq-es button.on[data-e="PARCIAL"]{background:#e3a21a}.sqm .sq-es button.on[data-e="NO CUMPLE"]{background:#d64545}.sqm .sq-es button.on[data-e="SIN REVISAR"]{background:#8a9a96}.sqm .sq-es button.on[data-e="NO APLICA"]{background:#5b6f6a}
.sqm .sq-row{display:grid;grid-template-columns:1fr 130px auto;gap:6px;margin-top:6px;align-items:center}.sqm .sq-row input{font-size:12px;padding:5px 7px}.sqm .sq-up{font-size:12px;padding:5px 9px;border-radius:8px;border:1px dashed #13a37f;background:#effaf6;cursor:pointer;white-space:nowrap}
.sqm table td,.sqm table th{font-size:13px;padding:5px 6px}.sqm .sq-pill{display:inline-block;border-radius:20px;padding:2px 9px;font-size:11px;font-weight:600;color:#fff;background:var(--c)}
.sq .sq-sem{background:#fff;border:1px solid #e3ecea;border-radius:18px;padding:10px 14px;margin-bottom:12px}.sq .sq-sem h3{margin:0 0 4px;font-size:15px;color:#18322c}.sq .sq-sem div{display:flex;gap:10px;padding:5px 0;border-bottom:1px dashed #e3ecea;font-size:13px;cursor:pointer}.sq .sq-sem div:last-child{border:0}.sq .sq-sem b{min-width:44px;color:#0f6f5c}
.sq .sq-go{display:flex;gap:10px;margin-bottom:12px;flex-wrap:wrap}.sq .sq-go button{flex:1;min-width:200px;border:0;border-radius:16px;padding:14px 16px;font-size:16px;font-weight:700;cursor:pointer;color:#fff;text-align:left}.sq .sq-go button small{display:block;font-weight:400;font-size:12px;opacity:.92;margin-top:2px}
.sqm .rq-g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:10px}.sqm .rq-b{border:2px solid var(--c);background:#fff;color:var(--c);border-radius:14px;padding:14px 8px;font-size:16px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px}.sqm .rq-b:hover{background:var(--c);color:#fff}.sqm .rq-b span{font-size:20px}
.sqm .pl-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:10px}.sqm .pl-m{border:1px solid #e3ecea;border-radius:14px;padding:8px 10px;background:#fff}.sqm .pl-m h3{margin:0 0 6px;font-size:15px;color:#0f6f5c}.sqm .pl-m h3 small{color:#8a9a96;font-weight:400}.sqm .pl-e{display:flex;gap:8px;align-items:flex-start;padding:4px 6px;border-left:4px solid var(--c);margin:3px 0;border-radius:0;font-size:12.5px;cursor:pointer;background:#fafcfb}.sqm .pl-e b{min-width:20px;color:#18322c}.sqm .pl-e.pas{opacity:.55}
.sq .sq-ruta{background:#fff;border:1px solid #e3ecea;border-radius:18px;padding:10px 14px;margin-bottom:12px}.sq .sq-ruta h3{margin:0 0 8px;font-size:15px;color:#18322c}.sq .sq-rg{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}.sq .sq-rg button{border:1px solid #d8e6e2;border-radius:14px;background:#f7faf9;padding:9px 10px;text-align:left;cursor:pointer;display:flex;flex-direction:column;gap:3px}.sq .sq-rg button.on{border:2px solid #0f6f5c;background:#effaf6}.sq .sq-rg button.off{opacity:.6}.sq .sq-rg b{font-size:14px;color:#18322c}.sq .sq-rg small{font-size:11.5px;color:#5b6f6a}.sq .sq-rg em{font-style:normal;font-size:11px;color:#fff;border-radius:10px;padding:2px 8px;align-self:flex-start}
.sqm .sv-g{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px}.sqm .sv-m{border:1px solid #e3ecea;border-top:4px solid var(--c);border-radius:12px;padding:8px;text-align:center;background:#fff}.sqm .sv-m b{display:block;font-size:22px;color:var(--c)}.sqm .sv-m small{font-size:11.5px;color:#5b6f6a}
@media(max-width:700px){.sq .sq-rg{grid-template-columns:1fr 1fr}.sqm .sv-g{grid-template-columns:repeat(3,minmax(0,1fr))}.sq .sq-go button{min-width:100%}.sq .sq-hero{grid-template-columns:auto 1fr}.sq .sq-cd{grid-column:1/-1}.sq .sq-g{grid-template-columns:repeat(2,minmax(0,1fr))}.sqm .sq-row{grid-template-columns:1fr 1fr}}`;

  async function cargar() {
    const q = (t, f) => f(sb.from(t).select('*'));
    const R = await Promise.all([
      sb.from('meta').select('valor').eq('clave', 'q_config').maybeSingle(),
      q('q_criterios', x => x.order('orden')), q('q_evidencias', x => x.order('creado', { ascending: false }).limit(2000)),
      q('q_comites', x => x.order('nombre')), q('q_actas', x => x.order('fecha', { ascending: false }).limit(300)), q('q_pamec', x => x.order('paso')),
      q('q_tareas', x => x.order('fecha_limite', { ascending: true, nullsFirst: false }).limit(1000)), q('q_rondas_puntos', x => x.order('nombre')),
      q('q_rondas', x => x.order('fecha', { ascending: false }).limit(200)), q('q_mediciones', x => x.order('periodo', { ascending: false })),
      sb.from('obligaciones').select('*').eq('activa', true).order('orden'), sb.from('obligaciones_cumplidas').select('*').order('fecha', { ascending: false }).limit(500),
      sb.rpc('encuesta_indicadores'), sb.from('pqrs').select('id,estado,vence,tipo,creado').limit(500), sb.from('cal_eventos').select('id,creado,tipo').limit(500),
      sb.from('personal').select('nombre,rol').eq('activo', true).order('nombre')]);
    const err = R.find(r => r && r.error); if (err && /q_criterios/.test(String(err.error.message))) throw err.error;
    S.cfg = Object.assign({}, DEF, (R[0].data && R[0].data.valor) || {});
    [S.crit, S.ev, S.com, S.actas, S.pam, S.tar, S.pun, S.ron, S.med, S.ob, S.obc, S.enc, S.pq, S.eventos, S.per] = R.slice(1).map(r => (r && r.data) || []);
    S.ob = S.ob.filter(o => o.empresa !== 'TATAMA');
    try { OBC = S.obc; } catch (e) {}
    try { const r = await sb.from('q_servicios').select('*').order('orden'); S.srv = (r && r.data) || []; } catch (e) { S.srv = []; }
    try { const r = await sb.rpc('q_srv_resumen'); S.srvR = (r && !r.error && r.data) || null; } catch (e) { S.srvR = null; }
  }

  /* ---------- cálculos ---------- */
  const grupo = g => S.crit.filter(c => c.grupo === g);
  function pct(lista) { const a = lista.filter(c => c.estado !== 'NO APLICA'); if (!a.length) return null; return Math.round(a.reduce((s, c) => s + (c.estado === 'CUMPLE' ? 1 : c.estado === 'PARCIAL' ? .5 : 0), 0) * 100 / a.length); }
  function comEstado(c) { const p = c.proxima || (c.ultima ? mesesMas(c.ultima, c.periodicidad_meses) : null); return { p, d: p ? dias(p) : null }; }
  function repEstado(o) {
    const r = o.regla || '';
    if (r === 'EVENTO') return { txt: 'Cada vez que ocurra', vence: null, est: 'info', p: '' };
    if (r.indexOf('FEV') === 0) return { txt: 'Con cada factura a un pagador', vence: null, est: 'info', p: '' };
    let per;
    if (r.indexOf('ANUAL:') === 0) { const md = r.slice(6), y = +hoyISO().slice(0, 4); let yy = y; for (let i = 0; i < 2; i++) { const v = yy + '-' + md.slice(0, 2) + '-' + md.slice(2); const p = String(yy - 1); if (!S.obc.some(c => c.obligacion === o.id && c.periodo === p)) { per = { p, txt: 'Informe del año ' + p, vence: v }; break; } yy++; } }
    else per = typeof obPeriodo === 'function' ? obPeriodo(o) : { p: '', txt: '', vence: o.fecha_fija };
    if (!per) return { txt: 'Al día', vence: null, est: 'ok', p: '' };
    const hecho = S.obc.some(c => c.obligacion === o.id && c.periodo === per.p) || per.ok;
    if (hecho) return Object.assign(per, { est: 'ok' });
    if (!per.vence) return Object.assign(per, { est: 'sin' });
    const d = dias(per.vence); return Object.assign(per, { d, est: d < 0 ? 'vencido' : d <= 15 ? 'pronto' : 'ok' });
  }
  function tiles() {
    const T = [];
    if (S.srv && S.srv.length) { const sv = srvRes(); T.push({ k: 'srv', sec: 'hab', n: '① Servicios habilitados (REPS)', ico: '🏥', v: sv.p + '%', p: sv.p, sub: sv.ins + ' inscritos · ' + (sv.falta ? sv.falta + ' sin inscribir' : 'nada sin inscribir') + (sv.sobra ? ' · ' + sv.sobra + ' sin prestar' : '') }); }
    EST7.forEach(g => { const L = grupo(g), p = pct(L), nc = L.filter(c => c.estado === 'NO CUMPLE').length; T.push({ k: 'crit:' + g, sec: 'hab', n: g, ico: ICO[g], v: p == null ? '—' : p + '%', p, sub: L.length + ' criterios' + (nc ? ' · ' + nc + ' no cumplen' : '') }); });
    [...new Set(S.crit.filter(c => c.tipo === 'PROGRAMA').map(c => c.grupo))].forEach(g => { const L = grupo(g), p = pct(L), sr = L.filter(c => c.estado === 'SIN REVISAR').length; T.push({ k: 'crit:' + g, sec: 'prog', n: g, ico: ICO[g] || '📌', v: p == null ? '—' : p + '%', p, sub: L.length + ' puntos' + (sr ? ' · ' + sr + ' sin revisar' : '') }); });
    const pa = S.pam.length ? Math.round(S.pam.reduce((s, x) => s + (x.avance || 0), 0) / S.pam.length) : null, paso = (S.pam.find(x => (x.avance || 0) < 100) || {}).paso;
    T.push({ k: 'pamec', sec: 'prog', n: 'PAMEC (9 pasos)', ico: '🔁', v: paso ? 'Paso ' + paso + ' de 9' : (pa === 100 ? 'Completo' : '—'), p: pa, sub: (pa == null ? 0 : pa) + '% de la ruta' });
    const ca = S.com.filter(c => c.activo !== false), atr = ca.filter(c => { const e = comEstado(c); return e.d != null && e.d < 0; }).length;
    T.push({ k: 'comites', sec: 'prog', n: 'Comités', ico: '👥', v: atr ? atr + ' atrasados' : 'Al día', p: ca.length ? Math.round((ca.length - atr) * 100 / ca.length) : null, sub: ca.length + ' comités · actas en 3 toques' });
    const rp = S.ob.map(repEstado), venc = rp.filter(r => r.est === 'vencido').length, pron = rp.filter(r => r.est === 'pronto').length, prox = rp.filter(r => r.vence && r.est !== 'ok').sort((a, b) => a.vence.localeCompare(b.vence))[0];
    T.push({ k: 'reportes', sec: 'rep', n: 'Reportes (PISIS, MinSalud, INVIMA…)', ico: '📤', v: venc ? venc + ' vencidos' : pron ? pron + ' por vencer' : 'Al día', p: venc ? 30 : pron ? 70 : 100, sub: prox ? 'Próximo: ' + fmt(prox.vence) : S.ob.length + ' obligaciones vigiladas' });
    const ind = (S.cfg.indicadores || []), medidos = ind.filter(i => S.med.some(m => m.indicador === i.ID) || i.ID === 'I3').length;
    T.push({ k: 'ind', sec: 'rep', n: 'Indicadores (Res. 256)', ico: '📊', v: medidos + ' / ' + (ind.length || '—'), p: ind.length ? Math.round(medidos * 100 / ind.length) : null, sub: 'con medición registrada' });
    const ult = S.enc[0], mesAct = hoyISO().slice(0, 7), encMes = (S.enc.find(e => e.mes === mesAct) || {}).encuestas || 0;
    T.push({ k: 'enc', sec: 'rep', n: 'Encuestas de satisfacción', ico: '⭐', v: ult ? (ult.satisfaccion_global_pct == null ? '—' : ult.satisfaccion_global_pct + '%') : '—', p: encMes ? 100 : ult ? 50 : 0, sub: encMes + ' este mes · última: ' + (ult ? ult.mes : '—') });
    const pqA = S.pq.filter(x => !/CERRAD|RESPOND/.test(x.estado || '')), pqV = pqA.filter(x => x.vence && x.vence < hoyISO()).length;
    T.push({ k: 'pqrs', sec: 'rep', n: 'PQRS', ico: '🗣', v: pqA.length + ' abiertas', p: pqV ? 30 : 100, sub: pqV ? pqV + ' vencidas' : 'Plazo 15 días hábiles' });
    const rm = S.ron.filter(r => String(r.fecha).slice(0, 7) === mesAct);
    T.push({ k: 'rondas', sec: 'rep', n: 'Rondas de seguridad (QR)', ico: '📱', v: rm.length + ' este mes', p: rm.length ? 100 : S.pun.length ? 40 : 0, sub: S.pun.length + ' puntos con QR' });
    const tv = S.tar.filter(t => t.estado !== 'CUMPLIDA' && t.fecha_limite && t.fecha_limite < hoyISO()).length, ta = S.tar.filter(t => t.estado !== 'CUMPLIDA').length;
    T.push({ k: 'tareas', sec: 'rep', n: 'Tareas y compromisos', ico: '✅', v: ta + ' abiertas', p: ta ? Math.round((ta - tv) * 100 / ta) : 100, sub: tv + ' vencidas' });
    T.push({ k: 'liga', sec: 'rep', n: 'Liga de responsables', ico: '🏆', v: 'Ver puntaje', p: null, sub: 'quién va cumpliendo' });
    return T;
  }
  function global() {
    const hab = pct(S.crit.filter(c => c.tipo === 'ESTANDAR')), prog = pct(S.crit.filter(c => c.tipo === 'PROGRAMA'));
    const pa = S.pam.length ? S.pam.reduce((s, x) => s + (x.avance || 0), 0) / S.pam.length : 0;
    const ca = S.com.filter(c => c.activo !== false), com = ca.length ? (ca.length - ca.filter(c => { const e = comEstado(c); return e.d != null && e.d < 0; }).length) * 100 / ca.length : 0;
    const rp = S.ob.map(repEstado).filter(r => r.est !== 'info'), rep = rp.length ? rp.filter(r => r.est === 'ok' || r.est === 'pronto').length * 100 / rp.length : 0;
    const ind = (S.cfg.indicadores || []), im = ind.length ? ind.filter(i => S.med.some(m => m.indicador === i.ID) || i.ID === 'I3').length * 100 / ind.length : 0;
    const sv = S.srv && S.srv.length ? srvRes().p : null;
    return { total: Math.round((hab || 0) * (sv == null ? .4 : .3) + (sv || 0) * (sv == null ? 0 : .1) + (prog || 0) * .2 + pa * .1 + com * .1 + rep * .1 + im * .1), hab, prog, srv: sv };
  }
  function mision() {
    const M = [];
    S.ob.forEach(o => { const r = repEstado(o); if (r.est === 'vencido' || r.est === 'pronto') M.push({ pr: r.est === 'vencido' ? 0 : 1, ico: '📤', t: 'Enviar: ' + o.nombre, sub: r.est === 'vencido' ? 'Vencido ' + fmt(r.vence) : 'Vence ' + fmt(r.vence), k: 'reportes' }); });
    S.com.filter(c => c.activo !== false).forEach(c => { const e = comEstado(c); if (e.d != null && e.d < 0) M.push({ pr: 2, ico: '👥', t: 'Reunir y levantar acta: ' + c.nombre, sub: 'Debía ' + fmt(e.p), k: 'comites' }); });
    S.crit.filter(c => c.tipo === 'ESTANDAR' && c.estado === 'NO CUMPLE').slice(0, 3).forEach(c => M.push({ pr: 3, ico: '🏛', t: c.id + ' · ' + c.criterio, sub: c.grupo, k: 'crit:' + c.grupo }));
    S.tar.filter(t => t.estado !== 'CUMPLIDA' && t.fecha_limite && t.fecha_limite < hoyISO()).slice(0, 2).forEach(t => M.push({ pr: 4, ico: '✅', t: t.titulo, sub: 'Venció ' + fmt(t.fecha_limite), k: 'tareas' }));
    S.crit.filter(c => c.tipo === 'PROGRAMA' && c.estado === 'SIN REVISAR').slice(0, 2).forEach(c => M.push({ pr: 5, ico: '📌', t: 'Revisar: ' + c.criterio, sub: c.grupo, k: 'crit:' + c.grupo }));
    return M.sort((a, b) => a.pr - b.pr).slice(0, 5);
  }

  /* ---------- pantalla principal ---------- */
  function pintar() {
    const s = $('t-scal'); s.classList.add('sq');
    const G = global(), v = S.cfg.habilita_vence, dv = v ? dias(v) : null, T = tiles(), M = mision();
    const lun = lunes(), avances = S.crit.filter(c => c.revisado_en && String(c.revisado_en).slice(0, 10) >= lun && !/Claude/.test(c.revisado_por || '')).length + S.tar.filter(t => t.hecha_en && String(t.hecha_en).slice(0, 10) >= lun).length + S.actas.filter(a => a.fecha >= lun).length;
    const cuad = sec => T.filter(t => t.sec === sec).map(t => '<div class="sq-c ' + sem(t.p) + '" tabindex="0" role="button" data-k="' + esc(t.k) + '"><span class="n">' + t.ico + ' ' + esc(t.n) + '</span><b>' + esc(t.v) + '</b><small>' + esc(t.sub) + '</small></div>').join('');
    s.innerHTML = '<div class="sq-hero"><div class="sq-ring" style="--p:' + G.total + '%"><div><span><b>' + G.total + '</b><small>de 100</small></span></div></div>' +
      '<div><h2>🏅 Sistema de calidad · ' + esc(S.cfg.institucion) + '</h2><p>Habilitación ' + (G.hab == null ? '—' : G.hab + '%') + ' · programas ' + (G.prog == null ? '—' : G.prog + '%') + '. Toque un cuadrito para llenarlo: estado, responsable, fecha y la foto o PDF de la evidencia.</p>' +
      '<div class="sq-btns"><button id="sqCarpeta">📂 Carpeta de visita (PDF)</button><button id="sqActa">📝 Nueva acta</button><button id="sqEnc">⭐ Encuesta por QR</button><button id="sqRon">📱 Rondas QR</button><button id="sqFuentes">📚 Normas</button></div></div>' +
      '<div class="sq-cd">' + (dv == null ? '<small>Ponga la fecha de vencimiento de la habilitación en la configuración</small>' : '<small>Renovar habilitación en</small><b>' + dv + '</b><small>días · ' + fmt(v) + '<br>autoevaluación en el REPS antes de esa fecha</small>') + '</div></div>' +
      ruta() + (puede() ? '<div class="sq-go"><button id="sqRap" style="background:#0f6f5c">⚡ Llenar rápido<small>Un punto a la vez con botones grandes: ' + colaRapida().length + ' por resolver</small></button><button id="sqPlan" style="background:#2e6fbd">🗓️ Plan del año<small>Reportes, comités y rutina, mes a mes</small></button></div>' : '') + (function () { const W = estaSemana(); return W.length ? '<div class="sq-sem"><h3>📌 Lo que vence en los próximos 7 días</h3>' + W.map(e => '<div data-k="' + esc(e.k) + '" tabindex="0" role="button"><b>' + fmt(e.f).slice(0, 5) + '</b><span>' + e.ico + ' ' + esc(e.t) + '</span></div>').join('') + '</div>' : ''; })() + '<div class="sq-mis"><h3>🎯 Misión de la semana</h3><div style="display:flex;gap:10px;align-items:center;margin-bottom:6px"><div class="sq-bar" style="flex:1"><i style="width:' + Math.min(100, avances * 20) + '%"></i></div><small style="color:#0f6f5c;font-weight:600">' + Math.min(avances, 5) + ' de 5 avances esta semana</small></div>' +
      (M.length ? M.map((m, i) => '<div class="sq-mi" data-k="' + esc(m.k) + '" tabindex="0" role="button"><i>' + m.ico + '</i><span>' + esc(m.t) + '</span><small>' + esc(m.sub) + '</small></div>').join('') : '<p class="muted">¡Nada urgente! Revise los cuadritos amarillos.</p>') + '</div>' +
      '<h3 class="sq-t">Habilitación · Res. 3100 de 2019</h3><div class="sq-g">' + cuad('hab') + '</div>' +
      '<h3 class="sq-t">Programas de calidad</h3><div class="sq-g">' + cuad('prog') + '</div>' +
      '<h3 class="sq-t">Reportes, indicadores y usuarios</h3><div class="sq-g">' + cuad('rep') + '</div>' +
      '<p class="muted" style="text-align:center;font-size:12px;margin-top:14px">Verde: 85 % o más · amarillo: 60 a 84 % · rojo: menos de 60 % · gris: sin datos. Un criterio parcial cuenta la mitad.</p>';
    s.querySelectorAll('[data-k]').forEach(el => { const f = () => abrir(el.dataset.k); el.onclick = f; el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); f(); } }; });
    if ($('sqRap')) $('sqRap').onclick = () => rapido(true); if ($('sqPlan')) $('sqPlan').onclick = () => plan(); s.querySelectorAll('[data-ruta]').forEach(b => b.onclick = () => { if (b.dataset.ruta === '1') servicios(); else toast('Este cajón viene en el siguiente paso.'); }); $('sqCarpeta').onclick = carpeta; $('sqActa').onclick = () => acta(); $('sqEnc').onclick = encuestaQR; $('sqRon').onclick = () => abrir('rondas'); $('sqFuentes').onclick = fuentes;
  }
  function abrir(k) {
    if (k.indexOf('crit:') === 0) return criterios(k.slice(5));
    ({ srv: servicios, pamec, comites, reportes, ind: indicadores, enc: encuestaQR, pqrs: () => { tpCerrar && tpCerrar(); irA('calidad'); }, rondas, tareas, liga })[k]();
  }
  const modal = (html, w) => { tpModal('<div class="sqm">' + html + '</div>', w || 760); };
  async function refrescar() { await cargar(); pintar(); }

  /* ---------- criterios (estándares y programas) ---------- */
  let FIL = 'PEND';
  function criterios(g) {
    const L = grupo(g), F = { PEND: 'Por resolver', 'NO CUMPLE': 'No cumple', PARCIAL: 'Parcial', 'SIN REVISAR': 'Sin revisar', CUMPLE: 'Cumple', TODOS: 'Todos' };
    const V = L.filter(c => FIL === 'TODOS' || (FIL === 'PEND' ? c.estado !== 'CUMPLE' && c.estado !== 'NO APLICA' : c.estado === FIL));
    const col = e => ({ CUMPLE: '#13a37f', PARCIAL: '#e3a21a', 'NO CUMPLE': '#d64545' })[e] || '#b8c6c2';
    modal('<h2 style="margin:0">' + (ICO[g] || '📌') + ' ' + esc(g) + '</h2><p class="muted" style="margin:2px 0">' + L.length + ' puntos · avance ' + (pct(L) == null ? '—' : pct(L) + '%') + (puede() ? '' : ' · solo lectura') + '</p>' +
      '<div class="sq-f">' + Object.keys(F).map(k => '<button data-f="' + k + '" class="' + (FIL === k ? 'on' : '') + '">' + F[k] + ' (' + (k === 'TODOS' ? L.length : k === 'PEND' ? L.filter(c => c.estado !== 'CUMPLE' && c.estado !== 'NO APLICA').length : L.filter(c => c.estado === k).length) + ')</button>').join('') + '</div>' +
      (V.map(c => { const ev = S.ev.filter(e => e.ref === c.id);
        return '<div class="sq-it" style="--c:' + col(c.estado) + '" data-id="' + esc(c.id) + '"><p><b>' + esc(c.id) + '</b> · ' + esc(c.criterio) + '</p>' +
          '<div class="sq-es">' + ESTADOS.map(e => '<button data-e="' + e + '" class="' + (c.estado === e ? 'on' : '') + '"' + (puede() ? '' : ' disabled') + '>' + e.toLowerCase() + '</button>').join('') + '</div>' +
          (c.evidencia ? '<div class="ev">' + enl(c.evidencia) + '</div>' : '') +
          (ev.length ? '<div class="ev">📎 ' + ev.map(e => '<a href="#" data-ver="' + esc(e.ruta || e.url || '') + '">' + esc(e.nombre || 'evidencia') + '</a>').join(' · ') + '</div>' : '') +
          (puede() ? '<div class="sq-row"><input placeholder="Responsable" value="' + esc(c.responsable || '') + '" data-c="responsable"><input type="date" value="' + esc(c.fecha_limite || '') + '" data-c="fecha_limite" aria-label="Fecha límite"><label class="sq-up">📷 Foto o PDF<input type="file" accept="image/*,application/pdf" capture="environment" hidden></label></div>' +
            '<div class="sq-row" style="grid-template-columns:1fr auto"><input placeholder="Nota o enlace de la evidencia (Drive)" data-c="nota" value="' + esc(c.nota || '') + '"><small class="muted">' + (c.revisado_en ? 'Revisado ' + fmt(c.revisado_en) : '') + '</small></div>' : '') + '</div>'; }).join('') || '<p class="muted">Nada en este filtro. 🎉</p>'));
    const caja = $('tpModalC');
    caja.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { FIL = b.dataset.f; criterios(g); });
    caja.querySelectorAll('[data-ver]').forEach(a => a.onclick = e => { e.preventDefault(); verEvid(a.dataset.ver); });
    caja.querySelectorAll('.sq-it').forEach(it => { const id = it.dataset.id;
      it.querySelectorAll('[data-e]').forEach(b => b.onclick = () => guardarCrit(id, { estado: b.dataset.e }, g));
      it.querySelectorAll('[data-c]').forEach(inp => inp.onchange = () => guardarCrit(id, { [inp.dataset.c]: inp.value || null }, null));
      const f = it.querySelector('input[type=file]'); if (f) f.onchange = async () => { if (f.files[0]) { await subir(id, f.files[0]); criterios(g); } };
    });
  }
  async function guardarCrit(id, cambio, repintar) {
    cambio.revisado_en = new Date().toISOString(); cambio.revisado_por = YO.nombre; cambio.actualizado = cambio.revisado_en;
    const { error } = await sb.from('q_criterios').update(cambio).eq('id', id);
    if (error) return toast('No se guardó: ' + error.message);
    Object.assign(S.crit.find(c => c.id === id) || {}, cambio); toast('✓ Guardado'); if (repintar) criterios(repintar); pintar();
  }
  async function subir(ref, file) {
    if (file.size > 15e6) return toast('El archivo pesa más de 15 MB.');
    const ruta = ref.replace(/[^\w-]/g, '_') + '/' + Date.now() + '_' + file.name.replace(/[^\w.-]/g, '_');
    toast('Subiendo…');
    const up = await sb.storage.from('calidad').upload(ruta, file, { contentType: file.type || 'application/octet-stream' });
    if (up.error) return toast('No se pudo subir: ' + up.error.message);
    const { data, error } = await sb.from('q_evidencias').insert({ ref, nombre: file.name, ruta, tipo: file.type, por: YO.nombre }).select().single();
    if (error) return toast('Se subió, pero no se registró: ' + error.message);
    S.ev.unshift(data); toast('✓ Evidencia guardada');
  }
  async function verEvid(r) { if (/^https?:/.test(r)) return window.open(r, '_blank'); const { data, error } = await sb.storage.from('calidad').createSignedUrl(r, 3600); if (error) return toast('No se pudo abrir: ' + error.message); window.open(data.signedUrl, '_blank'); }

  /* ---------- PAMEC ---------- */
  function pamec() {
    modal('<h2 style="margin:0">🔁 PAMEC · ruta crítica de 9 pasos</h2><p class="muted">Programa de Auditoría para el Mejoramiento de la Calidad (Decreto 780 de 2016). Mueva la barra y guarde la evidencia de cada paso.</p>' +
      S.pam.map(p => '<div class="sq-it" style="--c:' + (p.avance >= 100 ? '#13a37f' : p.avance > 0 ? '#e3a21a' : '#b8c6c2') + '" data-p="' + p.paso + '"><p><b>Paso ' + p.paso + '. ' + esc(p.nombre) + '</b> <span class="muted">— ' + esc(p.que || '') + '</span></p>' +
        '<div style="display:flex;gap:10px;align-items:center"><input type="range" min="0" max="100" step="10" value="' + (p.avance || 0) + '" style="flex:1"' + (puede() ? '' : ' disabled') + ' aria-label="Avance del paso ' + p.paso + '"><b>' + (p.avance || 0) + '%</b></div>' +
        (p.evidencia ? '<div class="ev">' + enl(p.evidencia) + '</div>' : '') + (puede() ? '<div class="sq-row" style="grid-template-columns:1fr auto"><input placeholder="Evidencia (enlace o nota)" value=""><label class="sq-up">📷 Evidencia<input type="file" accept="image/*,application/pdf" hidden></label></div>' : '') + '</div>').join(''));
    $('tpModalC').querySelectorAll('[data-p]').forEach(it => { const paso = +it.dataset.p, r = it.querySelector('input[type=range]'), b = it.querySelector('b:last-of-type'), t = it.querySelector('.sq-row input:not([type])'), f = it.querySelector('input[type=file]');
      if (r) { r.oninput = () => it.querySelector('div b').textContent = r.value + '%'; r.onchange = () => gp(paso, { avance: +r.value, estado: +r.value >= 100 ? 'TERMINADO' : +r.value > 0 ? 'EN CURSO' : 'PENDIENTE' }); }
      if (t) t.onchange = () => { const p = S.pam.find(x => x.paso === paso); gp(paso, { evidencia: ((p.evidencia ? p.evidencia + ' || ' : '') + t.value).trim() }); };
      if (f) f.onchange = async () => { if (f.files[0]) await subir('PAMEC' + paso, f.files[0]); };
    });
    async function gp(paso, c) { c.actualizo = YO.nombre; c.fecha = hoyISO(); const { error } = await sb.from('q_pamec').update(c).eq('paso', paso); if (error) return toast('No se guardó: ' + error.message); Object.assign(S.pam.find(x => x.paso === paso), c); toast('✓ Guardado'); pintar(); }
  }

  /* ---------- comités y actas ---------- */
  function comites() {
    modal('<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap"><h2 style="margin:0">👥 Comités</h2>' + (puede() ? '<button class="btn peq" id="sqNA">📝 Nueva acta</button>' : '') + '</div>' +
      '<table style="margin-top:8px"><tr><th>Comité</th><th>Cada</th><th>Última</th><th>Próxima</th><th></th></tr>' +
      S.com.filter(c => c.activo !== false).map(c => { const e = comEstado(c), n = S.actas.filter(a => a.comite === c.nombre).length;
        return '<tr><td><b>' + esc(c.nombre) + '</b><br><span class="muted" style="font-size:11px">' + esc(c.norma || '') + ' · ' + n + ' actas</span></td><td>' + (c.periodicidad_meses || 1) + ' mes(es)</td><td>' + fmt(c.ultima) + '</td><td><span class="sq-pill" style="--c:' + (e.d == null ? '#b8c6c2' : e.d < 0 ? '#d64545' : e.d <= 7 ? '#e3a21a' : '#13a37f') + '">' + fmt(e.p) + '</span></td><td>' + (puede() ? '<button class="btn sec peq" data-ac="' + esc(c.nombre) + '">Acta</button>' : '') + '</td></tr>'; }).join('') + '</table>' +
      '<h3 style="margin:14px 0 6px">Últimas actas</h3>' + (S.actas.slice(0, 15).map(a => '<div class="sq-it" style="--c:#13a37f"><p><b>' + fmt(a.fecha) + '</b> · ' + esc(a.comite) + (a.numero ? ' · N.º ' + esc(a.numero) : '') + '</p><div class="ev">' + esc((a.temas || '').slice(0, 160)) + (a.enlace ? ' · <a href="' + esc(a.enlace) + '" target="_blank" rel="noopener">abrir ↗</a>' : '') + ' · <a href="#" data-imp="' + a.id + '">imprimir</a></div></div>').join('') || '<p class="muted">Sin actas.</p>'));
    const c = $('tpModalC'); if ($('sqNA')) $('sqNA').onclick = () => acta();
    c.querySelectorAll('[data-ac]').forEach(b => b.onclick = () => acta(b.dataset.ac));
    c.querySelectorAll('[data-imp]').forEach(a => a.onclick = e => { e.preventDefault(); imprimirActa(S.actas.find(x => x.id == a.dataset.imp)); });
  }
  function acta(nombre) {
    if (!puede()) return toast('Solo gerencia y calidad levantan actas.');
    const com = S.com.find(c => c.nombre === nombre) || S.com[0] || {}, temas = String(com.orden_dia || 'Verificación de quórum|Lectura del acta anterior|Seguimiento a compromisos|Proposiciones y varios').split('|').filter(Boolean);
    modal('<h2 style="margin:0">📝 Acta en 3 toques</h2><p class="muted">1) comité y asistentes · 2) temas tratados · 3) compromisos (se vuelven tareas solas).</p>' +
      '<div class="grid g2"><div><label>Comité</label><select id="aCom">' + S.com.map(c => '<option' + (c.nombre === com.nombre ? ' selected' : '') + '>' + esc(c.nombre) + '</option>').join('') + '</select></div><div><label>Fecha</label><input type="date" id="aFecha" value="' + hoyISO() + '"></div></div>' +
      '<label style="margin-top:8px;display:block">Asistentes (toque para marcar)</label><div class="sq-f" id="aAsis">' + S.per.map(p => '<button data-n="' + esc(p.nombre) + '">' + esc(p.nombre) + '</button>').join('') + '</div><input id="aOtros" placeholder="Otros asistentes (separados por coma)">' +
      '<label style="margin-top:8px;display:block">Temas tratados</label><div class="sq-f" id="aTem">' + temas.map(t => '<button class="on" data-t="' + esc(t) + '">' + esc(t) + '</button>').join('') + '</div>' +
      '<label>Desarrollo y conclusiones</label><textarea id="aDes" rows="4" placeholder="Qué se habló y qué se decidió"></textarea>' +
      '<label style="margin-top:8px;display:block">Compromisos</label><div id="aComp"></div><button class="btn sec peq" id="aMas">+ compromiso</button>' +
      '<p id="aErr" aria-live="polite" style="color:#b42318;font-size:13px;min-height:16px"></p><button class="btn" id="aGuardar">Guardar acta y crear tareas</button>');
    const fila = () => $('aComp').insertAdjacentHTML('beforeend', '<div class="sq-row"><input placeholder="Qué se va a hacer" class="cq"><input placeholder="Responsable" class="cr"><input type="date" class="cf" aria-label="Fecha del compromiso"></div>');
    fila(); $('aMas').onclick = fila; $('aCom').onchange = () => acta($('aCom').value);
    $('tpModalC').querySelectorAll('#aAsis button,#aTem button').forEach(b => b.onclick = () => b.classList.toggle('on'));
    $('aGuardar').onclick = async () => {
      const asis = [...$('aAsis').querySelectorAll('.on')].map(b => b.dataset.n).concat($('aOtros').value.split(',').map(x => x.trim()).filter(Boolean));
      if (asis.length < 2) { $('aErr').textContent = 'Marque al menos dos asistentes.'; return; }
      const comp = [...$('aComp').children].map(r => ({ que: r.querySelector('.cq').value.trim(), responsable: r.querySelector('.cr').value.trim(), fecha: r.querySelector('.cf').value || null })).filter(x => x.que);
      const nom = $('aCom').value, fecha = $('aFecha').value, c = S.com.find(x => x.nombre === nom) || {};
      const row = { comite: nom, fecha, asistentes: asis.join(', '), temas: [...$('aTem').querySelectorAll('.on')].map(b => b.dataset.t).join('\n'), desarrollo: $('aDes').value.trim() || null, compromisos: comp, por: YO.nombre, lugar: S.cfg.institucion };
      const { data, error } = await sb.from('q_actas').insert(row).select().single(); if (error) { $('aErr').textContent = 'No se guardó: ' + error.message; return; }
      await sb.from('q_comites').update({ ultima: fecha, proxima: mesesMas(fecha, c.periodicidad_meses || 1) }).eq('nombre', nom);
      if (comp.length) await sb.from('q_tareas').insert(comp.map(x => ({ titulo: x.que, responsable: x.responsable || null, fecha_limite: x.fecha, eje: 'Comités', origen: 'Acta ' + nom + ' ' + fecha, ref: 'ACTA' + data.id, por: YO.nombre })));
      toast('✓ Acta guardada' + (comp.length ? ' y ' + comp.length + ' tareas creadas' : '')); await refrescar(); imprimirActa(data);
    };
  }
  function imprimirActa(a) {
    if (!a) return; const w = window.open('', '_blank'); if (!w) return toast('Permita las ventanas emergentes.');
    const comp = (a.compromisos || []).map(x => '<tr><td>' + esc(x.que || x.compromiso || '') + '</td><td>' + esc(x.responsable || '') + '</td><td>' + esc(x.fecha || '') + '</td></tr>').join('');
    w.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Acta ' + esc(a.comite) + '</title><style>body{font-family:Arial;margin:18mm;color:#18322c}h1{font-size:20px;color:#0f6f5c}td,th{border:1px solid #bbb;padding:5px;font-size:13px;text-align:left}table{border-collapse:collapse;width:100%}p{font-size:14px;white-space:pre-wrap}</style></head><body>' +
      '<h1>Acta · ' + esc(a.comite) + '</h1><p><b>' + esc(S.cfg.institucion) + '</b> · Fecha: ' + fmt(a.fecha) + (a.numero ? ' · N.º ' + esc(a.numero) : '') + '</p><p><b>Asistentes:</b> ' + esc(a.asistentes || '') + '</p><p><b>Temas:</b>\n' + esc(a.temas || '') + '</p><p><b>Desarrollo y conclusiones:</b>\n' + esc(a.desarrollo || '') + (a.conclusiones ? '\n' + esc(a.conclusiones) : '') + '</p>' +
      (comp ? '<h3>Compromisos</h3><table><tr><th>Compromiso</th><th>Responsable</th><th>Fecha</th></tr>' + comp + '</table>' : '') + '<p style="margin-top:40px">______________________ &nbsp; ______________________<br>Presidente del comité &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; Secretario(a)</p><script>onload=()=>setTimeout(()=>print(),400)<\/script></body></html>'); w.document.close();
  }

  /* ---------- reportes ---------- */
  function reportes() {
    const L = S.ob.map(o => Object.assign({ o }, repEstado(o))).sort((a, b) => (a.vence || '9999').localeCompare(b.vence || '9999'));
    const c = { vencido: '#d64545', pronto: '#e3a21a', ok: '#13a37f', sin: '#8a9a96', info: '#2e6fbd' }, t = { vencido: 'Vencido', pronto: 'Por vencer', ok: 'Al día', sin: 'Sin fecha', info: 'Continuo' };
    modal('<h2 style="margin:0">📤 Calendario de reportes</h2><p class="muted">Qué se reporta, a quién, cuándo vence y la norma que lo pide (toque «fuente» para verificarla). Marcar «enviado» guarda el periodo y la evidencia.</p>' +
      L.map(x => '<div class="sq-it" style="--c:' + c[x.est] + '"><p><span class="sq-pill" style="--c:' + c[x.est] + '">' + t[x.est] + '</span> <b>' + esc(x.o.nombre) + '</b></p>' +
        '<div class="ev">' + esc(x.txt || '') + (x.vence ? ' · vence <b>' + fmt(x.vence) + '</b>' + (x.d != null ? ' (' + (x.d < 0 ? 'hace ' + (-x.d) : 'en ' + x.d) + ' días)' : '') : '') + '<br>🏛 ' + esc(x.o.entidad || '') + ' · ' + esc(x.o.plataforma || '') + ' · ' + esc(x.o.norma || '') +
        (x.o.fuente_url ? ' · <a href="' + esc(x.o.fuente_url) + '" target="_blank" rel="noopener">fuente ↗</a>' : '') + (x.o.aplica ? '<br>ℹ️ ' + esc(x.o.aplica) : '') + '</div>' +
        '<details><summary class="muted" style="cursor:pointer;font-size:12px">¿Cómo se hace?</summary><p style="font-size:13px">' + esc(x.o.como || '') + '</p>' + (x.o.verificar ? '<p class="muted" style="font-size:12px">🔎 ' + esc(x.o.verificar) + '</p>' : '') + '</details>' +
        (puede() && x.p && x.est !== 'ok' && x.est !== 'info' ? '<button class="btn peq" data-ok="' + esc(x.o.id) + '" data-p="' + esc(x.p) + '">✓ Marcar enviado (' + esc(x.p) + ')</button>' : '') + '</div>').join(''));
    $('tpModalC').querySelectorAll('[data-ok]').forEach(b => b.onclick = async () => {
      const ev = prompt('Pegue el enlace del soporte (captura del cargue, radicado) o escriba el número de radicado:', ''); if (ev === null) return;
      const url = /^https?:\/\//.test(ev.trim());
      const { error } = await sb.from('obligaciones_cumplidas').insert({ obligacion: b.dataset.ok, periodo: b.dataset.p, evidencia: url ? ev.trim() : null, registro: url ? null : (ev.trim() || null), por: YO.nombre });
      if (error) return toast('No se guardó: ' + error.message); toast('✓ Registrado'); await refrescar(); reportes();
    });
  }

  /* ---------- indicadores ---------- */
  function indicadores() {
    const I = S.cfg.indicadores || [];
    const auto = id => { if (id === 'I3' && S.enc[0]) return { periodo: S.enc[0].mes, resultado: S.enc[0].satisfaccion_global_pct, fuente: 'Encuestas del 360' }; return null; };
    modal('<h2 style="margin:0">📊 Indicadores de calidad</h2><p class="muted">Resolución 256 de 2016 y los propios de la institución. La satisfacción sale sola de las encuestas; los demás se registran cada mes.</p>' +
      '<table><tr><th>Indicador</th><th>Meta</th><th>Último</th><th></th></tr>' + I.map(i => { const m = auto(i.ID) || S.med.find(x => x.indicador === i.ID), r = m && m.resultado != null ? Number(m.resultado) : null, meta = i.Meta;
        const ok = r == null || meta == null ? null : (String(i['Sentido (MAYOR/MENOR)']).toUpperCase() === 'MENOR' ? r <= meta : r >= meta);
        return '<tr><td><b>' + esc(i.ID) + '</b> ' + esc(i.Indicador) + '<br><span class="muted" style="font-size:11px">' + esc(i['Fórmula'] || '') + ' · ' + esc(i.Periodicidad || '') + '</span></td><td>' + (meta == null ? '—' : esc(meta)) + '</td><td>' + (r == null ? '<span class="muted">sin dato</span>' : '<span class="sq-pill" style="--c:' + (ok == null ? '#8a9a96' : ok ? '#13a37f' : '#d64545') + '">' + (Math.round(r * 100) / 100) + '</span><br><span class="muted" style="font-size:11px">' + esc(m.periodo) + '</span>') + '</td><td>' + (puede() && !auto(i.ID) ? '<button class="btn sec peq" data-i="' + esc(i.ID) + '">Medir</button>' : '') + '</td></tr>'; }).join('') + '</table>');
    $('tpModalC').querySelectorAll('[data-i]').forEach(b => b.onclick = async () => {
      const per = prompt('Periodo (AAAA-MM):', hoyISO().slice(0, 7)); if (!per || !/^\d{4}-\d{2}$/.test(per)) return;
      const n = prompt('Numerador:', ''); if (n === null) return; const d = prompt('Denominador (déjelo vacío si el dato ya es el resultado):', '');
      const num = Number(String(n).replace(',', '.')), den = d ? Number(String(d).replace(',', '.')) : null; if (isNaN(num) || (den !== null && (isNaN(den) || den === 0))) return toast('Revise los números.');
      const ind = I.find(x => x.ID === b.dataset.i), por100 = /×\s*100|x\s*100|%/.test((ind['Fórmula'] || '') + ind.Indicador);
      const res = den == null ? num : Math.round(num / den * (por100 ? 100 : 1) * 100) / 100;
      const { error } = await sb.from('q_mediciones').upsert({ indicador: b.dataset.i, periodo: per, numerador: num, denominador: den, resultado: res, fuente: 'Registro manual', por: YO.nombre }, { onConflict: 'indicador,periodo' });
      if (error) return toast('No se guardó: ' + error.message); toast('✓ ' + res); await refrescar(); indicadores();
    });
  }

  /* ---------- encuesta por QR / WhatsApp ---------- */
  function qrSvg(t, n) { try { const c = qrcode(0, 'M'); c.addData(t); c.make(); return c.createSvgTag({ cellSize: n || 6, margin: 2, scalable: true }); } catch (e) { return '<p class="muted">No se pudo dibujar el QR.</p>'; } }
  function encuestaQR() {
    const url = S.cfg.encuesta_url || (location.origin + location.pathname.replace(/[^/]*$/, '') + 'encuesta.html');
    const txt = 'Hola 👋 Gracias por visitar ' + S.cfg.institucion + '. ¿Nos regala 1 minuto para calificar su atención? ' + url;
    modal('<h2 style="margin:0">⭐ Encuesta de satisfacción</h2><p class="muted">Lista para usar: el paciente escanea el QR en la sala o recibe el enlace por WhatsApp. Las respuestas llegan solas a los indicadores (Res. 256). No se envía nada automático.</p>' +
      '<div style="display:grid;grid-template-columns:200px 1fr;gap:14px;align-items:center"><div style="width:200px">' + qrSvg(url, 5) + '</div><div><p style="font-size:13px;word-break:break-all">' + esc(url) + '</p>' +
      '<label>Mensaje para WhatsApp (cópielo y péguelo)</label><textarea id="eTxt" rows="4">' + esc(txt) + '</textarea><div class="sq-btns" style="display:flex;gap:6px;margin-top:6px"><button class="btn peq" id="eCop">📋 Copiar mensaje</button><button class="btn sec peq" id="eImp">🖨 Imprimir cartel QR</button></div></div></div>' +
      '<h3 style="margin:14px 0 6px">Resultados por mes</h3><table><tr><th>Mes</th><th>Encuestas</th><th>Satisfacción</th><th>Recomendaría</th></tr>' + S.enc.slice(0, 8).map(e => '<tr><td>' + esc(e.mes) + '</td><td>' + e.encuestas + '</td><td>' + (e.satisfaccion_global_pct == null ? '—' : e.satisfaccion_global_pct + '%') + '</td><td>' + (e.recomendaria_pct == null ? '—' : e.recomendaria_pct + '%') + '</td></tr>').join('') + '</table>');
    $('eCop').onclick = async () => { try { await navigator.clipboard.writeText($('eTxt').value); toast('✓ Copiado'); } catch (e) { $('eTxt').select(); } };
    $('eImp').onclick = () => cartel('¿Cómo lo atendimos?', 'Escanee el código y califique su atención en 1 minuto', url);
  }
  function cartel(tit, sub, url, pie) { const w = window.open('', '_blank'); if (!w) return toast('Permita las ventanas emergentes.'); w.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>' + esc(tit) + '</title><style>@page{size:letter;margin:14mm}body{font-family:Arial;text-align:center;color:#18322c}h1{font-size:46px;color:#0f6f5c;margin:10px 0}p{font-size:22px}.q svg{width:120mm;height:120mm}</style></head><body><h1>' + esc(tit) + '</h1><p>' + esc(sub) + '</p><div class="q">' + qrSvg(url, 10) + '</div><p style="font-size:15px">' + esc(pie || S.cfg.institucion) + '</p><script>onload=()=>setTimeout(()=>print(),500)<\/script></body></html>'); w.document.close(); }

  /* ---------- rondas de seguridad por QR ---------- */
  const PLANT = { AREA: ['Área limpia y ordenada', 'Lavamanos con jabón, toallas y alcohol', 'Recipientes de residuos por color y rotulados', 'Guardián a menos de 3/4 y rotulado', 'Extintor vigente y señalizado', 'Ruta de evacuación señalizada', 'Pacientes identificados / información visible', 'Elementos de protección personal disponibles'],
    EQUIPO: ['Equipo limpio y funcionando', 'Hoja de vida disponible', 'Mantenimiento preventivo al día (rótulo)', 'Calibración vigente (rótulo)', 'Manual o guía rápida de uso a la mano'] };
  const urlRonda = c => location.origin + location.pathname.replace(/[^/]*$/, '') + '?ronda=' + c;
  function rondas() {
    modal('<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap"><h2 style="margin:0">📱 Rondas de seguridad por QR</h2>' + (puede() ? '<button class="btn peq" id="rNuevo">+ Punto (área o equipo)</button>' : '') + '</div>' +
      '<p class="muted">Pegue el QR en cada área o equipo. Quien hace la ronda lo escanea con el celular, marca la lista y toma foto; lo que no cumpla se vuelve tarea.</p>' +
      (S.pun.map(p => { const u = S.ron.find(r => r.punto_id === p.id); return '<div class="sq-it" style="--c:' + (u ? (u.cumple === u.total ? '#13a37f' : '#e3a21a') : '#b8c6c2') + '"><p><b>' + esc(p.nombre) + '</b> <span class="muted">· ' + esc(p.area || '') + ' · ' + (p.tipo === 'EQUIPO' ? 'equipo' : 'área') + '</span></p><div class="ev">Última ronda: ' + (u ? fmt(u.fecha) + ' · ' + u.cumple + '/' + u.total + ' · ' + esc(u.por || '') : 'ninguna') + '</div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn peq" data-r="' + esc(p.codigo) + '">Hacer ronda</button><button class="btn sec peq" data-q="' + esc(p.codigo) + '">🖨 QR</button></div></div>'; }).join('') || '<p class="muted">Aún no hay puntos.</p>') +
      (S.pun.length ? '<button class="btn sec peq" id="rTodos" style="margin-top:8px">🖨 Imprimir todas las etiquetas QR</button>' : ''));
    const C = $('tpModalC');
    C.querySelectorAll('[data-r]').forEach(b => b.onclick = () => hacerRonda(b.dataset.r));
    C.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { const p = S.pun.find(x => x.codigo === b.dataset.q); cartel('Ronda de seguridad', p.nombre + ' · escanee para registrar la ronda', urlRonda(p.codigo)); });
    if ($('rTodos')) $('rTodos').onclick = etiquetas;
    if ($('rNuevo')) $('rNuevo').onclick = async () => {
      const nombre = prompt('Nombre del punto (ej.: Consultorio 1, Centrífuga, Almacenamiento de residuos):', ''); if (!nombre) return;
      const tipo = confirm('¿Es un EQUIPO? (Aceptar = equipo · Cancelar = área)') ? 'EQUIPO' : 'AREA', area = prompt('Área o servicio:', '') || null;
      const { error } = await sb.from('q_rondas_puntos').insert({ nombre: nombre.trim(), area, tipo, checklist: PLANT[tipo] }); if (error) return toast('No se guardó: ' + error.message); await refrescar(); rondas();
    };
  }
  function etiquetas() { const w = window.open('', '_blank'); if (!w) return toast('Permita las ventanas emergentes.'); w.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Etiquetas QR</title><style>@page{size:letter;margin:10mm}body{font-family:Arial;display:grid;grid-template-columns:repeat(3,1fr);gap:8mm}div{border:1px dashed #999;border-radius:8px;padding:4mm;text-align:center;font-size:12px}svg{width:48mm;height:48mm}</style></head><body>' + S.pun.map(p => '<div>' + qrSvg(urlRonda(p.codigo), 4) + '<b>' + esc(p.nombre) + '</b><br>Ronda de seguridad</div>').join('') + '<script>onload=()=>setTimeout(()=>print(),500)<\/script></body></html>'); w.document.close(); }
  async function hacerRonda(codigo) {
    let p = S.pun.find(x => x.codigo === codigo);
    if (!p) { const r = await sb.from('q_rondas_puntos').select('*').eq('codigo', codigo).maybeSingle(); p = r.data; }
    if (!p) return toast('Ese código QR no corresponde a ningún punto de ronda.');
    const L = (p.checklist && p.checklist.length ? p.checklist : PLANT[p.tipo] || PLANT.AREA);
    modal('<h2 style="margin:0">📱 Ronda · ' + esc(p.nombre) + '</h2><p class="muted">Toque cada punto: ✓ cumple · ✗ no cumple.</p>' + L.map((t, i) => '<div class="sq-it" style="--c:#b8c6c2" data-i="' + i + '"><p>' + esc(t) + '</p><div class="sq-es"><button data-e="CUMPLE">✓ cumple</button><button data-e="NO CUMPLE">✗ no cumple</button></div></div>').join('') +
      '<label>Hallazgos u observaciones</label><textarea id="rObs" rows="3"></textarea><label class="sq-up" style="display:inline-block;margin-top:6px">📷 Foto<input type="file" id="rFoto" accept="image/*" capture="environment" hidden></label>' +
      '<p id="rErr" aria-live="polite" style="color:#b42318;font-size:13px;min-height:16px"></p><button class="btn" id="rGuardar">Guardar ronda</button>');
    const R = {}; $('tpModalC').querySelectorAll('[data-i]').forEach(it => it.querySelectorAll('[data-e]').forEach(b => b.onclick = () => { R[it.dataset.i] = b.dataset.e; it.querySelectorAll('[data-e]').forEach(x => x.classList.toggle('on', x === b)); it.style.setProperty('--c', b.dataset.e === 'CUMPLE' ? '#13a37f' : '#d64545'); }));
    $('rGuardar').onclick = async () => {
      if (Object.keys(R).length < L.length) { $('rErr').textContent = 'Faltan ' + (L.length - Object.keys(R).length) + ' puntos por marcar.'; return; }
      let foto = null; const f = $('rFoto').files[0];
      if (f) { const ruta = 'RONDA/' + p.id + '/' + Date.now() + '_' + f.name.replace(/[^\w.-]/g, '_'); const up = await sb.storage.from('calidad').upload(ruta, f, { contentType: f.type }); if (!up.error) foto = ruta; }
      const resp = {}; L.forEach((t, i) => resp[t] = R[i]); const ok = Object.values(R).filter(x => x === 'CUMPLE').length;
      const { error } = await sb.from('q_rondas').insert({ punto_id: p.id, por: YO.nombre, respuestas: resp, cumple: ok, total: L.length, hallazgos: $('rObs').value.trim() || null, foto });
      if (error) { $('rErr').textContent = 'No se guardó: ' + error.message; return; }
      const malos = L.filter((t, i) => R[i] !== 'CUMPLE');
      if (malos.length && puede()) await sb.from('q_tareas').insert(malos.map(t => ({ titulo: 'Corregir en ' + p.nombre + ': ' + t, eje: 'Seguridad del paciente', origen: 'Ronda de seguridad ' + hoyISO(), prioridad: 'ALTA', fecha_limite: new Date(Date.parse(hoyISO() + 'T12:00:00') + 7 * 864e5).toISOString().slice(0, 10), por: YO.nombre, ref: 'RONDA' + p.id })));
      toast('✓ Ronda guardada · ' + ok + '/' + L.length + (malos.length ? ' · ' + malos.length + ' hallazgos' : '')); tpCerrar(); if ($('t-scal') && !$('t-scal').classList.contains('oculto')) refrescar();
    };
  }

  /* ---------- tareas y liga ---------- */
  let TF = 'ABIERTAS';
  function tareas() {
    const hoy = hoyISO(), L = S.tar.filter(t => TF === 'TODAS' || (TF === 'VENCIDAS' ? t.estado !== 'CUMPLIDA' && t.fecha_limite && t.fecha_limite < hoy : TF === 'CUMPLIDAS' ? t.estado === 'CUMPLIDA' : t.estado !== 'CUMPLIDA'));
    modal('<h2 style="margin:0">✅ Tareas y compromisos de calidad</h2><div class="sq-f">' + ['ABIERTAS', 'VENCIDAS', 'CUMPLIDAS', 'TODAS'].map(k => '<button data-tf="' + k + '" class="' + (TF === k ? 'on' : '') + '">' + k.toLowerCase() + '</button>').join('') + '</div>' +
      L.slice(0, 150).map(t => '<div class="sq-it" style="--c:' + (t.estado === 'CUMPLIDA' ? '#13a37f' : t.fecha_limite && t.fecha_limite < hoy ? '#d64545' : '#e3a21a') + '"><p><b>' + esc(t.titulo) + '</b></p><div class="ev">' + esc(t.responsable || 'Sin responsable') + ' · vence ' + fmt(t.fecha_limite) + ' · ' + esc(t.eje || '') + ' · ' + esc(t.origen || '') + (t.evidencia ? '<br>' + enl(t.evidencia) : '') + '</div>' +
        (puede() && t.estado !== 'CUMPLIDA' ? '<button class="btn peq" data-h="' + t.id + '">✓ Cumplida</button>' : '') + '</div>').join('') + (L.length > 150 ? '<p class="muted">… y ' + (L.length - 150) + ' más.</p>' : ''));
    const C = $('tpModalC'); C.querySelectorAll('[data-tf]').forEach(b => b.onclick = () => { TF = b.dataset.tf; tareas(); });
    C.querySelectorAll('[data-h]').forEach(b => b.onclick = async () => { const ev = prompt('Evidencia (enlace o nota, opcional):', ''); if (ev === null) return; const { error } = await sb.from('q_tareas').update({ estado: 'CUMPLIDA', hecha_en: new Date().toISOString(), evidencia: ev || null }).eq('id', b.dataset.h); if (error) return toast('No se guardó: ' + error.message); await refrescar(); tareas(); });
  }
  function liga() {
    const P = {}, add = (n, k) => { n = String(n || 'Sin responsable').trim(); n = n.charAt(0).toUpperCase() + n.slice(1); (P[n] = P[n] || { c: 0, t: 0, v: 0, h: 0 })[k]++; };
    S.crit.forEach(c => { if (c.estado === 'NO APLICA') return; add(c.responsable, 't'); if (c.estado === 'CUMPLE') add(c.responsable, 'c'); });
    S.tar.forEach(t => { if (t.estado === 'CUMPLIDA') add(t.responsable, 'h'); else if (t.fecha_limite && t.fecha_limite < hoyISO()) add(t.responsable, 'v'); });
    const L = Object.entries(P).map(([n, x]) => ({ n, x, pts: x.c * 10 + x.h * 5 - x.v * 3 })).sort((a, b) => b.pts - a.pts);
    modal('<h2 style="margin:0">🏆 Liga de responsables</h2><p class="muted">Puntos: 10 por criterio que cumple, 5 por tarea cumplida, −3 por tarea vencida.</p><table><tr><th>#</th><th>Responsable</th><th>Puntos</th><th>Criterios que cumplen</th><th>Tareas hechas</th><th>Vencidas</th></tr>' +
      L.map((r, i) => '<tr><td>' + (i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1) + '</td><td>' + esc(r.n) + '</td><td><b>' + r.pts + '</b></td><td>' + r.x.c + ' / ' + r.x.t + '</td><td>' + r.x.h + '</td><td>' + r.x.v + '</td></tr>').join('') + '</table>');
  }
  function fuentes() {
    modal('<h2 style="margin:0">📚 Normas en que se basa</h2><ul style="font-size:14px;line-height:1.7">' +
      '<li><b>Habilitación:</b> Resolución 3100 de 2019 (vigente). La Res. 1732 de 2026 fue revocada por la Res. 2080 del 8 sep 2026 y nunca entró en vigor. <a href="https://www.saludcapital.gov.co/DDS/Documentos_I/Resolucion_3100_de_2019.pdf" target="_blank" rel="noopener">3100 ↗</a> · <a href="https://normograma.supersalud.gov.co/compilacion/docs/resolucion_minsaludps_2080_2026.htm" target="_blank" rel="noopener">2080 ↗</a></li>' +
      '<li><b>Indicadores:</b> Resolución 256 de 2016 (reporte trimestral de la IPS por PISIS, 30 días tras el trimestre). <a href="https://normograma.supersalud.gov.co/compilacion/docs/resolucion_minsaludps_0256_2016.htm" target="_blank" rel="noopener">fuente ↗</a></li>' +
      '<li><b>PAMEC y SOGCS:</b> Decreto 780 de 2016 (Parte 5, Título 1).</li><li><b>Seguridad del paciente:</b> Lineamientos y paquetes instruccionales del MinSalud.</li>' +
      '<li><b>Residuos:</b> Resolución 591 de 2024 (manual de gestión integral de residuos en salud). <a href="https://normograma.invima.gov.co/normograma/compilacion/docs/resolucion_minsaludps_0591_2024.htm" target="_blank" rel="noopener">fuente ↗</a></li>' +
      '<li><b>RIPS con factura electrónica:</b> Resolución 948 de 2026 (derogó la 2275 de 2023). <a href="https://normograma.supersalud.gov.co/compilacion/docs/resolucion_minsaludps_0948_2026.htm" target="_blank" rel="noopener">fuente ↗</a></li>' +
      '<li><b>Tecnovigilancia:</b> Resolución 4816 de 2008. <b>Cartera:</b> Circular Conjunta 030 de 2013, suspendida hasta el 28 feb 2027 (Circular Conjunta 034 de 2026).</li></ul>');
  }

  /* ---------- carpeta de visita (PDF) ---------- */
  function cargaScript(src) { return new Promise((ok, mal) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = mal; document.head.appendChild(s); }); }
  async function carpeta() {
    toast('Armando la carpeta…');
    if (!window.jspdf) await cargaScript('lib_jspdf.js?v=133');
    const d = new window.jspdf.jsPDF({ unit: 'mm', format: 'letter', compress: true }), X = 14, W = 188; let y = 16;
    const hoja = n => { if (y + n > 266) { d.addPage(); y = 16; } };
    const txt = (t, s, b, c) => { d.setFont('helvetica', b ? 'bold' : 'normal'); d.setFontSize(s || 10); d.setTextColor(...(c || [24, 50, 44])); const L = d.splitTextToSize(String(t || ''), W); L.forEach(l => { hoja(s ? s * .45 : 4.6); d.text(l, X, y); y += (s || 10) * .45; }); };
    const G = global();
    if (window.AMI_LOGO && S.cfg.logo !== false) { try { d.addImage(window.AMI_LOGO, 'PNG', X, y, 30, 25); y += 30; } catch (e) {} }
    txt('Carpeta de evidencias para la visita de verificación', 18, true, [15, 111, 92]); y += 2;
    txt(S.cfg.institucion + (S.cfg.reps ? ' · REPS ' + S.cfg.reps : '') + ' · generada el ' + fmt(hoyISO()), 11);
    txt('Puntaje global ' + G.total + '/100 · habilitación ' + (G.hab || 0) + '% · programas ' + (G.prog || 0) + '% · norma: Resolución 3100 de 2019', 11); y += 4;
    const seccion = (tit, L) => { d.addPage(); y = 16; txt(tit, 15, true, [15, 111, 92]); txt('Avance ' + (pct(L) == null ? '—' : pct(L) + '%') + ' · ' + L.length + ' criterios', 10); y += 2;
      L.forEach(c => { hoja(14); const col = { CUMPLE: [19, 163, 127], PARCIAL: [227, 162, 26], 'NO CUMPLE': [214, 69, 69] }[c.estado] || [120, 130, 128];
        txt(c.id + ' · ' + c.criterio, 10, true); txt('Estado: ' + c.estado + (c.responsable ? ' · Responsable: ' + c.responsable : '') + (c.revisado_en ? ' · Revisado: ' + fmt(c.revisado_en) : ''), 9, false, col);
        const ev = [c.evidencia, c.nota].filter(Boolean).join(' · ') + S.ev.filter(e => e.ref === c.id).map(e => ' · Archivo en el 360: ' + e.nombre).join('');
        if (ev) txt('Evidencia: ' + ev.slice(0, 900), 8, false, [74, 95, 90]); y += 2; }); };
    EST7.forEach(g => seccion('Estándar: ' + g, grupo(g)));
    [...new Set(S.crit.filter(c => c.tipo === 'PROGRAMA').map(c => c.grupo))].forEach(g => seccion('Programa: ' + g, grupo(g)));
    d.addPage(); y = 16; txt('PAMEC', 15, true, [15, 111, 92]); S.pam.forEach(p => { txt('Paso ' + p.paso + '. ' + p.nombre + ' · ' + (p.avance || 0) + '% · ' + (p.estado || ''), 10, true); if (p.evidencia) txt(String(p.evidencia).slice(0, 600), 8, false, [74, 95, 90]); y += 1; });
    y += 4; txt('Comités', 15, true, [15, 111, 92]); S.com.forEach(c => { const e = comEstado(c); txt(c.nombre + ' · cada ' + (c.periodicidad_meses || 1) + ' mes(es) · última ' + fmt(c.ultima) + ' · próxima ' + fmt(e.p) + ' · ' + S.actas.filter(a => a.comite === c.nombre).length + ' actas', 9); });
    y += 4; txt('Calendario de reportes', 15, true, [15, 111, 92]); S.ob.forEach(o => { const r = repEstado(o); txt(o.nombre + ' · ' + (o.entidad || '') + ' · ' + (r.vence ? 'vence ' + fmt(r.vence) : r.txt || '') + ' · ' + (o.norma || ''), 9); });
    d.save('Carpeta de visita ' + hoyISO() + '.pdf'); toast('✓ Carpeta descargada');
  }

  /* ---------- entrada ---------- */
  /* ---------- v292 · ⚡ Llenar rápido: un criterio a la vez, botones grandes ---------- */
  let RQ = null;
  function colaRapida() {
    const ord = { 'NO CUMPLE': 0, 'SIN REVISAR': 1, PARCIAL: 2 };
    return S.crit.filter(c => ord[c.estado] != null).sort((a, b) => (a.tipo === 'ESTANDAR' ? 0 : 1) - (b.tipo === 'ESTANDAR' ? 0 : 1) || ord[a.estado] - ord[b.estado] || String(a.orden || a.id).localeCompare(String(b.orden || b.id), undefined, { numeric: true })).map(c => c.id);
  }
  function rapido(reiniciar) {
    if (!puede()) return toast('Solo gerencia y calidad llenan los criterios.');
    if (!RQ || reiniciar) RQ = { cola: colaRapida(), i: 0, hechos: 0 };
    const total = RQ.cola.length, c = S.crit.find(x => x.id === RQ.cola[RQ.i]);
    if (!c) { modal('<div style="text-align:center;padding:20px"><div style="font-size:54px">🎉</div><h2>¡Terminó la ronda!</h2><p>Resolvió ' + RQ.hechos + ' puntos. Habilitación va en ' + (global().hab || 0) + ' %.</p><button class="btn" id="rqFin">Volver al tablero</button></div>', 520); $('rqFin').onclick = () => { tpCerrar(); pintar(); }; return; }
    const ev = S.ev.filter(e => e.ref === c.id), per = S.per.map(p => p.nombre);
    const B = (e, ico, t, col) => '<button class="rq-b" data-e="' + e + '" style="--c:' + col + '"><span>' + ico + '</span>' + t + '</button>';
    modal('<div class="rq"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><small class="muted">' + (ICO[c.grupo] || '📌') + ' ' + esc(c.grupo) + '</small><small class="muted">' + (RQ.i + 1) + ' de ' + total + '</small></div>' +
      '<div class="sq-bar" style="margin:6px 0 12px"><i style="width:' + Math.round((RQ.i) * 100 / Math.max(1, total)) + '%"></i></div>' +
      '<p style="font-size:12px;margin:0;color:#5b6f6a">' + esc(c.id) + ' · hoy está en <b>' + esc(String(c.estado).toLowerCase()) + '</b></p>' +
      '<h2 style="margin:4px 0 10px;font-size:19px;line-height:1.35">' + esc(c.criterio) + '</h2>' +
      (c.evidencia || c.nota ? '<div class="ev" style="background:#f4f8f7;border-radius:10px;padding:8px 10px;font-size:13px;margin-bottom:8px">💡 ' + enl([c.evidencia, c.nota].filter(Boolean).join(' · ')) + '</div>' : '') +
      (ev.length ? '<div class="ev" style="font-size:12px;margin-bottom:8px">📎 ' + ev.length + ' evidencia(s) cargada(s)</div>' : '') +
      '<p style="margin:6px 0;font-weight:600">¿Cómo estamos en esto?</p><div class="rq-g">' + B('CUMPLE', '✅', 'Cumple', '#13a37f') + B('PARCIAL', '🟡', 'A medias', '#e3a21a') + B('NO CUMPLE', '❌', 'No cumple', '#d64545') + B('NO APLICA', '➖', 'No aplica', '#5b6f6a') + '</div>' +
      '<div class="sq-row" style="grid-template-columns:1fr 140px"><select id="rqR" aria-label="Responsable"><option value="">Responsable…</option>' + per.map(n => '<option' + (n === c.responsable ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select><input type="date" id="rqF" value="' + esc(c.fecha_limite || '') + '" aria-label="Fecha para cumplirlo"></div>' +
      '<div class="sq-row" style="grid-template-columns:1fr auto"><input id="rqN" placeholder="Nota (qué falta o dónde está la evidencia)" value="' + esc(c.nota || '') + '"><label class="sq-up">📷 Foto o PDF<input type="file" id="rqA" accept="image/*,application/pdf" capture="environment" hidden></label></div>' +
      '<p id="rqM" aria-live="polite" style="font-size:13px;color:#b42318;min-height:16px;margin:6px 0"></p>' +
      '<div style="display:flex;justify-content:space-between;gap:8px"><button class="btn sec peq" id="rqAnt"' + (RQ.i ? '' : ' disabled') + '>⬅ Anterior</button><button class="btn sec peq" id="rqSal">Saltar ➡</button></div></div>', 620);
    const C = $('tpModalC'), sig = () => { RQ.i++; rapido(); };
    C.querySelectorAll('.rq-b').forEach(b => b.onclick = async () => {
      const e = b.dataset.e, r = $('rqR').value || null, f = $('rqF').value || null, n = $('rqN').value.trim() || null;
      if ((e === 'NO CUMPLE' || e === 'PARCIAL') && (!r || !f)) { $('rqM').textContent = 'Ponga responsable y fecha para cerrar esta brecha.'; return; }
      const cambio = { estado: e, responsable: r, fecha_limite: f, nota: n, revisado_en: new Date().toISOString(), revisado_por: YO.nombre }; cambio.actualizado = cambio.revisado_en;
      const { error } = await sb.from('q_criterios').update(cambio).eq('id', c.id); if (error) { $('rqM').textContent = 'No se guardó: ' + error.message; return; }
      Object.assign(c, cambio); RQ.hechos++;
      if ((e === 'NO CUMPLE' || e === 'PARCIAL') && !S.tar.some(t => t.ref === c.id && t.estado !== 'CUMPLIDA')) { const t = { titulo: 'Cerrar brecha ' + c.id + ': ' + String(c.criterio).slice(0, 140), responsable: r, fecha_limite: f, eje: c.grupo, origen: 'Llenar rápido', ref: c.id, por: YO.nombre }; const x = await sb.from('q_tareas').insert(t).select().single(); if (!x.error && x.data) S.tar.push(x.data); }
      toast('✓ ' + c.id + ' guardado'); sig(); });
    $('rqR').onchange = () => $('rqM').textContent = ''; $('rqF').onchange = () => $('rqM').textContent = '';
    $('rqA').onchange = async () => { const f = $('rqA').files[0]; if (f) { await subir(c.id, f); rapido(); } };
    $('rqSal').onclick = sig; $('rqAnt').onclick = () => { if (RQ.i) { RQ.i--; rapido(); } };
  }

  /* ---------- v292 · 🗓️ Plan del año: todo lo que toca, mes a mes ---------- */
  const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const iso = d => d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  const masDias = (y, m, d, n) => iso(new Date(y, m, d + n, 12));
  function planAnio(y) {
    const E = [], add = (f, ico, t, k, tipo) => { if (f && f.slice(0, 4) === String(y)) E.push({ f, ico, t, k, tipo }); };
    S.ob.forEach(o => { const r = o.regla || '', n = +((r.split(':')[1]) || o.plazo_dias || 0);
      if (/^TRIM2M/.test(r)) [0, 1, 2, 3].forEach(q => add(iso(new Date(y, q * 3 + 1, n, 12)), '📤', o.nombre + ' (trim. ' + (q ? q : 4) + ')', 'reportes', 'rep'));
      else if (/^TRIM/.test(r) || o.periodicidad === 'TRIMESTRAL') [0, 1, 2, 3].forEach(q => add(masDias(y, q * 3, 0, n), '📤', o.nombre + ' (trim. ' + (q ? q : 4) + ')', 'reportes', 'rep'));
      else if (/^MES/.test(r)) for (let m = 0; m < 12; m++) add(masDias(y, m, 0, n), '📤', o.nombre + ' (' + MESES[(m + 11) % 12].toLowerCase() + ')', 'reportes', 'rep');
      else if (/^ANUAL:\d{4}/.test(r)) add(y + '-' + r.slice(6, 8) + '-' + r.slice(8, 10), '📤', o.nombre, 'reportes', 'rep');
      else if (o.fecha_fija) add(String(o.fecha_fija).slice(0, 10), /HAB|AUTOEVAL/.test(o.id) ? '🏛' : '📤', o.nombre, 'reportes', 'rep'); });
    S.com.filter(c => c.activo !== false).forEach(c => { const p = Math.max(1, c.periodicidad_meses || 1); let f = c.proxima || (c.ultima ? mesesMas(c.ultima, p) : y + '-01-15'); if (f < y + '-01-01') f = y + '-01-' + (f.slice(8, 10) > '28' ? '28' : f.slice(8, 10)); for (let i = 0; i < 24 && f.slice(0, 4) <= String(y); i++) { add(f, '👥', 'Comité: ' + c.nombre, 'comites', 'com'); f = mesesMas(f, p); } });
    S.tar.filter(t => t.estado !== 'CUMPLIDA' && t.fecha_limite).forEach(t => add(t.fecha_limite, '✅', t.titulo, 'tareas', 'tar'));
    for (let m = 0; m < 12; m++) { add(iso(new Date(y, m, 1, 12)), '⭐', 'Encuesta de satisfacción del mes (meta: 30 encuestas)', 'enc', 'mes'); add(iso(new Date(y, m, 5, 12)), '📊', 'Medir indicadores del mes anterior', 'ind', 'mes'); add(iso(new Date(y, m, 10, 12)), '📱', 'Rondas de seguridad con QR en todas las áreas', 'rondas', 'mes'); }
    if (S.cfg.habilita_vence) add(S.cfg.habilita_vence, '🏛', 'Vence la habilitación: autoevaluación en el REPS antes de esta fecha', 'crit:Talento humano', 'rep');
    return E.sort((a, b) => a.f.localeCompare(b.f) || a.t.localeCompare(b.t));
  }
  function plan(y) {
    y = y || Math.max(+hoyISO().slice(0, 4), 2027); const E = planAnio(y), hoy = hoyISO();
    const col = { rep: '#2e6fbd', com: '#7a4fc0', tar: '#e3a21a', mes: '#13a37f' };
    modal('<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><h2 style="margin:0">🗓️ Plan de calidad ' + y + '</h2><div style="display:flex;gap:6px"><button class="btn sec peq" id="plA">⬅ ' + (y - 1) + '</button><button class="btn sec peq" id="plS">' + (y + 1) + ' ➡</button><button class="btn peq" id="plP">🖨️ Imprimir</button></div></div>' +
      '<p class="muted" style="margin:4px 0 8px">Todo lo que toca en el año: reportes con su fecha límite, comités, tareas y la rutina de cada mes. Toque un renglón para ir a llenarlo.</p>' +
      '<div class="sq-f" style="margin-bottom:4px">' + [['rep', '📤 Reportes y habilitación'], ['com', '👥 Comités'], ['tar', '✅ Tareas'], ['mes', '🔄 Rutina del mes']].map(x => '<span class="sq-pill" style="--c:' + col[x[0]] + '">' + x[1] + '</span>').join(' ') + '</div>' +
      '<div class="pl-g">' + MESES.map((M, m) => { const L = E.filter(e => +e.f.slice(5, 7) === m + 1); return '<div class="pl-m"><h3>' + M + ' <small>' + L.length + '</small></h3>' + (L.map(e => '<div class="pl-e' + (e.f < hoy ? ' pas' : '') + '" data-k="' + esc(e.k) + '" tabindex="0" role="button" style="--c:' + col[e.tipo] + '"><b>' + +e.f.slice(8, 10) + '</b><span>' + e.ico + ' ' + esc(e.t) + '</span></div>').join('') || '<p class="muted" style="font-size:12px">Nada programado.</p>') + '</div>'; }).join('') + '</div>', 980);
    const C = $('tpModalC'); $('plA').onclick = () => plan(y - 1); $('plS').onclick = () => plan(y + 1); $('plP').onclick = () => imprimirPlan(y, E);
    C.querySelectorAll('.pl-e').forEach(el => { const f = () => abrir(el.dataset.k); el.onclick = f; el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); f(); } }; });
  }
  function imprimirPlan(y, E) {
    const w = window.open('', '_blank'); if (!w) return toast('Permita las ventanas emergentes.');
    w.document.write('<html><head><meta charset="utf-8"><title>Plan de calidad ' + y + '</title><style>body{font-family:Arial,sans-serif;font-size:12px;color:#18322c;margin:24px}h1{font-size:20px;margin:0}h2{font-size:14px;margin:14px 0 4px;border-bottom:2px solid #13a37f}table{width:100%;border-collapse:collapse}td{padding:3px 6px;border-bottom:1px solid #e3ecea;vertical-align:top}td:first-child{width:40px;font-weight:bold}td:last-child{width:120px}@media print{h2{break-after:avoid}}</style></head><body><h1>Plan de calidad ' + y + ' · ' + esc(S.cfg.institucion) + '</h1><p>Generado el ' + fmt(hoyISO()) + ' desde el Sistema de calidad. Marque con ✓ al cumplir.</p>' +
      MESES.map((M, m) => { const L = E.filter(e => +e.f.slice(5, 7) === m + 1); return L.length ? '<h2>' + M + '</h2><table>' + L.map(e => '<tr><td>' + e.f.slice(8, 10) + '</td><td>' + e.ico + ' ' + esc(e.t) + '</td><td>☐ Hecho</td></tr>').join('') + '</table>' : ''; }).join('') + '</body></html>');
    w.document.close(); setTimeout(() => w.print(), 400);
  }
  function estaSemana() {
    const hoy = hoyISO(), fin = iso(new Date(new Date(hoy + 'T12:00:00').getTime() + 7 * 864e5)), y = +hoy.slice(0, 4);
    return planAnio(y).concat(fin.slice(0, 4) > hoy.slice(0, 4) ? planAnio(y + 1) : []).filter(e => e.f >= hoy && e.f <= fin && e.tipo !== 'mes').slice(0, 6);
  }

  /* ---------- v293 · Ruta de calidad · cajón ① Servicios habilitados (REPS frente a lo que prestamos) ---------- */
  const SRV_EST = { OK: ['#13a37f', 'Inscrito y se presta'], 'PRESTA SIN INSCRIBIR': ['#d64545', 'Se presta SIN estar inscrito'], 'INSCRITO SIN PRESTAR': ['#e3a21a', 'Inscrito pero no se presta'], 'POR VERIFICAR': ['#8a9a96', 'Por verificar'], BAJA: ['#9aa7a3', 'Dado de baja · no cuenta'] };
  const srvEst = x => (!x.en_reps && !x.se_presta && x.estado === 'OK') ? 'BAJA' : x.estado;
  function srvRes() {
    const L = (S.srv || []).filter(x => x.en_reps || x.se_presta), ins = L.filter(x => x.en_reps).length, pre = L.filter(x => x.se_presta).length, ok = L.filter(x => x.estado === 'OK').length,
      falta = L.filter(x => x.estado === 'PRESTA SIN INSCRIBIR').length, sobra = L.filter(x => x.estado === 'INSCRITO SIN PRESTAR').length, ver = L.filter(x => x.estado === 'POR VERIFICAR').length;
    if (S.srvR && L.length) { const K = L.map(srvChk); return { ins, pre, ok, falta, sobra, ver, pend: K.reduce((n, k) => n + k.pend.length, 0), p: Math.round(K.reduce((n, k) => n + k.p, 0) / L.length) }; } /* v300 · lista de chequeo por servicio */
    return { ins, pre, ok, falta, sobra, ver, pend: falta + sobra + ver, p: L.length ? Math.round(ok * 100 / L.length) : 0 };
  }
  function ruta() {
    const C = [['1', '①', 'Servicios habilitados', 'REPS frente a lo que prestamos', true], ['2', '②', 'Papeles de la empresa', 'Capacidad técnico-administrativa y financiera'], ['3', '③', 'Autoevaluación por servicio', 'Los 7 estándares en cada servicio'], ['4', '④', 'Plan de mejora', 'Lo que no cumple, con dueño y fecha'], ['5', '⑤', 'PAMEC, comités e indicadores', 'El mejoramiento continuo']];
    const sv = S.srv && S.srv.length ? srvRes() : null;
    return '<div class="sq-ruta"><h3>🧭 Ruta de calidad · paso a paso, como lo revisa el verificador</h3><div class="sq-rg">' + C.map(c => '<button data-ruta="' + c[0] + '" class="' + (c[4] ? 'on' : 'off') + '"><b>' + c[1] + ' ' + c[2] + '</b><small>' + c[3] + '</small>' + (c[4] && sv ? '<em style="background:' + (sv.falta ? '#d64545' : sv.sobra || sv.ver ? '#e3a21a' : '#13a37f') + '">' + sv.p + '% · ' + sv.pend + ' por resolver</em>' : c[4] ? '' : '<em style="background:#b8c6c2">próximamente</em>') + '</button>').join('') + '</div></div>';
  }
  /* v300 · Cajón ① por servicio: lista de chequeo (REPS, certificado, se presta, historias de muestra, profesional),
     evidencia = historias del servicio (360 + Manager), «Inscrito y se presta» con atenciones por año y certificado REPS.
     Base: rpc q_srv_resumen, q_srv_hc, q_srv_hc_abrir, q_srv_muestra, q_srv_regla (solo GERENCIA y CALIDAD). */
  const PESOS = { reps: 25, cert: 20, presta: 25, muestras: 20, prof: 10 }, MIN_MUESTRAS = 3;
  const sedeCod = x => String(x.sede || '').trim().slice(0, 2);
  const certsDe = x => S.ev.filter(v => v.ref === 'REPS' || v.ref === 'REPS-' + sedeCod(x));
  function srvChk(x) {
    const r = (S.srvR || {})[x.id] || {}, cs = certsDe(x), nm = r.muestras || 0, prof = (r.prof360 || []).concat(x.profesional ? [x.profesional] : []);
    const soloConst = cs.length && cs.every(v => /constancia/i.test(v.nombre || ''));
    const I = [
      { k: 'reps', t: 'En el REPS', v: x.en_reps ? (x.distintivo ? 1 : .5) : 0,
        p: !x.en_reps ? 'Inscribir el servicio en el REPS (novedad ante la Dirección Territorial de Salud de Caldas).' : !x.distintivo ? 'Todavía no aparece en la consulta pública del REPS (sin distintivo): confirmar con la DTSC que la novedad quedó aprobada y anotar el distintivo.' : '' },
      { k: 'cert', t: 'Certificado REPS', v: cs.length ? 1 : 0, p: cs.length ? '' : 'Subir el certificado o constancia del REPS de la sede ' + (sedeCod(x) || '') + '.' , tip: soloConst ? 'Hay constancia de la consulta pública; si tiene el certificado oficial (con usuario REPS), súbalo también.' : '' },
      { k: 'presta', t: 'Se presta', v: x.se_presta && (x.atenciones_6m || 0) > 0 ? 1 : x.se_presta ? .5 : 0, p: !x.se_presta ? 'Confirmar que el servicio se presta (o tramitar la novedad de cierre).' : !(x.atenciones_6m > 0) ? 'No hay atenciones en los últimos 6 meses: dejar la justificación (jornadas) y la agenda de la próxima jornada.' : '' },
      { k: 'muestras', t: 'Historias de muestra', v: Math.min(1, nm / MIN_MUESTRAS), p: nm >= MIN_MUESTRAS ? '' : 'Marcar ' + (MIN_MUESTRAS - nm) + ' historia(s) más como muestra para la visita (📂 Evidencia → ⭐).' },
      { k: 'prof', t: 'Profesional registrado', v: prof.length ? 1 : 0, p: prof.length ? '' : 'Registrar en el 360 al profesional que presta el servicio (gerencia → Historias clínicas → 👨‍⚕️ Registrar médico) con su contrato y soportes.' }];
    const p = Math.round(I.reduce((s, i) => s + i.v * PESOS[i.k], 0));
    return { I, p, prof, nm, cs, pend: I.filter(i => i.p).map(i => i.p).concat(x.pendiente ? [x.pendiente] : []) };
  }
  function servicios() {
    const L = S.srv || [], R = srvRes(), ord = { 'PRESTA SIN INSCRIBIR': 0, 'INSCRITO SIN PRESTAR': 1, 'POR VERIFICAR': 2, OK: 3 };
    const V = L.slice().sort((a, b) => (ord[srvEst(a)] ?? 9) - (ord[srvEst(b)] ?? 9) || (a.orden || 0) - (b.orden || 0));
    const met = (n, t, c) => '<div class="sv-m" style="--c:' + c + '"><b>' + n + '</b><small>' + t + '</small></div>';
    const acc = ['Nada', 'Inscribir en el REPS', 'Dar de baja (novedad de cierre)', 'Justificar (se presta por jornadas)', 'Confirmar si se presta', 'Dejar de prestarlo'];
    modal('<h2 style="margin:0">① Servicios habilitados · REPS frente a lo que prestamos</h2><p class="muted" style="margin:4px 0 10px">Es lo primero que revisa el verificador: que lo que la clínica presta esté inscrito en el REPS, que lo inscrito se preste de verdad y que haya historias que lo demuestren. Cada servicio tiene su lista de chequeo y su porcentaje.</p>' +
      '<div class="sv-g">' + met(R.ins, 'inscritos en el REPS', '#2e6fbd') + met(R.pre, 'se prestan hoy', '#5b6f6a') + met(R.p + '%', 'lista de chequeo', '#13a37f') + met(R.falta, 'se prestan sin inscribir', '#d64545') + met(R.sobra, 'inscritos sin prestar', '#e3a21a') + met(R.pend, 'pendientes', '#8a9a96') + '</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0;align-items:center"><button class="btn sec peq" id="svCertG">📄 Certificado de habilitación (REPS)</button><a class="btn sec peq" href="https://prestadores.minsalud.gov.co/habilitacion/consultas/serviciossedes_reps.aspx?tbhabi_codigo_habilitacion=' + esc(S.cfg.codigo_reps || '1704202639') + '" target="_blank" rel="noopener">🔎 Consulta pública REPS ↗</a><span class="muted" style="font-size:12px">Código de prestador ' + esc(S.cfg.codigo_reps || '1704202639') + '</span></div>' +
      V.map(x => { const e = SRV_EST[srvEst(x)] || SRV_EST['POR VERIFICAR'], ev = S.ev.filter(v => v.ref === 'SRV' + x.id), K = srvChk(x), cs = K.cs, baja = srvEst(x) === 'BAJA', cc = K.p >= 85 ? '#13a37f' : K.p >= 60 ? '#e3a21a' : '#d64545';
        return '<div class="sq-it" style="--c:' + e[0] + '" data-sv="' + x.id + '"><p><button class="sq-pill" data-regla style="--c:' + e[0] + ';border:0;cursor:pointer" title="Ver por qué está en regla">' + esc(e[1]) + ' ›</button> <b>' + esc(x.codigo_reps || '') + ' · ' + esc(x.servicio) + '</b> <span class="muted" style="font-size:12px">' + esc(x.sede || '') + (x.distintivo ? ' · ' + esc(x.distintivo) : '') + '</span></p>' +
          (baja ? '' : '<div style="display:flex;gap:8px;align-items:center;margin:2px 0 4px"><div class="sq-bar" style="flex:1"><i style="width:' + K.p + '%;background:' + cc + '"></i></div><b style="color:' + cc + ';min-width:44px;text-align:right">' + K.p + '%</b></div>' +
          '<div class="ev" style="max-height:none">' + K.I.map(i => (i.v >= 1 ? '✅' : i.v > 0 ? '🟡' : '⬜') + ' ' + esc(i.t)).join(' · ') + (K.prof.length ? '<br>👩‍⚕️ ' + esc(K.prof.join(', ')) : '') + ' · ' + (x.atenciones_6m || 0) + ' atenciones en 6 meses' +
          (K.pend.length ? '<br><b>Pendiente:</b> ' + K.pend.map(esc).join(' · ') : '<br><b style="color:#0f6f5c">Listo para la visita.</b>') + (K.I[1].tip ? '<br><span class="muted">' + esc(K.I[1].tip) + '</span>' : '') + (x.nota ? '<br><span class="muted">' + esc(x.nota) + '</span>' : '') + (x.accion ? '<br><b>Qué hacer:</b> ' + esc(x.accion) : '') + '</div>') +
          (String(x.codigo_reps) === '749' && window.citCalidadHTML ? '<div class="ev" id="svCit">🔬 Cargando la evidencia de citologías…</div>' : '') +
          (ev.length ? '<div class="ev">📎 ' + ev.map(v => '<a href="#" data-ver="' + esc(v.ruta || v.url || '') + '">' + esc(v.nombre || 'evidencia') + '</a>').join(' · ') + '</div>' : '') +
          (baja ? '' : '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px"><button class="btn peq" data-evid>📂 Evidencia: historias de este servicio' + (K.nm ? ' · ⭐ ' + K.nm : '') + '</button><button class="btn sec peq" data-cert>📄 Certificado de habilitación' + (cs.length ? ' ✓' : '') + '</button><button class="btn sec peq" data-regla>📊 Inscrito y se presta</button></div>') +
          (puede() ? '<details style="margin-top:6px"><summary class="muted" style="font-size:12px;cursor:pointer">✏️ Estado, acción, profesional y pendiente</summary><div class="sq-es" style="margin-top:6px">' + Object.keys(SRV_EST).filter(k => k !== 'BAJA').map(k => '<button data-se="' + k + '" class="' + (x.estado === k ? 'on' : '') + '" style="' + (x.estado === k ? 'background:' + SRV_EST[k][0] + ';color:#fff' : '') + '">' + esc(SRV_EST[k][1]) + '</button>').join('') + '</div>' +
            '<div class="sq-row" style="grid-template-columns:1fr 1fr 130px auto"><select data-c="accion" aria-label="Acción"><option value="">Acción…</option>' + acc.map(a => '<option' + (a === x.accion ? ' selected' : '') + '>' + a + '</option>').join('') + (x.accion && acc.indexOf(x.accion) < 0 ? '<option selected>' + esc(x.accion) + '</option>' : '') + '</select>' +
            '<select data-c="responsable" aria-label="Responsable"><option value="">Responsable…</option>' + S.per.map(p => '<option' + (p.nombre === x.responsable ? ' selected' : '') + '>' + esc(p.nombre) + '</option>').join('') + '</select><input type="date" data-c="fecha_limite" value="' + esc(x.fecha_limite || '') + '" aria-label="Fecha límite"><label class="sq-up">📷 Evidencia<input type="file" accept="image/*,application/pdf" capture="environment" hidden></label></div>' +
            '<div class="sq-row" style="grid-template-columns:1fr 1fr 150px"><input data-c="profesional" value="' + esc(x.profesional || '') + '" placeholder="Profesional que lo presta (si no está en el 360)" aria-label="Profesional"><input data-c="pendiente" value="' + esc(x.pendiente || '') + '" placeholder="Pendiente concreto (p. ej. próxima jornada)" aria-label="Pendiente"><input type="date" data-c="fecha_inscripcion" value="' + esc(x.fecha_inscripcion || '') + '" title="Fecha de inscripción en el REPS" aria-label="Fecha de inscripción en el REPS"></div></details>' : '') + '</div>'; }).join(''), 900);
    const C = $('tpModalC'); /* v298 · servicio 749: evidencia de citologías del 360 (muestras, resultados, oportunidad, % inadecuadas) */
    if ($('svCit')) window.citCalidadHTML().then(h => { if ($('svCit')) $('svCit').innerHTML = h; });
    if ($('svCertG')) $('svCertG').onclick = () => srvCert(null);
    C.querySelectorAll('[data-ver]').forEach(a => a.onclick = ev => { ev.preventDefault(); verEvid(a.dataset.ver); });
    C.querySelectorAll('[data-sv]').forEach(it => { const id = +it.dataset.sv, x = S.srv.find(s => s.id === id);
      it.querySelectorAll('[data-se]').forEach(b => b.onclick = () => guardarSrv(id, { estado: b.dataset.se }, true));
      it.querySelectorAll('[data-c]').forEach(inp => inp.onchange = () => guardarSrv(id, { [inp.dataset.c]: inp.value.trim() || null }, ['profesional', 'pendiente', 'fecha_inscripcion'].indexOf(inp.dataset.c) >= 0));
      const f = it.querySelector('input[type=file]'); if (f) f.onchange = async () => { if (f.files[0]) { await subir('SRV' + id, f.files[0]); servicios(); } };
      it.querySelectorAll('[data-regla]').forEach(b => b.onclick = () => srvRegla(x));
      const be = it.querySelector('[data-evid]'); if (be) be.onclick = () => srvEvid(x);
      const bc = it.querySelector('[data-cert]'); if (bc) bc.onclick = () => srvCert(x);
    });
  }
  const volverSrv = '<button class="btn sec peq" id="svVolver">← Volver a servicios</button>';
  const fmtN = n => Number(n || 0).toLocaleString('es-CO');
  /* 📄 Certificado de habilitación: el del REPS se guarda una vez (ref REPS, o REPS-01 / REPS-02 por sede) y sale en todos los servicios */
  function srvCert(x) {
    const L = x ? certsDe(x) : S.ev.filter(v => /^REPS/.test(v.ref || ''));
    modal('<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap"><h2 style="margin:0">📄 Certificado de habilitación · REPS</h2>' + volverSrv + '</div>' +
      '<p class="muted">Prestador ' + esc(S.cfg.codigo_reps || '1704202639') + (x ? ' · sede ' + esc(x.sede || '') + ' · ' + esc(x.codigo_reps + ' ' + x.servicio) + (x.distintivo ? ' · distintivo ' + esc(x.distintivo) : '') + (x.fecha_inscripcion ? ' · inscrito el ' + fmt(x.fecha_inscripcion) : '') : '') + '. Se guarda una sola vez y aparece en todos los servicios de la sede.</p>' +
      (L.length ? L.map(v => '<div class="sq-it" style="--c:#13a37f"><p style="margin:0">📄 <a href="#" data-ver="' + esc(v.ruta || v.url || '') + '"><b>' + esc(v.nombre || 'Certificado') + '</b></a> <span class="muted" style="font-size:12px">· ' + esc(v.ref) + ' · ' + fmt(v.creado) + (v.por ? ' · ' + esc(v.por) : '') + '</span></p></div>').join('') : '<div class="aviso nar">Todavía no hay certificado guardado.</div>') +
      '<p class="muted" style="font-size:12px">El certificado oficial y los distintivos se descargan con el usuario del prestador en el REPS (prestadores.minsalud.gov.co → Ingresar). La consulta pública sirve como constancia.</p>' +
      (puede() ? '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><label class="sq-up">⬆️ Subir certificado (todas las sedes)<input type="file" data-r="REPS" accept="application/pdf,image/*" hidden></label>' + (x && sedeCod(x) ? '<label class="sq-up">⬆️ Subir certificado solo de la sede ' + esc(sedeCod(x)) + '<input type="file" data-r="REPS-' + esc(sedeCod(x)) + '" accept="application/pdf,image/*" hidden></label>' : '') + '</div>' : ''), 720);
    const C = $('tpModalC'); $('svVolver').onclick = servicios;
    C.querySelectorAll('[data-ver]').forEach(a => a.onclick = ev => { ev.preventDefault(); verEvid(a.dataset.ver); });
    C.querySelectorAll('input[type=file][data-r]').forEach(f => f.onchange = async () => { if (f.files[0]) { await subir(f.dataset.r, f.files[0]); srvCert(x); } });
  }
  /* 📊 Inscrito y se presta: por qué está en regla */
  async function srvRegla(x) {
    modal('<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap"><h2 style="margin:0">📊 ' + esc(x.codigo_reps + ' · ' + x.servicio) + '</h2>' + volverSrv + '</div><p class="muted" id="svRg">Contando atenciones en Manager y en el 360…</p>', 720);
    $('svVolver').onclick = servicios;
    const { data: d, error } = await sb.rpc('q_srv_regla', { p_srv: x.id }); if (!$('svRg')) return;
    if (error) return $('svRg').outerHTML = '<div class="aviso nar">No se pudo consultar: ' + esc(error.message) + '</div>';
    const K = srvChk(x), anios = [...new Set(Object.keys(d.manager || {}).concat(Object.keys(d.n360 || {})))].map(Number).filter(y => y >= 2019).sort((a, b) => b - a), cs = K.cs;
    const tot = y => (d.manager[y] || 0) + (d.n360[y] || 0), mx = Math.max(1, ...anios.map(tot));
    $('svRg').outerHTML = '<div class="sv-g" style="grid-template-columns:repeat(4,minmax(0,1fr))">' +
      '<div class="sv-m" style="--c:' + (x.en_reps ? '#13a37f' : '#d64545') + '"><b>' + (x.en_reps ? '✓' : '✗') + '</b><small>' + (x.en_reps ? 'Inscrito en el REPS' : 'No inscrito') + (x.distintivo ? '<br>' + esc(x.distintivo) : x.en_reps ? '<br>sin distintivo aún' : '') + (x.fecha_inscripcion ? '<br>desde ' + fmt(x.fecha_inscripcion) : '') + '</small></div>' +
      '<div class="sv-m" style="--c:#2e6fbd"><b>' + fmtN((d.m6 || 0) + (d.n6 || 0)) + '</b><small>atenciones en 6 meses<br>Manager ' + fmtN(d.m6) + ' · 360 ' + fmtN(d.n6) + '</small></div>' +
      '<div class="sv-m" style="--c:#5b6f6a"><b style="font-size:16px">' + (d.ultima ? fmt(d.ultima) : '—') + '</b><small>última atención</small></div>' +
      '<div class="sv-m" style="--c:' + (cs.length ? '#13a37f' : '#e3a21a') + '"><b>' + (cs.length ? '✓' : '—') + '</b><small>certificado REPS</small></div></div>' +
      '<h3 style="margin:12px 0 4px;font-size:15px">Atenciones por año</h3>' + (anios.length ? '<table style="width:100%"><tr><th style="text-align:left">Año</th><th>Manager</th><th>360</th><th>Total</th><th style="width:40%"></th></tr>' + anios.map(y => '<tr><td>' + y + '</td><td style="text-align:center">' + fmtN(d.manager[y]) + '</td><td style="text-align:center">' + fmtN(d.n360[y]) + '</td><td style="text-align:center"><b>' + fmtN(tot(y)) + '</b></td><td><div class="sq-bar"><i style="width:' + Math.round(tot(y) * 100 / mx) + '%"></i></div></td></tr>').join('') + '</table>' : '<p class="muted">No hay atenciones registradas para este servicio.</p>') +
      '<h3 style="margin:12px 0 4px;font-size:15px">Quién lo presta</h3><p style="margin:0">' + (K.prof.length ? '👩‍⚕️ <b>' + esc(K.prof.join(', ')) + '</b> (registrado en el 360)' : '<span style="color:#b03a2e">Nadie registrado en el 360 para este servicio.</span>') + ((d.profmgr || []).length ? '<br><span class="muted">En Manager (último año): ' + esc(d.profmgr.join(', ')) + '</span>' : '') + '</p>' +
      '<p class="muted" style="font-size:12px;margin-top:10px">Manager: facturas de consulta del servicio (copia al 19 dic 2026). 360: citas atendidas y atenciones registradas. ' + esc(x.nota || '') + '</p>';
  }
  /* 📂 Evidencia: historias de este servicio (360 + Manager), de la más reciente a la más antigua */
  const EV = {};
  async function srvEvid(x, op) {
    const o = EV[x.id] = Object.assign(EV[x.id] || { anio: '', mes: '', q: '', solo: false }, op || {});
    const mes = ['', 'ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    if (!$('svEvL') || $('svEvL').dataset.id !== String(x.id)) {
      modal('<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap"><h2 style="margin:0">📂 Evidencia · ' + esc(x.codigo_reps + ' ' + x.servicio) + '</h2>' + volverSrv + '</div>' +
        '<p class="muted" style="margin:4px 0 8px">Historias clínicas y registros del servicio, del 360 y de Manager. Toque una para abrirla en lectura y marque con ⭐ las que va a mostrar el día de la visita (mínimo ' + MIN_MUESTRAS + ').</p>' +
        '<div class="sq-f" id="svEvF"></div><div style="display:grid;grid-template-columns:1fr 110px 100px;gap:6px;margin-bottom:8px"><input id="svEvQ" placeholder="Buscar paciente, documento o profesional" value="' + esc(o.q) + '"><select id="svEvA" aria-label="Año"></select><select id="svEvM" aria-label="Mes"><option value="">Mes</option>' + mes.slice(1).map((m, i) => '<option value="' + (i + 1) + '">' + m + '</option>').join('') + '</select></div><div id="svEvL" data-id="' + x.id + '"><p class="muted">Buscando historias…</p></div>', 900);
      $('svVolver').onclick = () => sb.rpc('q_srv_resumen').then(r => { if (r && r.data) S.srvR = r.data; servicios(); pintar(); }, servicios);
      let t; $('svEvQ').oninput = () => { clearTimeout(t); t = setTimeout(() => srvEvid(x, { q: $('svEvQ').value.trim() }), 400); };
      $('svEvA').onchange = () => srvEvid(x, { anio: $('svEvA').value, mes: $('svEvA').value ? o.mes : '' }); $('svEvM').onchange = () => srvEvid(x, { mes: $('svEvM').value });
    } else $('svEvL').innerHTML = '<p class="muted">Buscando…</p>';
    $('svEvM').value = o.mes; $('svEvM').disabled = !o.anio;
    const { data: d, error } = await sb.rpc('q_srv_hc', { p_srv: x.id, p_anio: o.anio ? +o.anio : null, p_mes: o.anio && o.mes ? +o.mes : null, p_q: o.q || null, p_lim: 300 });
    const B = $('svEvL'); if (!B || B.dataset.id !== String(x.id)) return;
    if (error) return B.innerHTML = '<div class="aviso nar">No se pudieron traer las historias: ' + esc(error.message) + '</div>';
    const an = Object.keys(d.anios || {}).sort((a, b) => b - a);
    $('svEvA').innerHTML = '<option value="">Todos los años</option>' + an.map(y => '<option value="' + y + '"' + (String(o.anio) === y ? ' selected' : '') + '>' + y + ' (' + fmtN(d.anios[y]) + ')</option>').join('');
    $('svEvF').innerHTML = '<button class="' + (o.solo ? '' : 'on') + '" data-solo="0">Todas · ' + fmtN(d.total) + '</button><button class="' + (o.solo ? 'on' : '') + '" data-solo="1">⭐ Muestras para la visita · ' + (d.muestras || []).length + '</button>' + Object.keys(d.fuentes || {}).map(f => '<span class="muted" style="font-size:12px;align-self:center">' + esc(f) + ': ' + fmtN(d.fuentes[f]) + '</span>').join(' ');
    $('svEvF').querySelectorAll('[data-solo]').forEach(b => b.onclick = () => srvEvid(x, { solo: b.dataset.solo === '1' }));
    const L = o.solo ? (d.muestras || []).map(m => ({ f: m.fuente, id: m.ref_id, fecha: m.fecha, tipo: m.tipo, prof: m.profesional, ini: (m.paciente || '').split(/\s+/).filter(Boolean).map(w => w[0]).join('').toUpperCase(), doc: m.documento ? '•••' + String(m.documento).slice(-3) : '', muestra: true })) : d.items || [];
    B.innerHTML = (L.length ? (o.solo ? '' : '<p class="muted" style="font-size:12px;margin:0 0 4px">' + (d.filtradas > L.length ? 'Las ' + L.length + ' más recientes de ' + fmtN(d.filtradas) + '. Use año, mes o búsqueda para afinar.' : fmtN(d.filtradas) + ' registro(s).') + '</p>') +
      L.map((h, i) => '<div class="sq-it" style="--c:' + (h.f === '360' ? '#13a37f' : '#2e6fbd') + ';display:flex;gap:8px;align-items:center;padding:6px 10px"><div style="flex:1;cursor:pointer" data-ab="' + i + '"><b>' + fmt(h.fecha) + '</b> · ' + esc(h.ini || '—') + ' <span class="muted">' + esc(h.doc || '') + '</span> · ' + esc(h.tipo || '') + '<br><span class="muted" style="font-size:12px">' + esc(h.prof || '') + ' · <span class="sq-pill" style="--c:' + (h.f === '360' ? '#13a37f' : '#2e6fbd') + '">' + esc(h.f) + '</span></span></div>' +
        (puede() ? '<button class="btn ' + (h.muestra ? '' : 'sec ') + 'peq" data-mu="' + i + '" title="' + (h.muestra ? 'Quitar de las muestras' : 'Marcar como muestra para la visita') + '">' + (h.muestra ? '⭐ Muestra' : '☆ Marcar') + '</button>' : '') + '</div>').join('') :
      '<p class="muted">' + (o.solo ? 'Todavía no hay historias marcadas como muestra.' : 'No hay historias de este servicio con esos filtros.' + (d.total ? '' : ' A medida que se atienda en el 360, las historias firmadas aparecen aquí solas.')) + '</p>');
    B.querySelectorAll('[data-ab]').forEach(el => el.onclick = () => srvAbrir(x, L[+el.dataset.ab]));
    B.querySelectorAll('[data-mu]').forEach(b => b.onclick = async () => { const h = L[+b.dataset.mu]; b.disabled = true;
      const { error: e2 } = await sb.rpc('q_srv_muestra', { p_srv: x.id, p_ref: h.id, p_marcar: !h.muestra }); if (e2) { b.disabled = false; return toast('No se guardó: ' + e2.message); }
      const r = (S.srvR = S.srvR || {})[x.id] = (S.srvR || {})[x.id] || { muestras: 0, prof360: [] }; r.muestras = Math.max(0, (r.muestras || 0) + (h.muestra ? -1 : 1));
      toast(h.muestra ? 'Quitada de las muestras' : '⭐ Marcada como muestra para la visita'); srvEvid(x); });
  }
  async function srvAbrir(x, h) {
    const w = h.id.indexOf('HC') === 0 ? window.open('', '_blank') : null;
    toast('Abriendo…');
    const { data: d, error } = await sb.rpc('q_srv_hc_abrir', { p_srv: x.id, p_ref: h.id });
    if (error) { if (w) w.close(); return toast('No se pudo abrir: ' + error.message, 6000); }
    if (d.historia && window.hcImprimirEn && w) return window.hcImprimirEn(d.historia, 'hc', w);
    if (w) w.close();
    if (d.historia && !d.secciones) { const c = d.historia.contenido || {}; d.secciones = Object.keys(c).filter(k => typeof c[k] === 'string' && c[k].trim()).map(k => [k.replace(/_/g, ' '), c[k]]); }
    let pdf = '';
    if (d.ruta) { const r = await sb.storage.from(d.bucket || 'resultados').createSignedUrl(d.ruta, 3600).then(z => z, () => ({})); if (r && r.data) pdf = r.data.signedUrl; }
    const par = t => esc(String(t || '')).replace(/\n/g, '<br>');
    modal('<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap"><h2 style="margin:0">' + esc(d.tipo || 'Historia') + '</h2><span style="display:flex;gap:6px"><button class="btn sec peq" id="svImp">🖨️ Imprimir</button><button class="btn sec peq" id="svAtras">← Volver a la lista</button></span></div>' +
      '<div id="svHoja"><p style="margin:6px 0"><b>' + esc(d.paciente || '') + '</b> · ' + esc(d.documento || '') + '<br><span class="muted">' + fmt(d.fecha) + ' · ' + esc(d.profesional || '') + ' · ' + esc(x.codigo_reps + ' ' + x.servicio) + ' · fuente: ' + esc(d.fuente) + (d.fuente === 'Manager' ? ' (sistema anterior, solo lectura)' : '') + '</span></p>' +
      (pdf ? '<p><a class="btn peq" href="' + esc(pdf) + '" target="_blank" rel="noopener">📄 Ver el PDF del resultado</a></p>' : '') +
      ((d.secciones || []).length ? d.secciones.map(s => '<div style="margin-top:8px"><b style="color:#0f6f5c">' + esc(s[0] || '') + '</b><br>' + par(s[1]) + '</div>').join('') : '<p class="muted">Este registro no tiene texto para mostrar.</p>') + '</div>', 820);
    $('svAtras').onclick = () => srvEvid(x);
    $('svImp').onclick = () => { const v = window.open('', '_blank'); if (!v) return toast('Permita las ventanas emergentes.'); v.document.write('<html><head><meta charset="utf-8"><title>' + esc(d.tipo || 'Historia') + '</title><style>body{font:13px Arial;margin:24px;color:#18322c}b{color:#0f6f5c}</style></head><body><h2>AMI SALUD I.P.S. S.A.S. · ' + esc(d.tipo || '') + '</h2>' + $('svHoja').innerHTML + '</body></html>'); v.document.close(); setTimeout(() => v.print(), 400); };
  }
  async function guardarSrv(id, cambio, repintar) {
    cambio.revisado_en = new Date().toISOString(); cambio.revisado_por = YO.nombre;
    const x = S.srv.find(s => s.id === id) || {};
    if (cambio.estado) { cambio.se_presta = cambio.estado === 'OK' || cambio.estado === 'PRESTA SIN INSCRIBIR' ? true : cambio.estado === 'INSCRITO SIN PRESTAR' ? false : x.se_presta; cambio.en_reps = cambio.estado === 'OK' || cambio.estado === 'INSCRITO SIN PRESTAR' ? true : cambio.estado === 'PRESTA SIN INSCRIBIR' ? false : x.en_reps; }
    const { error } = await sb.from('q_servicios').update(cambio).eq('id', id); if (error) return toast('No se guardó: ' + error.message);
    Object.assign(x, cambio);
    const ref = 'SRV' + (x.codigo_reps || x.id), malo = ['PRESTA SIN INSCRIBIR', 'INSCRITO SIN PRESTAR', 'POR VERIFICAR'].indexOf(x.estado) >= 0, abierta = S.tar.find(t => t.ref === ref && t.estado !== 'CUMPLIDA');
    if (malo && !abierta) { const r = await sb.from('q_tareas').insert({ titulo: 'Servicio ' + (x.codigo_reps || '') + ' ' + x.servicio + ': ' + (x.accion || SRV_EST[x.estado][1]), responsable: x.responsable || null, fecha_limite: x.fecha_limite || null, eje: 'Servicios habilitados (REPS)', origen: 'Cajón 1 · REPS', ref, por: YO.nombre }).select().single(); if (!r.error && r.data) S.tar.push(r.data); }
    else if (abierta && (cambio.responsable !== undefined || cambio.fecha_limite !== undefined)) { const c2 = {}; if (cambio.responsable !== undefined) c2.responsable = cambio.responsable; if (cambio.fecha_limite !== undefined) c2.fecha_limite = cambio.fecha_limite; await sb.from('q_tareas').update(c2).eq('id', abierta.id); Object.assign(abierta, c2); }
    else if (!malo && abierta) { await sb.from('q_tareas').update({ estado: 'CUMPLIDA', hecha_en: new Date().toISOString(), evidencia: 'Servicio en regla (' + YO.nombre + ')' }).eq('id', abierta.id); abierta.estado = 'CUMPLIDA'; }
    toast('✓ Guardado'); if (repintar) servicios(); pintar();
  }
  /* v292 · tablero del día para el rol CALIDAD (pantalla de inicio): solo calidad, nada de caja ni facturación */
  window.scResumen = async function () { await cargar(); return { G: global(), T: tiles(), M: mision(), W: estaSemana(), pend: colaRapida().length, cfg: S.cfg }; };
  window.scAbrir = function (k) { const go = () => { try { if (k === 'rapido') return rapido(true); if (k === 'plan') return plan(); if (k) abrir(k); } catch (e) {} }; if (typeof irA === 'function') irA('scal'); setTimeout(go, 900); };
  window.scEntrar = async function () {
    const s = $('t-scal'); if (!s) return;
    if (!s.dataset.css) { document.head.insertAdjacentHTML('beforeend', '<style>' + CSS + '</style>'); s.dataset.css = '1'; }
    s.innerHTML = '<p class="muted" style="padding:20px">Cargando el sistema de calidad…</p>';
    try { await cargar(); pintar(); } catch (e) { s.innerHTML = '<div class="aviso nar">No se pudo cargar el sistema de calidad: ' + esc(e.message || e) + '</div>'; }
  };
  /* QR de ronda: ?ronda=CODIGO abre la lista de chequeo apenas la persona inicie sesión */
  const codigo = new URLSearchParams(location.search).get('ronda');
  if (codigo) { let n = 0; const t = setInterval(async () => { n++; if (n > 600) return clearInterval(t); if (typeof YO !== 'undefined' && YO && YO.rol && YO.rol !== 'PENDIENTE') { clearInterval(t); try { await cargar(); } catch (e) {} if (!document.querySelector('.sq-css')) document.head.insertAdjacentHTML('beforeend', '<style class="sq-css">' + CSS + '</style>'); hacerRonda(codigo); try { history.replaceState(null, '', location.pathname); } catch (e) {} } }, 1000); }
})();
