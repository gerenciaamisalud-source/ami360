/* AMI SALUD 360 Nube · SISTEMA DE CALIDAD EN CUADRITOS (v290 · 22 dic 2026; v292: ⚡ Llenar rápido, 🗓️ Plan del año y «lo que vence en 7 días»; v301: 🧾 Visita de habilitación en 5 cuadros y ② Papeles de la empresa)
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
.sq .vi-box{background:#fff;border:2px solid #0f6f5c33;border-radius:20px;padding:12px 14px;margin-bottom:12px}.sq .vi-h{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}.sq .vi-h h3{margin:0 0 4px;font-size:19px;color:#0f6f5c}
.vi-g{display:grid;grid-template-columns:1fr;gap:8px}.vi-c{width:100%;display:flex;align-items:center;gap:12px;background:#fff;border:1px solid #e3ecea;border-left:8px solid var(--c);border-radius:16px;padding:14px;text-align:left;cursor:pointer;font:inherit;color:#18322c}.vi-c:hover,.vi-c:focus{box-shadow:0 6px 18px #0002;outline:none}
.vi-c .vi-n{font-size:28px;line-height:1;min-width:34px;text-align:center}.vi-c .vi-t{flex:1;display:flex;flex-direction:column;gap:2px}.vi-c .vi-t b{font-size:18px}.vi-c .vi-t small{font-size:13px;color:#5b6f6a}.vi-c .vi-p{font-size:26px;font-weight:800;color:var(--c);min-width:70px;text-align:right}
.vi-c.verde,.vi-tot.verde{--c:#13a37f}.vi-c.amar,.vi-tot.amar{--c:#e3a21a}.vi-c.rojo,.vi-tot.rojo{--c:#d64545}.vi-c.gris,.vi-tot.gris{--c:#b8c6c2}
.vi-tot{display:flex;align-items:center;gap:14px;border-radius:16px;background:var(--c);color:#fff;padding:12px 16px;margin-bottom:10px}.vi-tot b{font-size:38px}.vi-tot span{font-size:16px;font-weight:600}.vi-tot small{font-weight:400;opacity:.9}
.sqm .dc-g{margin:14px 0 4px;font-size:14px;text-transform:uppercase;letter-spacing:.04em;color:#0f6f5c}.sqm .dc-r{border:1px solid #e3ecea;border-left:6px solid var(--c);border-radius:12px;padding:10px 12px;margin:6px 0;background:#fff}
.sqm .dc-l{display:flex;align-items:center;gap:10px}.sqm .dc-s{width:16px;height:16px;border-radius:50%;background:var(--c);flex:0 0 16px}.sqm .dc-n{flex:1;display:flex;flex-direction:column;gap:3px}.sqm .dc-n b{font-size:16px;color:#18322c}.sqm .dc-n small{font-size:13px;color:#5b6f6a}
.sqm .dc-ab{font-size:16px;font-weight:700;padding:10px 18px;border-radius:12px;white-space:nowrap}.sqm .dc-falta{font-weight:700;color:#d64545;font-size:15px;padding:0 6px}.sqm .dc-nota{font-size:12.5px;color:#4a5f5a;margin:6px 0 0 26px}.sqm .dc-ed{margin:6px 0 0 26px}.sqm .dc-ed summary{font-size:12px;color:#5b6f6a;cursor:pointer}
@media(max-width:700px){.vi-c .vi-t b{font-size:17px}.vi-c .vi-p{font-size:22px;min-width:56px}.sqm .dc-n b{font-size:15px}.sqm .sv-g{grid-template-columns:repeat(2,minmax(0,1fr))!important}}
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
    try { const r = await sb.from('q_documentos').select('*').order('orden'); S.doc = (r && !r.error && r.data) || []; } catch (e) { S.doc = []; } /* v301 · cajón ② */
    try { const r = await sb.from('q_auditorias_hc').select('id,creado,anio,tamano,universo,estado,pct_global').order('creado', { ascending: false }).limit(5); S.aud = (r && !r.error && r.data) || []; } catch (e) { S.aud = []; } /* v308 · auditoría de HC */
    S.listo = true;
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
    const V = cinco(); /* v301 · el puntaje es el promedio de los 5 cuadros de la visita */
    return { total: V.g == null ? Math.round((hab || 0) * (sv == null ? .4 : .3) + (sv || 0) * (sv == null ? 0 : .1) + (prog || 0) * .2 + pa * .1 + com * .1 + rep * .1 + im * .1) : V.g, hab, prog, srv: sv, V };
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
    const s = $('t-scal'); s.classList.add('sq'); const yy = window.scrollY;
    if (INICIO_SIMPLE && !VISTA_VIEJA) { simCss(); s.innerHTML = '<h2 class="sim-tit">🏅 Calidad · ' + esc(S.cfg.institucion) + '</h2><div data-scsim="1"></div>'; simPintarTodo(); if (yy) window.scrollTo(0, yy); return; } /* v306 · solo las 2 listas; lo de abajo queda oculto */
    if (!VISTA_VIEJA && !document.querySelector('style.ha-css')) document.head.insertAdjacentHTML('beforeend', '<style class="ha-css">' + HA_CSS + '</style>');
    const G = global(), v = S.cfg.habilita_vence, dv = v ? dias(v) : null, T = tiles(), M = mision();
    const lun = lunes(), avances = S.crit.filter(c => c.revisado_en && String(c.revisado_en).slice(0, 10) >= lun && !/Claude/.test(c.revisado_por || '')).length + S.tar.filter(t => t.hecha_en && String(t.hecha_en).slice(0, 10) >= lun).length + S.actas.filter(a => a.fecha >= lun).length;
    const cuad = sec => T.filter(t => t.sec === sec).map(t => '<div class="sq-c ' + sem(t.p) + '" tabindex="0" role="button" data-k="' + esc(t.k) + '"><span class="n">' + t.ico + ' ' + esc(t.n) + '</span><b>' + esc(t.v) + '</b><small>' + esc(t.sub) + '</small></div>').join('');
    s.innerHTML = '<div class="sq-hero"><div class="sq-ring" style="--p:' + G.total + '%"><div><span><b>' + G.total + '</b><small>de 100</small></span></div></div>' +
      '<div><h2>🏅 Sistema de calidad · ' + esc(S.cfg.institucion) + '</h2><p>Habilitación ' + (G.hab == null ? '—' : G.hab + '%') + ' · programas ' + (G.prog == null ? '—' : G.prog + '%') + '. ' + (VISTA_VIEJA ? 'Toque un cuadrito para llenarlo: estado, responsable, fecha y la foto o PDF de la evidencia.' : 'Abajo está la visita de habilitación en una sola lista: toque cada renglón y se despliega.') + '</p>' +
      '<div class="sq-btns"><button id="sqCarpeta">📂 Carpeta de visita (PDF)</button><button id="sqActa">📝 Nueva acta</button><button id="sqEnc">⭐ Encuesta por QR</button><button id="sqRon">📱 Rondas QR</button><button id="sqFuentes">📚 Normas</button></div></div>' +
      '<div class="sq-cd">' + (dv == null ? '<small>Ponga la fecha de vencimiento de la habilitación en la configuración</small>' : '<small>Renovar habilitación en</small><b>' + dv + '</b><small>días · ' + fmt(v) + '<br>autoevaluación en el REPS antes de esa fecha</small>') + '</div></div>' +
      (VISTA_VIEJA ? visitaHTML() : haHTML()) + (VISTA_VIEJA ? '' : '<details class="ha-mas"' + (HA_MAS ? ' open' : '') + '><summary>🧰 Más herramientas de calidad · llenar rápido, plan del año, misión, programas, reportes, encuestas y rondas</summary>') + (puede() ? '<div class="sq-go"><button id="sqRap" style="background:#0f6f5c">⚡ Llenar rápido<small>Un punto a la vez con botones grandes: ' + colaRapida().length + ' por resolver</small></button><button id="sqPlan" style="background:#2e6fbd">🗓️ Plan del año<small>Reportes, comités y rutina, mes a mes</small></button></div>' : '') + (function () { const W = estaSemana(); return W.length ? '<div class="sq-sem"><h3>📌 Lo que vence en los próximos 7 días</h3>' + W.map(e => '<div data-k="' + esc(e.k) + '" tabindex="0" role="button"><b>' + fmt(e.f).slice(0, 5) + '</b><span>' + e.ico + ' ' + esc(e.t) + '</span></div>').join('') + '</div>' : ''; })() + '<div class="sq-mis"><h3>🎯 Misión de la semana</h3><div style="display:flex;gap:10px;align-items:center;margin-bottom:6px"><div class="sq-bar" style="flex:1"><i style="width:' + Math.min(100, avances * 20) + '%"></i></div><small style="color:#0f6f5c;font-weight:600">' + Math.min(avances, 5) + ' de 5 avances esta semana</small></div>' +
      (M.length ? M.map((m, i) => '<div class="sq-mi" data-k="' + esc(m.k) + '" tabindex="0" role="button"><i>' + m.ico + '</i><span>' + esc(m.t) + '</span><small>' + esc(m.sub) + '</small></div>').join('') : '<p class="muted">¡Nada urgente! Revise los cuadritos amarillos.</p>') + '</div>' +
      (VISTA_VIEJA ? '<h3 class="sq-t">Los 7 estándares · Res. 3100 de 2019</h3><div class="sq-g">' + T.filter(t => t.sec === 'hab' && t.k !== 'srv').map(t => '<div class="sq-c ' + sem(t.p) + '" tabindex="0" role="button" data-k="' + esc(t.k) + '"><span class="n">' + t.ico + ' ' + esc(t.n) + '</span><b>' + esc(t.v) + '</b><small>' + esc(t.sub) + '</small></div>').join('') + '</div>' : '') + /* v304 · los 7 estándares ya están en la lista desplegable */
      '<h3 class="sq-t">Programas de calidad</h3><div class="sq-g">' + cuad('prog') + '</div>' +
      '<h3 class="sq-t">Reportes, indicadores y usuarios</h3><div class="sq-g">' + cuad('rep') + '</div>' +
      '<p class="muted" style="text-align:center;font-size:12px;margin-top:14px">Verde: 85 % o más · amarillo: 60 a 84 % · rojo: menos de 60 % · gris: sin datos. Un criterio parcial cuenta la mitad.</p>' + (VISTA_VIEJA ? '' : '</details>');
    s.querySelectorAll('[data-k]').forEach(el => { const f = () => abrir(el.dataset.k); el.onclick = f; el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); f(); } }; });
    if ($('sqRap')) $('sqRap').onclick = () => { DESDE = false; rapido(true); }; if ($('sqPlan')) $('sqPlan').onclick = () => { DESDE = false; plan(); }; s.querySelectorAll('[data-vi]').forEach(b => b.onclick = () => abrirCajon(b.dataset.vi)); if ($('sqVisita')) $('sqVisita').onclick = visita; $('sqCarpeta').onclick = carpeta; $('sqActa').onclick = () => { DESDE = false; acta(); }; $('sqEnc').onclick = () => { DESDE = false; encuestaQR(); }; $('sqRon').onclick = () => abrir('rondas'); $('sqFuentes').onclick = () => { DESDE = false; fuentes(); };
    if (!VISTA_VIEJA) { haEnlazar(); const dm = s.querySelector('details.ha-mas'); if (dm) dm.ontoggle = () => { HA_MAS = dm.open; }; if (yy) window.scrollTo(0, yy); }
  }
  function abrir(k) {
    DESDE = false;
    if (k === 'visita') return visita();
    if (k.indexOf('crit:') === 0) return criterios(k.slice(5));
    ({ srv: servicios, pamec, comites, reportes, ind: indicadores, enc: encuestaQR, pqrs: () => { tpCerrar && tpCerrar(); irA('calidad'); }, rondas, tareas, liga })[k]();
  }
  let DESDE = false; /* v301 · si el modal se abrió desde «Visita de habilitación», sale el botón para volver */
  const modal = (html, w) => { tpModal('<div class="sqm">' + (DESDE ? '<button class="btn sec peq" data-volv style="margin-bottom:8px">← Volver a la visita de habilitación</button>' : '') + html + '</div>', w || 760); const b = $('tpModalC').querySelector('[data-volv]'); if (b) b.onclick = visita; };
  async function refrescar() { await cargar(); pintar(); }

  /* ---------- criterios (estándares y programas) ---------- */
  let FIL = 'PEND';
  function criterios(g) {
    const L = grupo(g), F = { PEND: 'Por resolver', 'NO CUMPLE': 'No cumple', PARCIAL: 'Parcial', 'SIN REVISAR': 'Sin revisar', CUMPLE: 'Cumple', TODOS: 'Todos' };
    const V = L.filter(c => FIL === 'TODOS' || (FIL === 'PEND' ? c.estado !== 'CUMPLE' && c.estado !== 'NO APLICA' : c.estado === FIL));
    const col = e => ({ CUMPLE: '#13a37f', PARCIAL: '#e3a21a', 'NO CUMPLE': '#d64545' })[e] || '#b8c6c2';
    modal((g === 'Talento humano' && window.thpVista ? '<div class="aviso" style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap"><span>👥 <b>Personal persona por persona</b>: qué tiene y qué le falta cada uno.</span><button class="btn peq" onclick="thpVista()">Abrir la lista del personal</button></div>' : '') + '<h2 style="margin:0">' + (ICO[g] || '📌') + ' ' + esc(g) + '</h2><p class="muted" style="margin:2px 0">' + L.length + ' puntos · avance ' + (pct(L) == null ? '—' : pct(L) + '%') + (puede() ? '' : ' · solo lectura') + '</p>' +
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
  /* ---------- v301 · 🧾 VISITA DE HABILITACIÓN: 5 cuadros al mismo nivel, en el orden en que pregunta el verificador ----------
     ① Servicios habilitados · ② Papeles de la empresa (ami360.q_documentos) · ③ Los 7 estándares · ④ Plan de mejora · ⑤ PAMEC, comités e indicadores.
     Global = promedio de los 5. Cada cuadro abre su propio modal con «← Volver a la visita». */
  const SEMC = { verde: '#13a37f', amar: '#e3a21a', rojo: '#d64545', gris: '#b8c6c2' };
  function docSem(d) {
    if (d.estado === 'FALTA' || (!d.url && !d.ruta)) return { k: 'rojo', t: 'Falta', ok: false };
    if (d.vence && dias(d.vence) < 0) return { k: 'rojo', t: 'Vencido', ok: false };
    if (d.vence && dias(d.vence) <= 30) return { k: 'amar', t: 'Por vencer', ok: true };
    if (d.estado === 'PARCIAL') return { k: 'amar', t: 'Parcial', ok: false };
    if (d.estado === 'REVISAR') return { k: 'amar', t: 'Por confirmar', ok: false };
    return { k: 'verde', t: 'Vigente', ok: true };
  }
  function docRes() { const L = S.doc || [], K = L.map(docSem); return { n: L.length, ok: K.filter(k => k.ok).length, rojo: K.filter(k => k.k === 'rojo').length, amar: K.filter(k => k.k === 'amar').length, p: L.length ? Math.round(K.filter(k => k.ok).length * 100 / L.length) : null }; }
  function estRes() { const P = EST7.map(g => ({ g, p: pct(grupo(g)), n: grupo(g).length, nc: grupo(g).filter(c => c.estado === 'NO CUMPLE').length })), v = P.filter(x => x.p != null); return { P, p: v.length ? Math.round(v.reduce((s, x) => s + x.p, 0) / v.length) : null }; }
  function mejoraItems() {
    const C = S.crit.filter(c => c.tipo === 'ESTANDAR' && (c.estado === 'NO CUMPLE' || c.estado === 'PARCIAL') && !S.tar.some(t => t.estado !== 'CUMPLIDA' && (t.ref === 'PM-' + c.id || t.ref === c.id))).map(c => ({ tipo: 'crit', c, t: c.id + ' · ' + c.criterio, sub: c.grupo + ' · ' + c.estado.toLowerCase(), resp: c.responsable, f: c.fecha_limite }));
    const T = S.tar.filter(t => t.estado !== 'CUMPLIDA').map(t => ({ tipo: 'tar', x: t, t: t.titulo, sub: (t.eje || 'Tarea') + (t.origen ? ' · ' + t.origen : ''), resp: t.responsable, f: t.fecha_limite }));
    return C.concat(T).map(i => Object.assign(i, { k: i.f && i.f < hoyISO() ? 'rojo' : i.resp && i.f ? 'verde' : 'amar' })).sort((a, b) => ({ rojo: 0, amar: 1, verde: 2 })[a.k] - ({ rojo: 0, amar: 1, verde: 2 })[b.k] || (a.f || '9999').localeCompare(b.f || '9999'));
  }
  function mejRes() { const L = mejoraItems(); return { L, n: L.length, venc: L.filter(i => i.k === 'rojo').length, sin: L.filter(i => !i.resp || !i.f).length, p: L.length ? Math.round(L.filter(i => i.k === 'verde').length * 100 / L.length) : 100 }; }
  function cincoRes() {
    const pa = S.pam.length ? Math.round(S.pam.reduce((s, x) => s + (x.avance || 0), 0) / S.pam.length) : null;
    const ca = S.com.filter(c => c.activo !== false), atr = ca.filter(c => { const e = comEstado(c); return e.d != null && e.d < 0; }).length, co = ca.length ? Math.round((ca.length - atr) * 100 / ca.length) : null;
    const ind = S.cfg.indicadores || [], med = ind.filter(i => S.med.some(m => m.indicador === i.ID) || i.ID === 'I3').length, io = ind.length ? Math.round(med * 100 / ind.length) : null;
    const v = [pa, co, io].filter(x => x != null);
    return { pa, co, atr, nc: ca.length, io, med, ni: ind.length, paso: (S.pam.find(x => (x.avance || 0) < 100) || {}).paso, p: v.length ? Math.round(v.reduce((s, x) => s + x, 0) / v.length) : null };
  }
  /* v304 · cinco() ahora entrega los 7 renglones de la lista (mismo formato: C con n, t, p, sub; g total); la versión de 5 cuadros queda en cincoViejo */
  function cinco() { if (VISTA_VIEJA) return cincoViejo(); const V = siete(), N = ['①', '②', '③', '④', '⑤', '⑥', '⑦']; return { C: V.C.map((x, i) => Object.assign({}, x, { n: N[i] })), g: V.g, pend: V.pend }; }
  function cincoViejo() {
    const sv = S.srv && S.srv.length ? srvRes() : null, d = docRes(), e = estRes(), m = mejRes(), c5 = cincoRes();
    const C = [
      { k: '1', n: '①', t: 'Servicios habilitados', p: sv ? sv.p : null, sub: sv ? sv.ins + ' inscritos en el REPS · ' + (sv.pend ? sv.pend + ' por resolver' : 'todo en regla') : 'Sin servicios cargados' },
      { k: '2', n: '②', t: 'Papeles de la empresa', p: d.p, sub: d.n ? d.ok + ' de ' + d.n + ' vigentes' + (d.rojo ? ' · ' + d.rojo + ' faltan o vencieron' : '') : 'Sin documentos cargados' },
      { k: '3', n: '③', t: 'Los 7 estándares', p: e.p, sub: 'Talento humano, infraestructura, dotación, medicamentos, procesos, historia clínica e interdependencia' },
      { k: '4', n: '④', t: 'Plan de mejora', p: m.p, sub: m.n ? m.n + ' por mejorar · ' + (m.venc ? m.venc + ' vencidos' : m.sin ? m.sin + ' sin responsable o fecha' : 'todo con dueño y fecha') : 'Nada pendiente' },
      { k: '5', n: '⑤', t: 'PAMEC, comités e indicadores', p: c5.p, sub: 'PAMEC ' + (c5.pa == null ? '—' : c5.pa + ' %') + ' · comités ' + (c5.atr ? c5.atr + ' atrasados' : 'al día') + ' · indicadores ' + c5.med + '/' + (c5.ni || '—') }];
    const v = C.filter(x => x.p != null);
    return { C, g: v.length ? Math.round(v.reduce((s, x) => s + x.p, 0) / v.length) : null };
  }
  const cuadroV = x => '<button class="vi-c ' + sem(x.p) + '" data-vi="' + x.k + '"><span class="vi-n">' + x.n + '</span><span class="vi-t"><b>' + esc(x.t) + '</b><small>' + esc(x.sub) + '</small></span><span class="vi-p">' + (x.p == null ? '—' : x.p + '%') + '</span></button>';
  function visitaHTML() {
    const V = cincoViejo();
    return '<div class="vi-box"><div class="vi-h"><h3>🧾 Visita de habilitación · ' + (V.g == null ? '—' : V.g + ' %') + '</h3><button id="sqVisita" class="btn peq">Abrir en grande</button></div><p class="muted" style="margin:0 0 8px;font-size:13px">En este orden pregunta el verificador. Toque cada cuadro.</p><div class="vi-g">' + V.C.map(cuadroV).join('') + '</div></div>';
  }
  function abrirCajon(k) { DESDE = true; ({ 1: servicios, 2: papeles, 3: estandares, 4: planMejora, 5: mejoraContinua })[k](); }
  /* v304 · «Visita de habilitación» ya no abre los 5 cuadros: cierra la ventanita y lleva a la lista desplegable de la pantalla */
  function visita() {
    if (VISTA_VIEJA) return visitaVieja();
    DESDE = false; if (!$('tpModal').classList.contains('oculto')) tpCerrar();
    if (INICIO_SIMPLE && !HA_ABIERTO.has('__pend')) { HA_ABIERTO.add('__pend'); haPintar(); }
    const c = haCajaVis(); if (c) setTimeout(() => c.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  }
  function visitaVieja() {
    DESDE = false; const V = cincoViejo();
    modal('<h2 style="margin:0">🧾 Visita de habilitación</h2><p class="muted" style="margin:4px 0 10px">' + esc(S.cfg.institucion) + ' · código REPS ' + esc(S.cfg.codigo_reps || '1704202639') + (S.cfg.habilita_vence ? ' · habilitación hasta el ' + fmt(S.cfg.habilita_vence) : '') + '. Son 5 cuadros, en el orden en que pregunta el verificador. Toque uno para abrirlo.</p>' +
      '<div class="vi-tot ' + sem(V.g) + '"><b>' + (V.g == null ? '—' : V.g + ' %') + '</b><span>preparados para la visita<br><small>promedio de los 5 cuadros</small></span></div>' +
      '<div class="vi-g">' + V.C.map(cuadroV).join('') + '</div><p class="muted" style="font-size:12px;margin-top:10px">Verde: 85 % o más · amarillo: 60 a 84 % · rojo: menos de 60 %.</p>', 760);
    $('tpModalC').querySelectorAll('[data-vi]').forEach(b => b.onclick = () => abrirCajon(b.dataset.vi));
  }
  /* ② Papeles de la empresa */
  async function abrirDoc(d) {
    if (d.ruta) { const w = window.open('', '_blank'); const { data, error } = await sb.storage.from('calidad').createSignedUrl(d.ruta, 3600); if (error) { if (w) w.close(); return toast('No se pudo abrir: ' + error.message); } if (w) w.location = data.signedUrl; else window.open(data.signedUrl, '_blank'); return; }
    if (d.url) return window.open(d.url, '_blank', 'noopener');
    toast('Todavía no se ha subido este documento.');
  }
  async function guardarDoc(id, cambio) {
    cambio.actualizado = new Date().toISOString(); cambio.actualizado_por = YO.nombre;
    const { error } = await sb.from('q_documentos').update(cambio).eq('id', id); if (error) { toast('No se guardó: ' + error.message); return false; }
    Object.assign((S.doc || []).find(x => x.id === id) || {}, cambio); toast('✓ Guardado'); pintar(); return true;
  }
  /* v304 · la subida de un documento sale a una función para usarla también desde la lista desplegable (mismo comportamiento) */
  async function docSubir(d, file) {
    const id = d.id; if (file.size > 15e6) { toast('El archivo pesa más de 15 MB.'); return false; }
    const ruta = 'DOC/' + id + '/' + Date.now() + '_' + file.name.replace(/[^\w.-]/g, '_'); toast('Subiendo…');
    const up = await sb.storage.from('calidad').upload(ruta, file, { contentType: file.type || 'application/octet-stream' }); if (up.error) { toast('No se pudo subir: ' + up.error.message); return false; }
    await sb.from('q_evidencias').insert({ ref: 'DOC' + id, nombre: file.name, ruta, tipo: file.type, por: YO.nombre });
    const c = { ruta }; if (d.estado === 'FALTA' || d.estado === 'PARCIAL') c.estado = 'VIGENTE';
    if (await guardarDoc(id, c)) { toast('✓ Documento subido. Revise la fecha de vencimiento.'); return true; }
    return false;
  }
  function papeles() {
    const L = S.doc || [], R = docRes(), grupos = [...new Set(L.map(d => d.grupo))];
    modal('<h2 style="margin:0">② Papeles de la empresa</h2><p class="muted" style="margin:4px 0 8px">Capacidad técnico-administrativa y financiera, conceptos sanitarios, pólizas y contratos. Toque «Abrir» y el documento sale de una vez.</p>' +
      '<div class="sv-g" style="grid-template-columns:repeat(4,minmax(0,1fr))"><div class="sv-m" style="--c:' + SEMC[sem(R.p)] + '"><b>' + (R.p == null ? '—' : R.p + '%') + '</b><small>vigentes</small></div><div class="sv-m" style="--c:#13a37f"><b>' + R.ok + '</b><small>al día</small></div><div class="sv-m" style="--c:#e3a21a"><b>' + R.amar + '</b><small>por vencer o confirmar</small></div><div class="sv-m" style="--c:#d64545"><b>' + R.rojo + '</b><small>faltan o vencieron</small></div></div>' +
      (L.length ? grupos.map(g => '<h3 class="dc-g">' + esc(g) + '</h3>' + L.filter(d => d.grupo === g).map(d => { const z = docSem(d);
        return '<div class="dc-r" style="--c:' + SEMC[z.k] + '" data-doc="' + d.id + '"><div class="dc-l"><i class="dc-s" title="' + z.t + '"></i><div class="dc-n"><b>' + esc(d.nombre) + '</b><small><span class="sq-pill" style="--c:' + SEMC[z.k] + '">' + z.t + '</span> ' + (d.vence ? 'vence ' + fmt(d.vence) : d.expedido ? 'expedido ' + fmt(d.expedido) : '') + (d.sede && d.sede !== 'Todas' ? ' · ' + esc(d.sede) : '') + '</small></div>' +
          (d.url || d.ruta ? '<button class="btn dc-ab" data-ab>Abrir</button>' : '<span class="dc-falta">Falta</span>') + '</div>' +
          (d.nota ? '<div class="dc-nota">' + esc(d.nota) + '</div>' : '') +
          (puede() ? '<details class="dc-ed"><summary>⬆️ Subir / reemplazar · ✏️ fechas y enlace</summary><div class="sq-row" style="grid-template-columns:1fr 1fr"><label class="muted" style="font-size:12px">Expedido<input type="date" data-c="expedido" value="' + esc(d.expedido || '') + '"></label><label class="muted" style="font-size:12px">Vence<input type="date" data-c="vence" value="' + esc(d.vence || '') + '"></label></div>' +
            '<div class="sq-row" style="grid-template-columns:1fr 150px"><input data-c="url" placeholder="Enlace de Drive" value="' + esc(d.url || '') + '" aria-label="Enlace de Drive"><select data-c="estado" aria-label="Estado">' + ['VIGENTE', 'PARCIAL', 'REVISAR', 'FALTA'].map(e => '<option value="' + e + '"' + (d.estado === e ? ' selected' : '') + '>' + ({ VIGENTE: 'Vigente', PARCIAL: 'Parcial (borrador)', REVISAR: 'Por confirmar', FALTA: 'Falta' })[e] + '</option>').join('') + '</select></div>' +
            '<div class="sq-row" style="grid-template-columns:1fr auto"><input data-c="nota" placeholder="Nota" value="' + esc(d.nota || '') + '" aria-label="Nota"><label class="sq-up">📷 Subir PDF o foto<input type="file" accept="application/pdf,image/*" hidden></label></div>' +
            (d.ruta && d.url ? '<p class="muted" style="font-size:12px;margin:4px 0 0">«Abrir» muestra el archivo subido. <a href="' + esc(d.url) + '" target="_blank" rel="noopener">Ver el de Drive ↗</a></p>' : '') + '</div></details>' : '') + '</div>'; }).join('')).join('') : '<div class="aviso nar">No hay documentos cargados.</div>') +
      (puede() ? '<button class="btn sec" id="dcNuevo" style="margin-top:10px">+ Agregar un documento</button>' : ''), 820);
    const C = $('tpModalC');
    C.querySelectorAll('[data-doc]').forEach(it => { const id = +it.dataset.doc, d = L.find(x => x.id === id);
      const ab = it.querySelector('[data-ab]'); if (ab) ab.onclick = () => abrirDoc(d);
      it.querySelectorAll('[data-c]').forEach(inp => inp.onchange = async () => { if (await guardarDoc(id, { [inp.dataset.c]: inp.value.trim() || null })) papeles(); });
      const f = it.querySelector('input[type=file]'); if (f) f.onchange = async () => { const file = f.files[0]; if (!file) return; if (await docSubir(d, file)) papeles(); };
    });
    if ($('dcNuevo')) $('dcNuevo').onclick = async () => { const nombre = prompt('Nombre del documento:', ''); if (!nombre || !nombre.trim()) return; const grupo = prompt('Grupo (Legal, Financiero, Sanitario, Seguros, Residuos, Mantenimiento, Infraestructura, Interdependencia, REPS):', 'Legal'); if (grupo === null) return;
      const { data, error } = await sb.from('q_documentos').insert({ nombre: nombre.trim(), grupo: (grupo || 'Otros').trim() || 'Otros', sede: 'Todas', estado: 'FALTA', orden: ((L[L.length - 1] || {}).orden || 0) + 10, actualizado_por: YO.nombre }).select().single();
      if (error) return toast('No se guardó: ' + error.message); S.doc.push(data); toast('✓ Agregado: ahora súbalo o pegue el enlace'); papeles(); pintar(); };
  }
  /* ③ Los 7 estándares */
  function estandares() {
    const E = estRes();
    modal('<h2 style="margin:0">③ Los 7 estándares de habilitación</h2><p class="muted" style="margin:4px 0 10px">Resolución 3100 de 2019. Promedio: <b>' + (E.p == null ? '—' : E.p + ' %') + '</b>. Toque un estándar para ver sus criterios.</p>' +
      E.P.map(x => '<button class="vi-c ' + sem(x.p) + '" data-g="' + esc(x.g) + '" style="margin-bottom:8px"><span class="vi-n">' + (ICO[x.g] || '📌') + '</span><span class="vi-t"><b>' + esc(x.g) + '</b><small>' + x.n + ' criterios' + (x.nc ? ' · ' + x.nc + ' no cumplen' : '') + '</small></span><span class="vi-p">' + (x.p == null ? '—' : x.p + '%') + '</span></button>').join(''), 720);
    $('tpModalC').querySelectorAll('[data-g]').forEach(b => b.onclick = () => { DESDE = true; criterios(b.dataset.g); });
  }
  /* ④ Plan de mejora */
  function planMejora() {
    const M = mejRes();
    modal('<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap"><h2 style="margin:0">④ Plan de mejora</h2><button class="btn sec peq" id="pmImp">🖨️ Imprimir</button></div><p class="muted" style="margin:4px 0 10px">Lo que no cumple o cumple a medias, y las tareas abiertas, con responsable y fecha. ' + M.n + ' puntos · ' + M.venc + ' vencidos · ' + M.sin + ' sin responsable o fecha.</p>' +
      (M.L.map((i, n) => '<div class="dc-r" style="--c:' + SEMC[i.k] + ';cursor:pointer" data-pm="' + n + '"><div class="dc-l"><i class="dc-s"></i><div class="dc-n"><b>' + esc(i.t) + '</b><small>' + esc(i.sub) + '<br>👤 ' + (i.resp ? esc(i.resp) : '<span style="color:#b03a2e">sin responsable</span>') + ' · 📅 ' + (i.f ? fmt(i.f) : '<span style="color:#b03a2e">sin fecha</span>') + '</small></div></div></div>').join('') || '<p class="muted">Nada pendiente. 🎉</p>'), 760);
    $('tpModalC').querySelectorAll('[data-pm]').forEach(el => el.onclick = () => { const i = M.L[+el.dataset.pm]; DESDE = true; if (i.tipo === 'crit') criterios(i.c.grupo); else tareas(); });
    $('pmImp').onclick = () => { const w = window.open('', '_blank'); if (!w) return toast('Permita las ventanas emergentes.');
      w.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Plan de mejora</title><style>body{font-family:Arial;margin:14mm;color:#18322c}h1{font-size:19px;color:#0f6f5c}td,th{border:1px solid #bbb;padding:5px;font-size:12px;text-align:left;vertical-align:top}table{border-collapse:collapse;width:100%}</style></head><body><h1>Plan de mejora · ' + esc(S.cfg.institucion) + '</h1><p style="font-size:13px">Corte: ' + fmt(hoyISO()) + '</p><table><tr><th>#</th><th>Hallazgo o tarea</th><th>Estándar / origen</th><th>Responsable</th><th>Fecha</th></tr>' +
        M.L.map((i, n) => '<tr><td>' + (n + 1) + '</td><td>' + esc(i.t) + '</td><td>' + esc(i.sub) + '</td><td>' + esc(i.resp || '') + '</td><td>' + fmt(i.f) + '</td></tr>').join('') + '</table><script>onload=()=>setTimeout(()=>print(),400)<\/script></body></html>'); w.document.close(); };
  }
  /* ⑤ PAMEC, comités e indicadores */
  function mejoraContinua() {
    const c5 = cincoRes(), F = [
      { k: 'pamec', n: '🔁', t: 'PAMEC (9 pasos)', p: c5.pa, sub: c5.paso ? 'Va en el paso ' + c5.paso + ' de 9' : 'Ruta completa' },
      { k: 'comites', n: '👥', t: 'Comités y actas', p: c5.co, sub: c5.nc + ' comités · ' + (c5.atr ? c5.atr + ' atrasados' : 'al día') },
      { k: 'ind', n: '📊', t: 'Indicadores (Res. 256)', p: c5.io, sub: c5.med + ' de ' + (c5.ni || '—') + ' con medición' },
      { k: 'reportes', n: '📤', t: 'Reportes a entidades', p: null, sub: 'PISIS, MinSalud, INVIMA, Supersalud' }];
    modal('<h2 style="margin:0">⑤ PAMEC, comités e indicadores</h2><p class="muted" style="margin:4px 0 10px">El mejoramiento continuo. Promedio: <b>' + (c5.p == null ? '—' : c5.p + ' %') + '</b> (PAMEC, comités e indicadores).</p>' +
      F.map(x => '<button class="vi-c ' + sem(x.p) + '" data-mk="' + x.k + '" style="margin-bottom:8px"><span class="vi-n">' + x.n + '</span><span class="vi-t"><b>' + esc(x.t) + '</b><small>' + esc(x.sub) + '</small></span><span class="vi-p">' + (x.p == null ? '›' : x.p + '%') + '</span></button>').join(''), 720);
    $('tpModalC').querySelectorAll('[data-mk]').forEach(b => b.onclick = () => { DESDE = true; ({ pamec, comites, ind: indicadores, reportes })[b.dataset.mk](); });
  }
  /* ---------- v304 · 🧾 VISITA DE HABILITACIÓN COMO UNA SOLA LISTA DESPLEGABLE (acordeón por niveles) ----------
     1 Servicios habilitados en el REPS · 2 Papeles de la empresa · 3 Los 7 estándares · 4 Plan de mejora · 5 PAMEC · 6 Comités · 7 Indicadores.
     Cada renglón: % de avance (verde ≥ 90, ámbar 60–89, rojo < 60) y pendientes. Toca y se despliega hacia abajo; en el último nivel
     van las tareas con su botón, que usa los cajones de antes (subir evidencia, historias, certificado, criterios, actas, PAMEC…).
     La vista de los 5 cuadros NO se borró: queda detrás de VISTA_VIEJA (visitaHTML, visitaVieja, cincoViejo, cuadroV, abrirCajon). */
  const VISTA_VIEJA = false;
  const INICIO_SIMPLE = true; /* v306 · Calidad sencilla: solo «Pendientes de Calidad» y «Tareas programadas» (false = vuelve la pantalla de v304) */
  const semH = p => p == null ? 'gris' : p >= 90 ? 'verde' : p >= 60 ? 'amar' : 'rojo';
  const HA_ABIERTO = new Set(); let HA_MAS = false;
  const HA_CSS = `.ha{background:#fff;border:2px solid #0f6f5c33;border-radius:20px;padding:12px 12px 8px;margin-bottom:12px}
.ha .ha-top{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:8px}.ha .ha-top h3{margin:0;font-size:19px;color:#0f6f5c;flex:1;min-width:200px}.ha .ha-top p{margin:2px 0 0;font-size:12.5px;color:#5b6f6a}
.ha .ha-tot{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px}.ha .ha-tot div{flex:1;min-width:130px;border-radius:14px;padding:10px 12px;color:#fff;background:var(--c)}.ha .ha-tot b{font-size:30px;display:block;line-height:1.05}.ha .ha-tot small{font-size:12.5px;opacity:.95}
.ha .verde{--c:#13a37f}.ha .amar{--c:#e3a21a}.ha .rojo{--c:#d64545}.ha .gris{--c:#b8c6c2}.ha .azul{--c:#2e6fbd}
.ha .ha-n{margin:5px 0}.ha .ha-h{width:100%;display:flex;align-items:center;gap:9px;background:#fff;border:1px solid #e3ecea;border-left:7px solid var(--c);border-radius:14px;padding:11px 12px;text-align:left;cursor:pointer;font:inherit;color:#18322c}
.ha .ha-h:hover,.ha .ha-h:focus{box-shadow:0 4px 14px #0001;outline:none}.ha .ha-h[aria-expanded="true"]{background:#f4faf8}.ha .ha-fl{font-size:13px;color:#5b6f6a;width:14px;transition:transform .15s}.ha .ha-h[aria-expanded="true"] .ha-fl{transform:rotate(90deg)}
.ha .ha-ic{font-size:20px;min-width:24px;text-align:center}.ha .ha-tx{flex:1;display:flex;flex-direction:column;gap:1px;min-width:0}.ha .ha-tx b{font-size:16px}.ha .ha-tx small{font-size:12.5px;color:#5b6f6a}
.ha .ha-pe{font-size:12px;font-weight:700;color:#fff;background:#d64545;border-radius:20px;padding:2px 9px;white-space:nowrap}.ha .ha-pe.ok{background:#13a37f}.ha .ha-pe.pc{background:#8a9a96}.ha .ha-p{font-size:20px;font-weight:800;color:var(--c);min-width:54px;text-align:right}
.ha .ha-k{margin:4px 0 8px 14px;padding-left:10px;border-left:2px dashed #cfe0db}.ha .ha-l1>.ha-h .ha-tx b{font-size:17px}.ha .ha-l2>.ha-h{padding:9px 10px}.ha .ha-l2>.ha-h .ha-tx b{font-size:15px}.ha .ha-l2>.ha-h .ha-p{font-size:17px}
.ha .ha-tk{display:flex;gap:8px;align-items:flex-start;border:1px solid #e3ecea;border-left:5px solid var(--c);border-radius:12px;padding:8px 10px;margin:5px 0;background:#fff}.ha .ha-ck{font-size:17px;line-height:1.2}.ha .ha-tt{flex:1;font-size:14px;min-width:0}.ha .ha-tt small{display:block;font-size:12px;color:#5b6f6a;margin-top:2px}.ha .ha-tt a{font-size:12px}
.ha .ha-ac{display:flex;gap:5px;flex-wrap:wrap;margin-top:6px}.ha .ha-ac button,.ha .ha-ac label{font-size:12.5px;padding:6px 10px;border-radius:9px;border:1px solid #13a37f;background:#effaf6;color:#0f6f5c;cursor:pointer;font-weight:600;white-space:nowrap}.ha .ha-ac button.pri{background:#0f6f5c;color:#fff}
.ha .ha-ac .es{border-color:#d6e3df;background:#f7faf9;color:#3f5752;font-weight:500}.ha .ha-ac .es.on{color:#fff;background:var(--c);border-color:var(--c)}.ha .ha-vac{font-size:13px;color:#5b6f6a;padding:6px 4px}
.sq details.ha-mas{background:#fff;border:1px solid #e3ecea;border-radius:16px;padding:8px 12px;margin-bottom:12px}.sq details.ha-mas>summary{cursor:pointer;font-weight:700;color:#0f6f5c;font-size:15px;padding:4px 0}
@media(max-width:700px){.ha{padding:10px 8px 6px}.ha .ha-k{margin-left:6px;padding-left:7px}.ha .ha-h{padding:10px 9px;gap:7px}.ha .ha-tx b{font-size:15px}.ha .ha-p{font-size:17px;min-width:44px}.ha .ha-pe{font-size:11px;padding:2px 7px}.ha .ha-tk{flex-wrap:wrap}.ha .ha-tot b{font-size:26px}}`;
  /* los 7 renglones de arriba, con su % y sus pendientes, calculados de lo que tienen abajo (misma lógica de antes) */
  function siete() {
    const sv = S.srv && S.srv.length ? srvRes() : null, d = docRes(), e = estRes(), m = mejRes(), c5 = cincoRes();
    const critPend = S.crit.filter(c => c.tipo === 'ESTANDAR' && EST7.indexOf(c.grupo) >= 0 && c.estado !== 'CUMPLE' && c.estado !== 'NO APLICA').length;
    const pamPend = S.pam.filter(x => (x.avance || 0) < 100).length, indPend = c5.ni - c5.med;
    const C = [
      { k: 'srv', n: '1', ico: '🏥', t: 'Servicios habilitados en el REPS', p: sv ? sv.p : 0, pend: sv ? sv.pend : 0, sub: sv ? sv.ins + ' inscritos · ' + sv.pend + ' pendientes' : 'por construir · sin servicios cargados' },
      { k: 'doc', n: '2', ico: '📑', t: 'Papeles de la empresa', p: d.p == null ? 0 : d.p, pend: d.n - d.ok, sub: d.n ? d.ok + ' de ' + d.n + ' vigentes' + (d.rojo ? ' · ' + d.rojo + ' faltan o vencieron' : '') : 'por construir · sin documentos cargados' },
      { k: 'est', n: '3', ico: '🏛', t: 'Los 7 estándares', p: e.p == null ? 0 : e.p, pend: critPend, sub: 'Talento humano, infraestructura, dotación, medicamentos, procesos, historia clínica e interdependencia' },
      { k: 'mej', n: '4', ico: '🛠', t: 'Plan de mejora', p: m.p, pend: m.L.filter(i => i.k !== 'verde').length, sub: m.n ? m.n + ' por mejorar · ' + (m.venc ? m.venc + ' vencidos · ' : '') + (m.sin ? m.sin + ' sin responsable o fecha' : 'todo con dueño y fecha') : 'nada pendiente' },
      { k: 'pam', n: '5', ico: '🔁', t: 'PAMEC', p: c5.pa == null ? 0 : c5.pa, pend: S.pam.length ? pamPend : 0, sub: S.pam.length ? (c5.paso ? 'va en el paso ' + c5.paso + ' de 9' : 'ruta completa') : 'por construir' },
      { k: 'com', n: '6', ico: '👥', t: 'Comités', p: c5.co == null ? 0 : c5.co, pend: c5.atr, sub: c5.nc ? c5.nc + ' comités · ' + (c5.atr ? c5.atr + ' atrasados' : 'al día') : 'por construir' },
      { k: 'ind', n: '7', ico: '📊', t: 'Indicadores', p: c5.io == null ? 0 : c5.io, pend: c5.ni ? indPend : 0, sub: c5.ni ? c5.med + ' de ' + c5.ni + ' con medición' : 'por construir' }];
    /* v341 · UN solo porcentaje de Calidad, igual al del Centro de mando (ger_mando_calc): criterios de la Res. 3100 (estándares + programas) en CUMPLE ÷ criterios que aplican (todos menos NO APLICA), con un decimal. PARCIAL no suma: el verificador califica cumple / no cumple. */
    const ap = S.crit.filter(c => c.estado !== 'NO APLICA'), cu = ap.filter(c => c.estado === 'CUMPLE').length, gu = ap.length ? Math.round(cu * 1000 / ap.length) / 10 : 0;
    return { C, g: gu, cu, ap: ap.length, g7: Math.round(C.reduce((s, x) => s + (x.p || 0), 0) / C.length), pend: C.reduce((s, x) => s + (x.pend || 0), 0) };
  }
  /* renglón desplegable: id único, nivel 1 o 2, y una función que arma lo de abajo solo si está abierto */
  function haNodo(id, nivel, ico, t, sub, p, pend, hijos, sinP) { /* v306 · sinP: no muestra el % (tareas programadas) */
    const ab = HA_ABIERTO.has(id);
    return '<div class="ha-n ha-l' + nivel + '"><button class="ha-h ' + semH(p) + '" data-hat="' + esc(id) + '" aria-expanded="' + ab + '"><span class="ha-fl">▶</span><span class="ha-ic">' + ico + '</span><span class="ha-tx"><b>' + esc(t) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span>' +
      (pend == null ? '' : '<span class="ha-pe' + (pend ? '' : p ? ' ok' : ' pc') + '">' + (pend ? pend + ' pend.' : p ? '✓ al día' : 'por construir') + '</span>') + (sinP ? '' : '<span class="ha-p">' + (p == null ? '—' : String(p).replace('.', ',') + '%') + '</span>') + '</button>' +
      (ab ? '<div class="ha-k">' + (hijos() || '<p class="ha-vac">Nada por aquí todavía.</p>') + '</div>' : '') + '</div>';
  }
  /* tarea del último nivel: estado (✅ 🟡 ⬜), texto, nota y botones */
  const haTarea = (v, txt, nota, botones) => '<div class="ha-tk ' + (v >= 1 ? 'verde' : v > 0 ? 'amar' : 'rojo') + '"><span class="ha-ck">' + (v >= 1 ? '✅' : v > 0 ? '🟡' : '⬜') + '</span><div class="ha-tt">' + txt + (nota ? '<small>' + nota + '</small>' : '') + (botones ? '<div class="ha-ac">' + botones + '</div>' : '') + '</div></div>';
  const haB = (a, x, t, pri) => '<button data-haa="' + a + '" data-hax="' + esc(x) + '"' + (pri ? ' class="pri"' : '') + '>' + t + '</button>';
  const haSub = (ref, t) => puede() ? '<label>' + (t || '📷 Subir evidencia') + '<input type="file" data-haup="' + esc(ref) + '" accept="image/*,application/pdf" capture="environment" hidden></label>' : '';
  const haEv = ref => { const L = S.ev.filter(e => e.ref === ref); return L.length ? '<br>📎 ' + L.slice(0, 5).map(e => '<a href="#" data-haver="' + esc(e.ruta || e.url || '') + '">' + esc(e.nombre || 'evidencia') + '</a>').join(' · ') : ''; };
  function haServicios() {
    const L = (S.srv || []).filter(x => x.en_reps || x.se_presta), bajas = (S.srv || []).length - L.length;
    const ord = x => srvChk(x).p;
    return '<div class="ha-ac" style="margin:4px 0 6px">' + haB('svcertg', '', '📄 Certificado de habilitación (REPS)') + haB('srvtodo', '', '✏️ Ver y editar todos los servicios') + '<a class="btn sec peq" href="https://prestadores.minsalud.gov.co/habilitacion/consultas/serviciossedes_reps.aspx?tbhabi_codigo_habilitacion=' + esc(S.cfg.codigo_reps || '1704202639') + '" target="_blank" rel="noopener">🔎 Consulta pública REPS ↗</a></div>' +
      L.slice().sort((a, b) => ord(a) - ord(b) || (a.orden || 0) - (b.orden || 0)).map(x => { const K = srvChk(x), e = SRV_EST[srvEst(x)] || SRV_EST['POR VERIFICAR'];
        return haNodo('srv:' + x.id, 2, '🩺', (x.codigo_reps ? x.codigo_reps + ' · ' : '') + x.servicio, e[1] + (x.sede ? ' · ' + x.sede : '') + ' · ' + (x.atenciones_6m || 0) + ' atenciones en 6 meses', K.p, K.pend.length, () => {
          const bt = { reps: haB('srvregla', x.id, '📊 Inscrito y se presta') + haB('srvedit', x.id, '✏️ Cambiar estado'), cert: haB('srvcert', x.id, '📄 Ver o subir certificado', !K.cs.length), presta: haB('srvregla', x.id, '📊 Ver atenciones por año'), muestras: haB('srvevid', x.id, '📂 Abrir historias y marcar ⭐', K.nm < MIN_MUESTRAS), prof: haB('srvedit', x.id, '✏️ Anotar profesional') };
          const nota = { reps: x.distintivo ? 'Distintivo ' + esc(x.distintivo) : '', cert: K.cs.length ? K.cs.length + ' archivo(s) guardado(s)' + (K.I[1].tip ? ' · ' + esc(K.I[1].tip) : '') : '', presta: '', muestras: K.nm + ' de ' + MIN_MUESTRAS + ' historias de muestra', prof: K.prof.length ? '👩‍⚕️ ' + esc(K.prof.join(', ')) : '' };
          return K.I.map(i => haTarea(i.v, '<b>' + esc(i.t) + '</b>' + (i.p ? '<br>' + esc(i.p) : ''), nota[i.k], bt[i.k])).join('') +
            (x.pendiente ? haTarea(0, '<b>Pendiente anotado</b><br>' + esc(x.pendiente), '', haB('srvedit', x.id, '✏️ Editar')) : '') +
            haTarea(S.ev.some(v => v.ref === 'SRV' + x.id) ? 1 : .5, '<b>Otras evidencias del servicio</b>' + haEv('SRV' + x.id), x.nota ? esc(x.nota) : '', haSub('SRV' + x.id));
        }); }).join('') + (bajas > 0 ? '<p class="ha-vac">' + bajas + ' servicio(s) dados de baja: no cuentan. ' + haB('srvtodo', '', 'Ver') + '</p>' : '');
  }
  function haPapeles() {
    const L = S.doc || [], grupos = [...new Set(L.map(d => d.grupo))];
    return (puede() ? '<div class="ha-ac" style="margin:4px 0 6px">' + haB('doctodo', '', '✏️ Editar fechas, enlaces o agregar un documento') + '</div>' : '') +
      grupos.map(g => { const D = L.filter(d => d.grupo === g), ok = D.filter(d => docSem(d).ok).length;
        return haNodo('doc:' + g, 2, '🗂', g || 'Otros', D.length + ' documento(s)', Math.round(ok * 100 / D.length), D.length - ok, () => D.map(d => { const z = docSem(d);
          return haTarea(z.k === 'verde' ? 1 : z.ok || z.k === 'amar' ? .5 : 0, '<b>' + esc(d.nombre) + '</b> <span class="sq-pill" style="--c:' + SEMC[z.k] + ';display:inline-block;border-radius:20px;padding:1px 8px;font-size:11px;color:#fff;background:' + SEMC[z.k] + '">' + z.t + '</span>',
            (d.vence ? 'vence ' + fmt(d.vence) : d.expedido ? 'expedido ' + fmt(d.expedido) : 'sin fecha de vencimiento') + (d.sede && d.sede !== 'Todas' ? ' · ' + esc(d.sede) : '') + (d.nota ? ' · ' + esc(d.nota) : ''),
            (d.url || d.ruta ? haB('docab', d.id, '📄 Abrir', true) : '') + (puede() ? '<label>' + (d.url || d.ruta ? '⬆️ Reemplazar' : '📷 Subir PDF o foto') + '<input type="file" data-hadoc="' + d.id + '" accept="application/pdf,image/*" hidden></label>' + haB('doctodo', '', '✏️ Fechas') : ''));
        }).join('')); }).join('') || '';
  }
  function haEstandares() {
    const ce = { CUMPLE: 'verde', PARCIAL: 'amar', 'NO CUMPLE': 'rojo' };
    return EST7.map(g => { const L = grupo(g), P = L.filter(c => c.estado !== 'CUMPLE' && c.estado !== 'NO APLICA'), todos = HA_ABIERTO.has('est:' + g + ':todos');
      return haNodo('est:' + g, 2, ICO[g] || '📌', g, (L.length ? L.length + ' criterios' : 'por construir · sin criterios cargados') + (L.filter(c => c.estado === 'NO CUMPLE').length ? ' · ' + L.filter(c => c.estado === 'NO CUMPLE').length + ' no cumplen' : ''), pct(L) == null ? 0 : pct(L), P.length, () =>
        (g === 'Talento humano' && window.thpBotonCalidad ? window.thpBotonCalidad() : '') /* v314 · personal persona por persona, de primeras */ + haAudHC(g) + (g === 'Dotación' && window.eqBotonCalidad ? window.eqBotonCalidad() : '') /* v307 · equipos biomédicos */ + (todos ? L : P).map(c => haTarea(c.estado === 'CUMPLE' || c.estado === 'NO APLICA' ? 1 : c.estado === 'PARCIAL' ? .5 : 0, '<b>' + esc(c.id) + '</b> · ' + esc(c.criterio) + haEv(c.id),
          [c.estado.toLowerCase(), c.responsable ? '👤 ' + esc(c.responsable) : '', c.fecha_limite ? '📅 ' + fmt(c.fecha_limite) : '', c.nota ? esc(c.nota) : ''].filter(Boolean).join(' · '),
          (puede() ? ['CUMPLE', 'PARCIAL', 'NO CUMPLE', 'NO APLICA'].map(e => '<button class="es' + (c.estado === e ? ' on ' + (ce[e] || 'gris') : '') + '" data-haa="crit" data-hax="' + esc(c.id) + '" data-hae="' + e + '">' + e.toLowerCase() + '</button>').join('') + haSub(c.id) : '') + haB('critg', g, '✏️ Responsable y fecha'))).join('') +
        (L.length > P.length ? '<p class="ha-ac">' + haB('esttodos', g, todos ? 'Ver solo los pendientes' : 'Ver también los que ya cumplen (' + (L.length - P.length) + ')') + '</p>' : '') || '<p class="ha-vac">Sin criterios cargados.</p>');
    }).join('');
  }
  function haMejoraLista(LL) { /* v308 · antes era haMejora(); ahora pinta solo la lista que le pasen */
    const M = { L: LL || mejRes().L }, N = 60;
    return '<div class="ha-ac" style="margin:4px 0 6px">' + haB('mejtodo', '', '🖨️ Ver e imprimir el plan de mejora') + '</div>' +
      M.L.slice(0, N).map(i => haTarea(i.k === 'verde' ? .5 : 0, '<b>' + esc(i.t) + '</b>' + (i.tipo === 'tar' ? haEv('TAR' + i.x.id) : ''), esc(i.sub) + ' · 👤 ' + (i.resp ? esc(i.resp) : 'sin responsable') + ' · 📅 ' + (i.f ? fmt(i.f) + (i.k === 'rojo' ? ' (vencido)' : '') : 'sin fecha'),
        i.tipo === 'crit' ? haB('critg', i.c.grupo, '🏛 Ir al criterio') : (puede() ? haB('tarok', i.x.id, '✓ Marcar resuelta', true) + '<label>📷 Evidencia y resuelta<input type="file" data-hatar="' + i.x.id + '" accept="image/*,application/pdf" capture="environment" hidden></label>' : ''))).join('') +
      (M.L.length > N ? '<p class="ha-vac">… y ' + (M.L.length - N) + ' más. ' + haB('mejtodo', '', 'Ver todos') + '</p>' : '') || '<p class="ha-vac">Nada pendiente. 🎉</p>';
  }
  /* ---------- v308 · 🔎 auditoría de HC (renglón dentro de «Historia clínica y registros») y 🛠 plan de mejora automático ----------
     haAudHC: renglón que abre mod_audhc.js (muestra, lista de chequeo, informe). planGenerar: llama ami360.q_plan_generar(), que crea
     una acción PM-<criterio> por cada criterio en NO CUMPLE o PARCIAL sin tarea abierta y cierra las de criterios que ya cumplen.
     haMejora: las acciones del plan agrupadas por estándar con avance; lo demás (tareas y puntos sin acción) sigue en «Otras tareas». */
  function haAudHC(g) {
    if (g !== 'Historia clínica y registros') return '';
    const L = (window.audhcUltimas && window.audhcUltimas.length ? window.audhcUltimas : S.aud) || [], u = L[0];
    const v = !u ? 0 : u.estado === 'APROBADA' && (u.pct_global || 0) >= 90 ? 1 : .5;
    return haTarea(v, '<b>🔎 Auditoría de historias clínicas</b>', u ? 'Última: N.º ' + u.id + ' · ' + u.anio + ' · ' + (u.tamano || 0) + ' historias · ' + (u.pct_global == null ? '—' : String(u.pct_global).replace('.', ',') + ' %') + ' · ' + String(u.estado || '').toLowerCase() : 'Todavía no se ha hecho: muestra aleatoria, lista de chequeo e informe.',
      haB('audhc', '', '🔎 Abrir auditorías', true) + (u ? haB('audhcver', u.id, '📄 Ver la N.º ' + u.id) : ''));
  }
  async function planGenerar(b) {
    if (!puede()) return toast('Solo gerencia y calidad.');
    if (b) b.disabled = true;
    const { data, error } = await sb.rpc('q_plan_generar', { p_por: YO.nombre });
    if (b) b.disabled = false; if (error) return toast('No se pudo generar: ' + error.message);
    toast('✓ Plan de mejora al día: ' + (data.creadas || 0) + ' acciones nuevas' + (data.cerradas ? ', ' + data.cerradas + ' cerradas porque el criterio ya cumple' : '') + ' · ' + (data.abiertas || 0) + ' abiertas', 6000);
    HA_ABIERTO.add('mej'); try { await cargar(); } catch (e) {} haPintar();
  }
  const esPM = t => /^PM-/.test(t.ref || '') || t.origen === 'Plan de mejora';
  const ordEje = e => { const i = EST7.indexOf(e); return i < 0 ? 50 : i; };
  function pmEjes() {
    const PM = S.tar.filter(esPM), E = [...new Set(PM.map(t => t.eje || 'Sin estándar'))].sort((a, b) => ordEje(a) - ordEje(b) || a.localeCompare(b));
    return { PM, E: E.map(e => { const L = PM.filter(t => (t.eje || 'Sin estándar') === e).sort((a, b) => (a.estado === 'CUMPLIDA') - (b.estado === 'CUMPLIDA') || (a.fecha_limite || '9999').localeCompare(b.fecha_limite || '9999'));
      const ok = L.filter(t => t.estado === 'CUMPLIDA').length; return { e, L, ok, ab: L.filter(t => t.estado !== 'CUMPLIDA'), venc: L.filter(t => t.estado !== 'CUMPLIDA' && t.fecha_limite && t.fecha_limite < hoyISO()).length, p: L.length ? Math.round(ok * 100 / L.length) : 0 }; }) };
  }
  function haMejora() {
    const P = pmEjes(), ok = P.PM.filter(t => t.estado === 'CUMPLIDA').length, otros = mejRes().L.filter(i => !(i.tipo === 'tar' && esPM(i.x)));
    return '<div class="ha-ac" style="margin:4px 0 6px">' + (puede() ? haB('plangen', '', '🔄 Generar / actualizar plan de mejora', true) : '') + haB('pmimp', '', '🖨️ Imprimir el plan (tabla)') + '</div>' +
      (P.PM.length ? '<p class="ha-vac">' + P.PM.length + ' acciones del plan · ' + ok + ' hechas · avance ' + Math.round(ok * 100 / P.PM.length) + ' %</p>' : '<p class="ha-vac">Todavía no hay acciones del plan. Toque «Generar / actualizar plan de mejora».</p>') +
      P.E.map(x => haNodo('mej:' + x.e, 2, ICO[x.e] || '📌', x.e, x.ok + ' de ' + x.L.length + ' hechas' + (x.venc ? ' · ' + x.venc + ' vencidas' : ''), x.p, x.ab.length, () =>
        x.ab.slice(0, 80).map(t => tpTarea(t, false)).join('') + (x.ab.length > 80 ? '<p class="ha-vac">… y ' + (x.ab.length - 80) + ' más.</p>' : '') + (x.ok ? '<p class="ha-vac">✅ ' + x.ok + ' ya hecha' + (x.ok === 1 ? '' : 's') + '.</p>' : ''))).join('') +
      (otros.length ? haNodo('mej:__otros', 2, '🧩', 'Otras tareas y puntos abiertos', otros.length + ' fuera del plan automático', 0, otros.length, () => haMejoraLista(otros)) : '');
  }
  function pmImprimir() {
    const P = pmEjes(), w = window.open('', '_blank'); if (!w) return toast('Permita las ventanas emergentes.');
    const crit = id => S.crit.find(c => 'PM-' + c.id === id);
    let n = 0;
    w.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Plan de mejora</title><style>@page{size:letter landscape;margin:12mm}body{font-family:Arial;color:#18322c;font-size:11px}.mem{display:flex;align-items:center;gap:10px;border-bottom:3px solid #0f6f5c;padding-bottom:5px}.mem img{height:46px}.mem b{font-size:14px;color:#0f6f5c;flex:1}.mem span{font-size:9.5px;letter-spacing:.12em;border:1px solid #0f6f5c;border-radius:4px;padding:2px 6px;color:#0f6f5c}' +
      'h1{font-size:16px;color:#0f6f5c;margin:8px 0 2px}h2{font-size:12.5px;margin:12px 0 3px;color:#0f6f5c}table{border-collapse:collapse;width:100%}td,th{border:1px solid #bbb;padding:3px 5px;text-align:left;vertical-align:top;font-size:10.5px}th{background:#eef6f3}.ok{color:#13a37f;font-weight:700}.ve{color:#d64545;font-weight:700}</style></head><body>' +
      '<div class="mem"><img src="' + new URL('logo_ami.png', location.href).href + '" alt="" onerror="this.style.display=\'none\'"><b>' + esc(S.cfg.institucion) + ' · Sistema de Gestión de Calidad</b><span>USO INSTITUCIONAL</span></div>' +
      '<h1>Plan de mejora</h1><p>Corte: ' + fmt(hoyISO()) + ' · ' + P.PM.length + ' acciones · ' + P.PM.filter(t => t.estado === 'CUMPLIDA').length + ' hechas. Generado a partir de los criterios en «no cumple» o «parcial» de la autoevaluación (Res. 3100 de 2019).</p>' +
      P.E.map(x => '<h2>' + esc(x.e) + ' · ' + x.ok + ' de ' + x.L.length + ' hechas (' + x.p + ' %)</h2><table><tr><th>#</th><th style="width:30%">Hallazgo</th><th style="width:26%">Acción de mejora</th><th>Responsable</th><th>Fecha límite</th><th>Estado</th><th>Evidencia</th></tr>' +
        x.L.map(t => { const c = crit(t.ref), ev = S.ev.filter(v => v.ref === 'TAR' + t.id).map(v => v.nombre).concat(t.evidencia ? [t.evidencia] : []), venc = t.estado !== 'CUMPLIDA' && t.fecha_limite && t.fecha_limite < hoyISO();
          return '<tr><td>' + (++n) + '</td><td>' + esc(c ? c.id + ' (' + String(c.estado).toLowerCase() + '): ' + c.criterio : (t.detalle || t.titulo)) + '</td><td>' + esc(t.titulo) + '</td><td>' + esc(t.responsable || '') + '</td><td' + (venc ? ' class="ve"' : '') + '>' + fmt(t.fecha_limite) + (venc ? ' (vencida)' : '') + '</td><td' + (t.estado === 'CUMPLIDA' ? ' class="ok"' : '') + '>' + esc(String(t.estado || 'PENDIENTE').toLowerCase()) + '</td><td>' + esc(ev.join(' · ')) + '</td></tr>'; }).join('') + '</table>').join('') +
      '<script>onload=()=>setTimeout(()=>print(),500)<\/script></body></html>');
    w.document.close();
  }
  function haPamec() {
    if (!S.pam.length) return '<p class="ha-vac">Por construir: todavía no hay pasos del PAMEC cargados.</p>';
    return '<div class="ha-ac" style="margin:4px 0 6px">' + haB('pam', '', '🔁 Mover el avance de los pasos') + '</div>' +
      S.pam.map(p => haTarea((p.avance || 0) >= 100 ? 1 : (p.avance || 0) > 0 ? .5 : 0, '<b>Paso ' + p.paso + '. ' + esc(p.nombre) + '</b> · ' + (p.avance || 0) + '%' + haEv('PAMEC' + p.paso), esc(p.que || '') + (p.evidencia ? '<br>' + enl(p.evidencia) : ''), haB('pam', '', 'Avance') + haSub('PAMEC' + p.paso))).join('');
  }
  function haComites() {
    const ca = S.com.filter(c => c.activo !== false);
    if (!ca.length) return '<p class="ha-vac">Por construir: todavía no hay comités cargados.</p>';
    return '<div class="ha-ac" style="margin:4px 0 6px">' + haB('com', '', '👥 Ver comités y actas') + '</div>' +
      ca.map(c => { const e = comEstado(c), n = S.actas.filter(a => a.comite === c.nombre).length;
        return haTarea(e.d == null ? .5 : e.d < 0 ? 0 : 1, '<b>' + esc(c.nombre) + '</b>', (c.norma ? esc(c.norma) + ' · ' : '') + 'cada ' + (c.periodicidad_meses || 1) + ' mes(es) · última ' + fmt(c.ultima) + ' · próxima ' + fmt(e.p) + (e.d != null && e.d < 0 ? ' (atrasado)' : '') + ' · ' + n + ' actas', puede() ? haB('acta', c.nombre, '📝 Levantar acta', e.d != null && e.d < 0) : ''); }).join('');
  }
  function haIndicadores() {
    const I = S.cfg.indicadores || [];
    if (!I.length) return '<p class="ha-vac">Por construir: todavía no hay indicadores configurados.</p>';
    return '<div class="ha-ac" style="margin:4px 0 6px">' + haB('ind', '', '📊 Registrar mediciones') + '</div>' +
      I.map(i => { const m = (i.ID === 'I3' && S.enc[0]) ? { periodo: S.enc[0].mes, resultado: S.enc[0].satisfaccion_global_pct } : S.med.find(x => x.indicador === i.ID), r = m && m.resultado != null ? Number(m.resultado) : null;
        return haTarea(m ? 1 : 0, '<b>' + esc(i.ID) + '</b> ' + esc(i.Indicador || ''), 'meta ' + (i.Meta == null ? '—' : esc(i.Meta)) + ' · último ' + (r == null ? 'sin dato' : (Math.round(r * 100) / 100) + ' (' + esc(m.periodo) + ')') + (i.Periodicidad ? ' · ' + esc(i.Periodicidad) : ''), m || !puede() ? '' : haB('ind', '', 'Medir')); }).join('');
  }
  function haArbol() {
    const V = siete(), H = { srv: haServicios, doc: haPapeles, est: haEstandares, mej: haMejora, pam: haPamec, com: haComites, ind: haIndicadores };
    return V.C.map(x => haNodo(x.k, 1, x.ico, x.n + '. ' + x.t, x.sub, x.p, x.pend, H[x.k])).join('');
  }
  function haHTML() {
    const V = siete(), v = S.cfg.habilita_vence;
    return '<div class="ha" id="haCaja"><div class="ha-top"><div style="flex:1;min-width:200px"><h3>🧾 Visita de habilitación</h3><p>' + esc(S.cfg.institucion) + ' · código REPS ' + esc(S.cfg.codigo_reps || '1704202639') + (v ? ' · habilitación hasta el ' + fmt(v) : '') + '. Toque cada renglón para desplegar sus partes.</p></div><button class="btn sec peq" id="haCerrarT">Cerrar todo</button></div>' +
      '<div class="ha-tot"><div class="' + semH(V.g) + '"><b>' + String(V.g).replace('.', ',') + ' %</b><small>' + V.cu + ' de ' + V.ap + ' criterios de la Res. 3100 cumplen (mismo dato del Centro de mando)</small></div><div class="' + (V.pend ? 'rojo' : 'verde') + '"><b>' + V.pend + '</b><small>pendientes por resolver</small></div></div>' +
      '<div id="haLista">' + haArbol() + '</div><p class="muted" style="font-size:12px;margin:8px 4px 2px">Verde: 90 % o más · ámbar: 60 a 89 % · rojo: menos de 60 %. «Por construir» cuenta 0 %.</p></div>';
  }
  function haPintar() { if (INICIO_SIMPLE) { const y = window.scrollY; simPintarTodo(); window.scrollTo(0, y); return; } const c = $('haCaja'); if (!c) return; const y = window.scrollY; c.outerHTML = haHTML(); haEnlazar(); window.scrollTo(0, y); }
  function haEnlazar(c0) {
    const c = c0 || $('haCaja'); if (!c) return;
    const ct = c.querySelector('#haCerrarT'); if (ct) ct.onclick = () => { HA_ABIERTO.clear(); haPintar(); };
    const srv = id => (S.srv || []).find(s => String(s.id) === String(id)), desde = f => { DESDE = true; f(); };
    c.onclick = async ev => {
      if (ev.target.closest('[data-hacerrar]')) { const r = ev.target.closest('[data-hacerrar]').dataset.hacerrar; [...HA_ABIERTO].forEach(k => { if (k.indexOf(r + ':') === 0 || (r === '__pend' && k.indexOf('__') !== 0)) HA_ABIERTO.delete(k); }); return haPintar(); } /* v306 */
      if (ev.target.closest('[data-tpnuevo]')) return tpNueva(ev.target.closest('.tp-nueva')); /* v306 */
      const t = ev.target.closest('[data-hat]'); if (t) { const id = t.dataset.hat; HA_ABIERTO.has(id) ? HA_ABIERTO.delete(id) : HA_ABIERTO.add(id); return haPintar(); }
      const ver = ev.target.closest('[data-haver]'); if (ver) { ev.preventDefault(); return verEvid(ver.dataset.haver); }
      const b = ev.target.closest('[data-haa]'); if (!b) return; const a = b.dataset.haa, x = b.dataset.hax;
      if (a === 'svcertg') return desde(() => srvCert(null));
      if (a === 'srvtodo' || a === 'srvedit') return desde(servicios);
      if (a === 'srvcert') return desde(() => srvCert(srv(x)));
      if (a === 'srvregla') return desde(() => srvRegla(srv(x)));
      if (a === 'srvevid') return desde(() => srvEvid(srv(x)));
      if (a === 'docab') return abrirDoc((S.doc || []).find(d => String(d.id) === x));
      if (a === 'doctodo') return desde(papeles);
      if (a === 'crit') return guardarCrit(x, { estado: b.dataset.hae }, null);
      if (a === 'critg') return desde(() => criterios(x));
      if (a === 'esttodos') { const k = 'est:' + x + ':todos'; HA_ABIERTO.has(k) ? HA_ABIERTO.delete(k) : HA_ABIERTO.add(k); return haPintar(); }
      if (a === 'mejtodo') return desde(planMejora);
      if (a === 'audhc') return window.audhcAbrir ? window.audhcAbrir() : toast('Recargue la página para ver la auditoría.'); /* v308 */
      if (a === 'audhcver') return window.audhcVer ? window.audhcVer(+x) : toast('Recargue la página para ver la auditoría.');
      if (a === 'plangen') return planGenerar(b);
      if (a === 'pmimp') return pmImprimir();
      if (a === 'tarok') return haTareaOk(x, null);
      if (a === 'pam') return desde(pamec);
      if (a === 'com') return desde(comites);
      if (a === 'acta') return desde(() => acta(x));
      if (a === 'ind') return desde(indicadores);
    };
    c.onchange = async ev => { const f = ev.target; if (!f.files || !f.files[0]) return; const file = f.files[0];
      if (f.dataset.haup) { await subir(f.dataset.haup, file); return haPintar(); }
      if (f.dataset.hadoc) { const d = (S.doc || []).find(z => String(z.id) === f.dataset.hadoc); if (d && await docSubir(d, file)) haPintar(); return; }
      if (f.dataset.hatar) { const n = S.ev.length; await subir('TAR' + f.dataset.hatar, file); if (S.ev.length > n) return haTareaOk(f.dataset.hatar, 'Evidencia subida: ' + file.name); } };
  }
  async function haTareaOk(id, evid) {
    if (!puede()) return toast('Solo gerencia y calidad cierran tareas.');
    let ev = evid; if (ev == null) { ev = prompt('Evidencia (enlace o nota, opcional):', ''); if (ev === null) return; }
    const c = { estado: 'CUMPLIDA', hecha_en: new Date().toISOString(), evidencia: ev || null };
    const { error } = await sb.from('q_tareas').update(c).eq('id', id); if (error) return toast('No se guardó: ' + error.message);
    Object.assign(S.tar.find(t => String(t.id) === String(id)) || {}, c); toast('✓ Tarea resuelta'); pintar();
  }
  /* ---------- v306 · CALIDAD SENCILLA: al abrir Calidad solo se ven 2 renglones desplegables ----------
     «✅ Pendientes de Calidad» (la misma lista de la visita de habilitación: 7 renglones con % y pendientes) y
     «🗓️ Tareas programadas» (q_tareas por semana: vencidas, esta semana, próxima semana, después y sin fecha).
     Se usa en la pantalla «Sistema de calidad» y en el inicio del rol CALIDAD (window.scInicio).
     Nada se borró: los mosaicos, «Llenar rápido», «Vence en 7 días», «Misión», «Plan del año» y «Más herramientas»
     siguen en el código; para volver a verlos basta poner INICIO_SIMPLE = false. */
  const SIM_CSS = `.sim-tit{margin:4px 2px 10px;font-size:20px;color:#0f6f5c}
.ha.sim{padding:8px 8px 6px}.ha.sim>.ha-n>.ha-h{padding:14px 14px;border-left-width:9px}.ha.sim>.ha-n>.ha-h .ha-tx b{font-size:18px}.ha.sim>.ha-n>.ha-h .ha-ic{font-size:24px}
.ha .tp-nueva{border:1px dashed #13a37f;border-radius:12px;padding:8px 10px;margin:6px 0;background:#f7fcfa}.ha .tp-nueva summary{cursor:pointer;font-weight:700;color:#0f6f5c;font-size:14px}
.ha .tp-nueva .tp-f{display:grid;grid-template-columns:1fr 170px 150px auto;gap:6px;margin-top:8px}.ha .tp-nueva input,.ha .tp-nueva select{font:inherit;font-size:14px;padding:7px 8px;border:1px solid #cfe0db;border-radius:9px;min-width:0}
.ha .tp-nueva button{background:#0f6f5c;color:#fff;border:0;border-radius:9px;padding:7px 12px;font-weight:700;cursor:pointer}
@media(max-width:700px){.ha .tp-nueva .tp-f{grid-template-columns:1fr 1fr}.ha .tp-nueva .tp-f input[data-tp="titulo"]{grid-column:1/-1}.ha.sim>.ha-n>.ha-h .ha-tx b{font-size:16px}}`;
  function simCss() {
    if (!document.querySelector('style.sq-css') && !($('t-scal') && $('t-scal').dataset.css)) { document.head.insertAdjacentHTML('beforeend', '<style class="sq-css">' + CSS + '</style>'); if ($('t-scal')) $('t-scal').dataset.css = '1'; }
    if (!document.querySelector('style.ha-css')) document.head.insertAdjacentHTML('beforeend', '<style class="ha-css">' + HA_CSS + '</style>');
    if (!document.querySelector('style.sim-css')) document.head.insertAdjacentHTML('beforeend', '<style class="sim-css">' + SIM_CSS + '</style>');
  }
  const tpDia = (f, n) => { const d = new Date(f + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const tpFecha = f => { if (!f) return 'sin fecha'; const h = hoyISO(); if (f === h) return 'hoy'; if (f === tpDia(h, 1)) return 'mañana'; return new Date(f + 'T12:00:00').toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' }); };
  /* las tareas de q_tareas, agrupadas por semana; pendientes primero y por fecha límite */
  function tpGrupos() {
    const hoy = hoyISO(), l = lunes(), p1 = tpDia(l, 7), p2 = tpDia(l, 14), A = S.tar.filter(t => t.estado !== 'CUMPLIDA').slice().sort((a, b) => (a.fecha_limite || '9999').localeCompare(b.fecha_limite || '9999'));
    const G = [
      { k: 'venc', ico: '⏰', t: 'Vencidas', p: 0, L: A.filter(t => t.fecha_limite && t.fecha_limite < hoy) },
      { k: 'sem', ico: '📅', t: 'Esta semana', p: 60, L: A.filter(t => t.fecha_limite && t.fecha_limite >= hoy && t.fecha_limite < p1) },
      { k: 'prox', ico: '🗓️', t: 'Próxima semana', p: 90, L: A.filter(t => t.fecha_limite && t.fecha_limite >= p1 && t.fecha_limite < p2) },
      { k: 'desp', ico: '🔭', t: 'Después', p: 90, L: A.filter(t => t.fecha_limite && t.fecha_limite >= p2) },
      { k: 'sin', ico: '❔', t: 'Sin fecha límite', p: 60, L: A.filter(t => !t.fecha_limite) }];
    const H = S.tar.filter(t => t.estado === 'CUMPLIDA').slice().sort((a, b) => String(b.hecha_en || '').localeCompare(String(a.hecha_en || ''))).slice(0, 20);
    return { A, G, H, venc: G[0].L.length, sem: G[1].L.length };
  }
  function tpTarea(t, hecha) {
    const hoy = hoyISO(), venc = !hecha && t.fecha_limite && t.fecha_limite < hoy, dd = venc ? Math.round((new Date(hoy + 'T12:00:00') - new Date(t.fecha_limite + 'T12:00:00')) / 864e5) : 0;
    const nota = '👤 ' + (t.responsable ? esc(t.responsable) : '<span style="color:#b03a2e">sin responsable</span>') + ' · 📅 ' + (hecha ? 'hecha ' + fmt(String(t.hecha_en || '').slice(0, 10)) : esc(tpFecha(t.fecha_limite)) + (venc ? ' · <b style="color:#b03a2e">vencida hace ' + dd + ' día' + (dd === 1 ? '' : 's') + '</b>' : '')) +
      ' · ' + esc(String(t.estado || 'PENDIENTE').toLowerCase()) + (t.eje ? ' · ' + esc(t.eje) : '') + (hecha && t.evidencia ? '<br>' + enl(t.evidencia) : '');
    const bt = hecha || !puede() ? '' : haB('tarok', t.id, '✓ Marcar hecha', true) + '<label>📷 Subir evidencia y hecha<input type="file" data-hatar="' + t.id + '" accept="image/*,application/pdf" capture="environment" hidden></label>';
    return haTarea(hecha ? 1 : venc ? 0 : .5, '<b>' + esc(t.titulo) + '</b>' + haEv('TAR' + t.id), nota, bt);
  }
  function tpNuevaHTML() {
    if (!puede()) return '';
    const per = [...new Set((S.per || []).map(p => p.nombre).filter(Boolean))];
    return '<details class="tp-nueva"><summary>➕ Programar una tarea</summary><div class="tp-f"><input data-tp="titulo" placeholder="¿Qué hay que hacer?" aria-label="Tarea" maxlength="300">' +
      '<select data-tp="responsable" aria-label="Responsable"><option value="">Responsable…</option>' + per.map(n => '<option>' + esc(n) + '</option>').join('') + '</select>' +
      '<input type="date" data-tp="fecha" value="' + tpDia(hoyISO(), 7) + '" aria-label="Fecha límite"><button type="button" data-tpnuevo="1">Guardar</button></div></details>';
  }
  async function tpNueva(box) {
    if (!box || !puede()) return; const v = k => (box.querySelector('[data-tp="' + k + '"]') || {}).value || '';
    const titulo = v('titulo').trim(); if (!titulo) return toast('Escriba qué hay que hacer.');
    const b = box.querySelector('[data-tpnuevo]'); b.disabled = true;
    const { data, error } = await sb.from('q_tareas').insert({ titulo, responsable: v('responsable') || null, fecha_limite: v('fecha') || null, eje: 'Calidad', origen: 'Programada en Calidad', por: YO.nombre }).select().single();
    b.disabled = false; if (error) return toast('No se guardó: ' + error.message);
    S.tar.push(data); HA_ABIERTO.add('__tar'); toast('✓ Tarea programada'); haPintar();
  }
  function tpHTML() {
    const R = tpGrupos();
    return haNodo('__tar', 1, '🗓️', 'Tareas programadas', R.A.length ? R.A.length + ' por hacer · ' + (R.venc ? R.venc + ' vencidas · ' : '') + R.sem + ' esta semana' : 'nada por hacer', R.venc ? 0 : R.sem ? 60 : 100, R.A.length, () =>
      tpNuevaHTML() +
      R.G.filter(g => g.L.length).map(g => haNodo('__tar:' + g.k, 2, g.ico, g.t, g.L.length + ' tarea' + (g.L.length === 1 ? '' : 's'), g.p, g.L.length, () => g.L.slice(0, 80).map(t => tpTarea(t, false)).join('') + (g.L.length > 80 ? '<p class="ha-vac">… y ' + (g.L.length - 80) + ' más.</p>' : ''), true)).join('') +
      (R.A.length ? '' : '<p class="ha-vac">No hay tareas pendientes. 🎉</p>') +
      (R.H.length ? haNodo('__tar:hechas', 2, '✅', 'Hechas hace poco', 'las últimas ' + R.H.length, 100, null, () => R.H.map(t => tpTarea(t, true)).join(''), true) : ''), true);
  }
  function simHTML() {
    const V = siete(), v = S.cfg.habilita_vence;
    return '<div class="ha sim" id="haCaja" data-ha="1">' +
      haNodo('__pend', 1, '✅', 'Pendientes de Calidad', V.cu + ' de ' + V.ap + ' criterios de la Res. 3100 cumplen (mismo % del Centro de mando) · REPS ' + (S.cfg.codigo_reps || '1704202639') + (v ? ' · habilitación hasta el ' + fmt(v) : ''), V.g, V.pend, () =>
        haArbol() + '<div class="ha-ac" style="justify-content:space-between;align-items:center;margin:6px 2px 2px"><span class="muted" style="font-size:12px">Verde: 90 % o más · ámbar: 60 a 89 % · rojo: menos de 60 %. «Por construir» cuenta 0 %.</span><button type="button" data-hacerrar="__pend" class="es">Cerrar todo</button></div>') +
      tpHTML() + '</div>';
  }
  /* repinta las 2 listas donde estén (pantalla de calidad e inicio de Erika); se quedan desplegadas donde iban */
  function simPintarTodo() { document.querySelectorAll('[data-scsim]').forEach(h => { h.innerHTML = simHTML(); haEnlazar(h.querySelector('.ha')); }); }
  function haCajaVis() { const L = [...document.querySelectorAll('.ha[data-ha], #haCaja')]; return L.find(x => x.offsetParent !== null) || L[L.length - 1] || null; }
  if (INICIO_SIMPLE) {
    HA_ABIERTO.add('__pend');
    let simT = 0;
    window.scInicio = async function (host) {
      if (!host) return; simCss(); host.setAttribute('data-scsim', '1');
      if (!host.innerHTML.trim()) host.innerHTML = '<p class="muted" style="padding:10px">Cargando los pendientes de calidad…</p>';
      try { if (!S.listo || Date.now() - simT > 30000) { await cargar(); simT = Date.now(); } if (host.isConnected) { host.innerHTML = simHTML() + (window.fefoBoton ? window.fefoBoton() : ''); haEnlazar(host.querySelector('.ha')); } } /* v310: + lista FEFO */
      catch (e) { host.innerHTML = '<div class="aviso nar">No se pudieron cargar los pendientes de calidad: ' + esc(e.message || e) + '</div>'; }
    };
  }
  /* al cerrar cualquier ventanita, la lista se vuelve a pintar con lo último (se queda desplegada donde iba) */
  (function () { let ob = null; const ini = () => { const m = $('tpModal'); if (!m || ob) return; ob = new MutationObserver(() => { if (m.classList.contains('oculto') && !VISTA_VIEJA && (INICIO_SIMPLE ? document.querySelector('[data-scsim]') : $('haCaja'))) haPintar(); }); ob.observe(m, { attributes: true, attributeFilter: ['class'] }); }; if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ini); else ini(); })();
  /* v292 · tablero del día para el rol CALIDAD (pantalla de inicio): solo calidad, nada de caja ni facturación */
  window.scResumen = async function () { await cargar(); return { G: global(), T: tiles(), M: mision(), W: estaSemana(), pend: colaRapida().length, cfg: S.cfg, V: cinco() }; };
  window.scAbrir = function (k) { const go = () => { try { DESDE = false; if (k === 'rapido') return rapido(true); if (k === 'plan') return plan(); if (k) abrir(k); } catch (e) {} }; if (typeof irA === 'function') irA('scal'); let n = 0; const t = setInterval(() => { n++; if (S.listo || n > 40) { clearInterval(t); go(); } }, 250); };
  window.scVisita = () => window.scAbrir('visita');
  window.scVisitaBoton = () => '<button class="cz-m v" data-ico="🧾" data-czvisita="1" style="background:linear-gradient(135deg,#0d5e74,#13a37f)"><span class="ic">🧾</span><b>Visita de habilitación</b><small>Servicios, papeles, estándares, plan de mejora, PAMEC, comités e indicadores</small></button>';
  window.scEntrar = async function () {
    const s = $('t-scal'); if (!s) return;
    if (!s.dataset.css) { document.head.insertAdjacentHTML('beforeend', '<style>' + CSS + '</style>'); s.dataset.css = '1'; }
    s.innerHTML = '<p class="muted" style="padding:20px">Cargando el sistema de calidad…</p>'; S.listo = false;
    try { await cargar(); pintar(); } catch (e) { s.innerHTML = '<div class="aviso nar">No se pudo cargar el sistema de calidad: ' + esc(e.message || e) + '</div>'; }
  };
  /* QR de ronda: ?ronda=CODIGO abre la lista de chequeo apenas la persona inicie sesión */
  const codigo = new URLSearchParams(location.search).get('ronda');
  if (codigo) { let n = 0; const t = setInterval(async () => { n++; if (n > 600) return clearInterval(t); if (typeof YO !== 'undefined' && YO && YO.rol && YO.rol !== 'PENDIENTE') { clearInterval(t); try { await cargar(); } catch (e) {} if (!document.querySelector('.sq-css')) document.head.insertAdjacentHTML('beforeend', '<style class="sq-css">' + CSS + '</style>'); hacerRonda(codigo); try { history.replaceState(null, '', location.pathname); } catch (e) {} } }, 1000); }
})();
