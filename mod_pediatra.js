/* AMI SALUD 360 Nube · PEDIATRÍA + INGRESO DE ESPECIALISTAS NUEVOS (29 dic 2026)
   1) Curvas de crecimiento OMS (Res. 2465 de 2016) en vivo dentro de la historia de pediatría: puntaje Z, clasificación,
      bandas −3 a +3 DE, historial de controles y versión impresa. 2) Desarrollo por hitos y vacunas PAI, visuales.
   3) 4 pacientes de prueba (no se guardan) y curso de inducción de pediatría.
   4) Especialista que entra con invitación (?inv=…): primero sus documentos (bloquea hasta cargarlos), luego firma y registro,
      contrato de prestación de servicios por evento firmado en el 360 y curso.
   5) Gerencia: invitaciones, estado del ingreso, contrato y lista de chequeo de habilitación de pediatría (borrador de autoevaluación).
   No calcula dosis: solo muestra el peso para que la médica decida.
   Base: esp_inv_ver, esp_inv_usar, esp_ingreso_estado, esp_prof_datos, esp_contrato_datos, esp_contrato_firmar, esp_induccion_ok,
   esp_ingreso_ger, hab_check_lista, hab_check_set. Datos OMS en who_lms.js. */
(function () {
  const $ = id => document.getElementById(id);
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const T = (t, ms) => (window.toast ? window.toast(t, ms) : alert(t));
  const yo = () => { try { return YO; } catch (e) { return null; } };
  const ger = () => { const y = yo(); return !!(y && y.rol === 'GERENCIA'); };
  const num = v => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : null; };
  const f1 = (n, d) => n == null ? '' : n.toLocaleString('es-CO', { minimumFractionDigits: d == null ? 1 : d, maximumFractionDigits: d == null ? 1 : d });
  const pesos = v => '$' + Math.round(+v || 0).toLocaleString('es-CO');
  const APP = 'https://gerenciaamisalud-source.github.io/ami360/';

  /* ═════════════ Estilos ═════════════ */
  const css = document.createElement('style');
  css.textContent = `
  .pdC{border:0;border-radius:20px;background:linear-gradient(160deg,#fffaf3,#ffffff 40%);box-shadow:0 8px 30px #d9822b1f,0 1px 0 #f3e2cf inset;padding:14px 14px 10px;margin:10px 0 14px;grid-column:1/-1}
  .pdC h4{margin:0;font-size:16px;color:#9a4f0b;display:flex;align-items:center;gap:8px;flex-wrap:wrap}.pdC h4 small{font-weight:600;color:#a77a52;font-size:12px}
  .pdEd{display:inline-flex;gap:6px;align-items:center;background:#fff;border:1px solid #f2dcc4;border-radius:30px;padding:3px 10px;font-size:12.5px;color:#7a4a1c;font-weight:700}
  .pdIn{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:10px 0 6px}
  .pdIn label{font-size:11.5px;font-weight:800;color:#a2672f;text-transform:uppercase;letter-spacing:.3px;display:block;margin-bottom:2px}
  .pdIn input,.pdIn select{width:100%;box-sizing:border-box;font-size:18px;font-weight:800;border:2px solid #f0d9c0;border-radius:14px;padding:8px 10px;background:#fff;color:#3b2410;transition:border-color .2s,box-shadow .2s}
  .pdIn select{font-size:14px;font-weight:700;padding:10px}
  .pdIn input:focus{outline:0;border-color:#e0832f;box-shadow:0 0 0 4px #e0832f22}
  .pdK{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin:8px 0}
  .pdKc{border-radius:16px;padding:9px 11px;background:#fff;border:2px solid #eee;cursor:pointer;transition:transform .15s,box-shadow .2s,border-color .2s;position:relative;overflow:hidden}
  .pdKc:hover{transform:translateY(-1px);box-shadow:0 6px 16px #0001}.pdKc.on{border-color:var(--pc);box-shadow:0 6px 20px var(--pg)}
  .pdKc small{display:block;font-size:11px;font-weight:800;color:#6d7c78;text-transform:uppercase;letter-spacing:.3px}
  .pdKc b{display:block;font-size:24px;line-height:1.1;color:var(--pc);font-variant-numeric:tabular-nums;margin:3px 0 1px}
  .pdKc span{display:block;font-size:12px;font-weight:700;color:#33413d;line-height:1.25}
  .pdKc i{position:absolute;right:-12px;top:-12px;width:46px;height:46px;border-radius:50%;background:var(--pg);font-style:normal}
  .pdTabs{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}.pdTabs button{border:0;background:#f6ece1;color:#7a4a1c;border-radius:20px;padding:6px 12px;font-weight:800;font-size:12.5px;cursor:pointer}
  .pdTabs button.on{background:linear-gradient(135deg,#e0832f,#d9622b);color:#fff;box-shadow:0 4px 12px #d9622b44}
  .pdG{background:#fff;border-radius:18px;border:1px solid #f1e3d3;padding:6px 6px 0;position:relative}
  .pdG svg{width:100%;height:auto;display:block}
  .pdG .pdPt{transition:transform .55s cubic-bezier(.2,.9,.25,1.2)}
  .pdG .pdHalo{animation:pdHalo 1.8s ease-out infinite;transform-box:fill-box;transform-origin:center}
  @keyframes pdHalo{0%{opacity:.55;transform:scale(.6)}100%{opacity:0;transform:scale(2.2)}}
  .pdG .pdLine{stroke-dasharray:2400;stroke-dashoffset:2400;animation:pdDraw 1.1s ease forwards}@keyframes pdDraw{to{stroke-dashoffset:0}}
  .pdLeg{display:flex;gap:10px;flex-wrap:wrap;font-size:11.5px;color:#5d6f6b;margin:6px 4px 8px}.pdLeg i{display:inline-block;width:12px;height:12px;border-radius:4px;vertical-align:-2px;margin-right:4px}
  .pdNota{font-size:12px;color:#7d6a57;margin:4px 2px 0}
  .pdD{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin-top:8px}
  .pdDa{background:#fff;border:1px solid #efe4f7;border-radius:16px;padding:10px}
  .pdDa h5{margin:0 0 6px;font-size:13.5px;color:#5b3c8f;display:flex;align-items:center;gap:8px}
  .pdRing{--p:0;width:42px;height:42px;border-radius:50%;background:conic-gradient(var(--rc,#13a37f) calc(var(--p)*1%),#eee 0);display:grid;place-items:center;flex:0 0 42px;transition:--p .6s}
  .pdRing::after{content:attr(data-t);width:32px;height:32px;border-radius:50%;background:#fff;display:grid;place-items:center;font-size:11px;font-weight:900;color:#333}
  .pdHi{display:flex;align-items:center;gap:8px;border:1.5px solid #eee;border-radius:12px;padding:6px 8px;margin:4px 0;cursor:pointer;font-size:13px;background:#fff;transition:background .2s,border-color .2s;user-select:none}
  .pdHi em{font-style:normal;font-size:11px;color:#8a8a8a;margin-left:auto;white-space:nowrap}
  .pdHi .ck{width:22px;height:22px;border-radius:7px;border:2px solid #ccd;display:grid;place-items:center;font-size:13px;flex:0 0 22px;background:#fff}
  .pdHi.si{background:#eafaf3;border-color:#9fdcc2}.pdHi.si .ck{background:#13a37f;border-color:#13a37f;color:#fff}
  .pdHi.no{background:#fff1f0;border-color:#f3b8b2}.pdHi.no .ck{background:#d64545;border-color:#d64545;color:#fff}
  .pdHi.vieja:not(.si):not(.no){border-style:dashed}
  .pdSug{margin-top:10px;padding:10px 12px;border-radius:14px;background:#f4effc;font-size:13.5px}
  .pdV{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px;margin-top:8px}
  .pdVe{background:#fff;border:1px solid #dbeef7;border-radius:14px;padding:8px 10px}.pdVe b{font-size:12.5px;color:#1c5d93;display:block;margin-bottom:4px}
  .pdVe.fut{opacity:.55}
  .pdBtn{border:0;border-radius:12px;padding:8px 12px;font-weight:800;cursor:pointer;background:#0f6f5c;color:#fff}.pdBtn.sec{background:#eef3f1;color:#1d3a33}
  @media(max-width:700px){.pdIn{grid-template-columns:repeat(2,minmax(0,1fr))}.pdKc b{font-size:20px}}
  .ingF{position:fixed;inset:0;background:radial-gradient(1200px 600px at 10% -10%,#ffe6cc,transparent),linear-gradient(160deg,#04342b,#0b5446);z-index:8900;overflow:auto;padding:18px 10px}
  .ingB{max-width:920px;margin:0 auto;background:#fff;border-radius:26px;box-shadow:0 30px 80px #0008;overflow:hidden}
  .ingH{padding:22px 24px 16px;background:linear-gradient(135deg,#0f6f5c,#1aa082);color:#fff;position:relative}
  .ingH h2{margin:0;font-size:24px}.ingH p{margin:6px 0 0;opacity:.92}
  .ingS{display:flex;gap:6px;padding:14px 18px;background:#f4faf8;border-bottom:1px solid #e1efea;flex-wrap:wrap}
  .ingS button{flex:1;min-width:150px;border:0;border-radius:14px;padding:10px;background:#fff;color:#365a52;font-weight:800;cursor:pointer;text-align:left;border:2px solid #e1efea}
  .ingS button small{display:block;font-weight:600;color:#7b908b;font-size:11.5px}.ingS button.on{border-color:#0f6f5c;background:#e8f7f2}.ingS button.ok{color:#13a37f}.ingS button:disabled{opacity:.45;cursor:not-allowed}
  .ingC{padding:18px 22px 22px}
  .ingR{display:grid;grid-template-columns:1fr auto;gap:10px;align-items:center;border:1.5px solid #e6efec;border-radius:14px;padding:10px 12px;margin:6px 0;background:#fff}
  .ingR b{font-size:14.5px}.ingR small{display:block;color:#6a7d78;font-size:12px}
  .ingE{font-size:12px;font-weight:800;border-radius:20px;padding:4px 10px;white-space:nowrap}
  .ingUp{display:inline-block;background:#0f6f5c;color:#fff;border-radius:10px;padding:7px 12px;font-weight:800;cursor:pointer;font-size:13px}
  .ingBar{height:10px;background:#eef3f1;border-radius:10px;overflow:hidden;margin:8px 0 12px}.ingBar i{display:block;height:100%;background:linear-gradient(90deg,#13a37f,#5fd3a8);transition:width .5s}
  .ingCt{border:1px solid #dde7e4;border-radius:14px;max-height:52vh;overflow:auto;padding:16px 18px;background:#fff;font:14px/1.55 Georgia,serif;color:#1d2a27}
  .ingCt h3{font:800 15px system-ui;color:#0f6f5c;margin:14px 0 4px}.ingCt p{margin:6px 0;text-align:justify}
  .ingLz{width:100%;height:150px;border:2px dashed #9fcbbd;border-radius:14px;background:#fbfffd;touch-action:none}
  .chkT{width:100%;border-collapse:collapse;font-size:13px}.chkT td,.chkT th{border-bottom:1px solid #eef2f1;padding:6px;text-align:left;vertical-align:top}.chkT select{font-size:12.5px}
  `;
  document.head.appendChild(css);

  /* ═════════════ Motor OMS ═════════════ */
  const W = () => window.WHO_LMS;
  const IND = {
    wfa: { t: 'Peso para la edad', c: 'P/E', y: 'Peso (kg)', x: 'edad' },
    lhfa: { t: 'Talla para la edad', c: 'T/E', y: 'Talla / longitud (cm)', x: 'edad' },
    wflh: { t: 'Peso para la talla', c: 'P/T', y: 'Peso (kg)', x: 'talla' },
    bfa: { t: 'IMC para la edad', c: 'IMC/E', y: 'IMC (kg/m²)', x: 'edad' },
    hcfa: { t: 'Perímetro cefálico para la edad', c: 'PC/E', y: 'Perímetro cefálico (cm)', x: 'edad' }
  };
  const RESTR = { wfa: 1, wflh: 1, wfl: 1, wfh: 1, bfa: 1 };
  function lms(tab, x) {
    if (!tab || !tab.length) return null; if (x < tab[0][0] || x > tab[tab.length - 1][0]) return null;
    let lo = 0, hi = tab.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (tab[m][0] <= x) lo = m; else hi = m; }
    const a = tab[lo], b = tab[hi], t = b[0] === a[0] ? 0 : (x - a[0]) / (b[0] - a[0]);
    return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
  }
  const vz = (p, z) => { const [L, M, S] = p; return Math.abs(L) < 1e-6 ? M * Math.exp(S * z) : M * Math.pow(1 + L * S * z, 1 / L); };
  function zDe(tabKey, sx, x, v, restr) {
    const w = W(); if (!w || !w[tabKey] || v == null) return null; const p = lms(w[tabKey][sx], x); if (!p) return null; const [L, M, S] = p;
    let z = Math.abs(L) < 1e-6 ? Math.log(v / M) / S : (Math.pow(v / M, L) - 1) / (L * S);
    if (restr && z > 3) { const s3 = vz(p, 3), s2 = vz(p, 2); z = 3 + (v - s3) / (s3 - s2); }
    if (restr && z < -3) { const s3 = vz(p, -3), s2 = vz(p, -2); z = -3 - (s3 - v) / (s2 - s3); }
    return (Math.round(z * 100) / 100) || 0;
  }
  /* tabla y eje x de cada indicador según la edad */
  function tablaDe(ind, dias) { if (ind === 'wflh') return dias < 731 ? 'wfl' : 'wfh'; return ind; }
  const CL = { V: ['#13a37f', '#13a37f33'], A: ['#d98a12', '#f2b33d33'], N: ['#e0662f', '#e0662f33'], R: ['#d64545', '#d6454533'], G: ['#7b8b87', '#7b8b8722'] };
  function clasif(ind, z, dias) {
    if (z == null) return null; const m5 = dias < 1826;
    if (dias >= 6570) return ['G', 'Mayor de 18 años: use el IMC de adulto'];
    if (ind === 'wflh') { if (!m5) return ['G', 'No aplica después de los 5 años']; return z > 3 ? ['R', 'Obesidad'] : z > 2 ? ['N', 'Sobrepeso'] : z > 1 ? ['A', 'Riesgo de sobrepeso'] : z >= -1 ? ['V', 'Peso adecuado para la talla'] : z >= -2 ? ['A', 'Riesgo de desnutrición aguda'] : z >= -3 ? ['R', 'Desnutrición aguda moderada'] : ['R', 'Desnutrición aguda severa']; }
    if (ind === 'lhfa') return z >= -1 ? ['V', 'Talla adecuada para la edad'] : z >= -2 ? ['A', 'Riesgo de talla baja'] : ['R', 'Talla baja para la edad o retraso en talla'];
    if (ind === 'hcfa') return z > 2 ? ['R', 'Factor de riesgo para el neurodesarrollo (perímetro alto)'] : z >= -2 ? ['V', 'Normal'] : ['R', 'Factor de riesgo para el neurodesarrollo (perímetro bajo)'];
    if (ind === 'bfa') { if (m5) return z > 3 ? ['R', 'Obesidad'] : z > 2 ? ['N', 'Sobrepeso'] : z > 1 ? ['A', 'Riesgo de sobrepeso'] : ['G', 'No aplica: clasifique con peso para la talla']; return z > 2 ? ['R', 'Obesidad'] : z > 1 ? ['N', 'Sobrepeso'] : z >= -1 ? ['V', 'IMC adecuado para la edad'] : z >= -2 ? ['A', 'Riesgo de delgadez'] : ['R', 'Delgadez']; }
    if (ind === 'wfa') { if (!m5) return ['G', 'Solo de referencia: la Res. 2465 no lo clasifica después de los 5 años']; return z > 1 ? ['G', 'No aplica: verifique con IMC para la edad'] : z >= -1 ? ['V', 'Peso adecuado para la edad'] : z >= -2 ? ['A', 'Riesgo de desnutrición global'] : ['R', 'Desnutrición global']; }
    return null;
  }
  const dEntre = (a, b) => Math.floor((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
  const hoy = () => new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);
  function edadTxt(d) { if (d == null || d < 0) return ''; if (d < 31) return d + ' día' + (d === 1 ? '' : 's'); const m = Math.floor(d / 30.4375); if (m < 24) return m + ' mes' + (m === 1 ? '' : 'es') + (m < 6 ? ' y ' + Math.floor(d - m * 30.4375) + ' d' : ''); const a = Math.floor(m / 12), r = m % 12; return a + ' año' + (a === 1 ? '' : 's') + (r ? ' y ' + r + ' mes' + (r === 1 ? '' : 'es') : ''); }
  const sexoDe = P => /^(f|m$)/i.test(String((P || {}).sexo || '')) && !/^masc/i.test(String((P || {}).sexo || '')) ? 'f' : /^(masc|h)/i.test(String((P || {}).sexo || '')) ? 'm' : null;
  /* Calcula todo con una medición: d = días de edad, sx, peso (kg), talla (cm, ya corregida), pc (cm) */
  function calcular(d, sx, peso, talla, pc) {
    const r = {}; if (d == null || !sx || !W()) return r;
    const imc = peso && talla ? peso / Math.pow(talla / 100, 2) : null;
    const put = (ind, tabKey, x, v) => { const z = zDe(tabKey, sx, x, v, RESTR[ind]); if (z == null) return; r[ind] = { z, cl: clasif(ind, z, d), v, x }; };
    if (peso) put('wfa', 'wfa', d, peso);
    if (talla) put('lhfa', 'lhfa', d, talla);
    if (peso && talla && d < 1826) put('wflh', tablaDe('wflh', d), talla, peso);
    if (imc) put('bfa', 'bfa', d, imc);
    if (pc && d < 1857) put('hcfa', 'hcfa', d, pc);
    r.imc = imc; return r;
  }
  window.pedZ = { calcular, zDe, clasif, edadTxt };

  /* ═════════════ Gráfica SVG (pantalla e impresa) ═════════════ */
  const BANDAS = [[-3, -2, '#fde4e1'], [-2, -1, '#fff0d4'], [-1, 1, '#ddf5ea'], [1, 2, '#fff0d4'], [2, 3, '#fde4e1']];
  const LINEAS = [[-3, '#d64545', 1.6, ''], [-2, '#e8913a', 1.6, ''], [-1, '#9cc9b8', 1, '4 4'], [0, '#13a37f', 2.6, ''], [1, '#9cc9b8', 1, '4 4'], [2, '#e8913a', 1.6, ''], [3, '#d64545', 1.6, '']];
  function rangoDe(ind, d) {
    if (ind === 'wflh') return d < 731 ? { k: 'wfl', a: 45, b: 110, eje: 'Longitud (cm)', u: 'cm' } : { k: 'wfh', a: 65, b: 120, eje: 'Talla (cm)', u: 'cm' };
    if (ind === 'hcfa') return { k: 'hcfa', a: 0, b: 1856, eje: 'Edad', u: 'm' };
    if (ind === 'wfa') return d < 731 ? { k: 'wfa', a: 0, b: 730, eje: 'Edad', u: 'm' } : d < 1826 ? { k: 'wfa', a: 730, b: 1856, eje: 'Edad', u: 'm' } : { k: 'wfa', a: 1826, b: 3652, eje: 'Edad', u: 'a' };
    return d < 731 ? { k: ind, a: 0, b: 730, eje: 'Edad', u: 'm' } : d < 1826 ? { k: ind, a: 730, b: 1856, eje: 'Edad', u: 'm' } : { k: ind, a: 1826, b: 6940, eje: 'Edad', u: 'a' };
  }
  function grafica(ind, sx, d, puntos, actual, opt) {
    opt = opt || {}; const w = W(); const R = rangoDe(ind, d); const tab = w && w[R.k] && w[R.k][sx]; if (!tab) return '<div class="pdNota">Sin tabla OMS para este indicador y edad.</div>';
    const VW = 640, VH = opt.alto || 380, ml = 46, mr = 50, mt = 14, mb = 36, PW = VW - ml - mr, PH = VH - mt - mb;
    const xs = []; const paso = (R.b - R.a) / 80; for (let x = R.a; x <= R.b + 1e-9; x += paso) xs.push(Math.min(x, R.b));
    const cur = z => xs.map(x => { const p = lms(tab, x); return p ? [x, vz(p, z)] : null; }).filter(Boolean);
    const C = {}; [-3, -2, -1, 0, 1, 2, 3].forEach(z => C[z] = cur(z));
    let ymin = Math.min(...C[-3].map(p => p[1])), ymax = Math.max(...C[3].map(p => p[1]));
    const enR = p => p && p.x >= R.a && p.x <= R.b; const P = (puntos || []).filter(enR); if (actual && enR(actual)) P.push(actual);
    P.forEach(p => { ymin = Math.min(ymin, p.v); ymax = Math.max(ymax, p.v); });
    const pad = (ymax - ymin) * .06; ymin = Math.max(0, ymin - pad); ymax += pad;
    const X = x => ml + (x - R.a) / (R.b - R.a) * PW, Y = v => mt + PH - (v - ymin) / (ymax - ymin) * PH;
    const path = L => L.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('');
    let s = '<svg viewBox="0 0 ' + VW + ' ' + VH + '" xmlns="http://www.w3.org/2000/svg" font-family="system-ui,Arial" role="img" aria-label="' + E(IND[ind].t) + '">';
    s += '<rect x="' + ml + '" y="' + mt + '" width="' + PW + '" height="' + PH + '" fill="#fbfcfc"/>';
    BANDAS.forEach(b => { const A = C[b[0]], B = C[b[1]].slice().reverse(); s += '<path d="' + path(A) + B.map(p => 'L' + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('') + 'Z" fill="' + b[2] + '"/>'; });
    /* cuadrícula */
    const yStep = (() => { const r = ymax - ymin; return r > 120 ? 20 : r > 60 ? 10 : r > 30 ? 5 : r > 12 ? 2 : r > 5 ? 1 : 0.5; })();
    for (let v = Math.ceil(ymin / yStep) * yStep; v <= ymax; v += yStep) s += '<line x1="' + ml + '" x2="' + (ml + PW) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '" stroke="#00000010"/><text x="' + (ml - 6) + '" y="' + (Y(v) + 4).toFixed(1) + '" font-size="11" text-anchor="end" fill="#6b7b77">' + (yStep < 1 ? f1(v) : Math.round(v)) + '</text>';
    const ticks = []; if (R.u === 'cm') { for (let x = Math.ceil(R.a / 5) * 5; x <= R.b; x += 5) ticks.push([x, x + '']); } else if (R.u === 'm') { const st = R.b - R.a > 800 ? 182.6 : 60.875; for (let x = R.a; x <= R.b + 1; x += st) { const m = Math.round(x / 30.4375); ticks.push([x, m < 24 || m % 12 ? m + 'm' : (m / 12) + 'a']); } } else { for (let a = Math.ceil(R.a / 365.25); a * 365.25 <= R.b + 1; a++) ticks.push([a * 365.25, a + 'a']); }
    ticks.forEach(t => { s += '<line x1="' + X(t[0]).toFixed(1) + '" x2="' + X(t[0]).toFixed(1) + '" y1="' + mt + '" y2="' + (mt + PH) + '" stroke="#00000009"/><text x="' + X(t[0]).toFixed(1) + '" y="' + (mt + PH + 15) + '" font-size="11" text-anchor="middle" fill="#6b7b77">' + t[1] + '</text>'; });
    s += '<text x="' + (ml + PW / 2) + '" y="' + (VH - 4) + '" font-size="11.5" text-anchor="middle" fill="#4f625d" font-weight="700">' + E(R.eje) + '</text>';
    s += '<text transform="rotate(-90)" x="' + (-(mt + PH / 2)) + '" y="12" font-size="11.5" text-anchor="middle" fill="#4f625d" font-weight="700">' + E(IND[ind].y) + '</text>';
    LINEAS.forEach(l => { const L = C[l[0]]; s += '<path d="' + path(L) + '" fill="none" stroke="' + l[1] + '" stroke-width="' + l[2] + '"' + (l[3] ? ' stroke-dasharray="' + l[3] + '"' : '') + (opt.anim ? ' class="pdLine"' : '') + '/>'; if (l[0] % 1 === 0 && Math.abs(l[0]) !== 1) { const u = L[L.length - 1]; s += '<text x="' + (X(u[0]) + 5).toFixed(1) + '" y="' + (Y(u[1]) + 4).toFixed(1) + '" font-size="11" font-weight="800" fill="' + l[1] + '">' + (l[0] > 0 ? '+' : '') + l[0] + '</text>'; } });
    /* historial */
    const H = P.filter(p => !p.actual).sort((a, b) => a.x - b.x);
    const todos = H.concat(actual && enR(actual) ? [actual] : []).sort((a, b) => (a.d || a.x) - (b.d || b.x));
    if (todos.length > 1) s += '<path d="' + todos.map((p, i) => (i ? 'L' : 'M') + X(p.x).toFixed(1) + ' ' + Y(p.v).toFixed(1)).join('') + '" fill="none" stroke="#3a5bd9" stroke-width="2" stroke-dasharray="1 0" opacity=".65"/>';
    H.forEach(p => { s += '<circle cx="' + X(p.x).toFixed(1) + '" cy="' + Y(p.v).toFixed(1) + '" r="4.5" fill="#fff" stroke="#3a5bd9" stroke-width="2.2"><title>' + E(p.lbl || '') + '</title></circle>'; });
    if (actual && enR(actual)) { const col = (CL[actual.cl] || CL.G)[0]; s += '<g class="pdPt" data-pt="1" style="transform:translate(' + X(actual.x).toFixed(1) + 'px,' + Y(actual.v).toFixed(1) + 'px)">' + (opt.estatico ? '' : '<circle r="9" fill="' + col + '" class="pdHalo"/>') + '<circle r="7.5" fill="' + col + '" stroke="#fff" stroke-width="2.5"/></g>'; }
    else if (actual) s += '<text x="' + (ml + PW / 2) + '" y="' + (mt + 22) + '" text-anchor="middle" font-size="12" fill="#b3261e">La medición queda fuera de esta gráfica</text>';
    s += '</svg>'; return s;
  }

  /* ═════════════ Panel de crecimiento dentro de la historia ═════════════ */
  const ST = { ind: null, firma: '' };
  const ctx = () => (window.hcCtx ? window.hcCtx() : null);
  const esPed = c => c && c.h && /pediatr/i.test(c.h.especialidad || c.esp || '');
  const inp = k => document.querySelector('#hcMain [data-k="' + k + '"]') || document.querySelector('[data-k="' + k + '"]');
  function fechaMed(c) { const h = c.h || {}; return h.estado === 'FIRMADA' && h.firmada_en ? String(h.firmada_en).slice(0, 10) : h.creado && !h.demo ? new Date(h.creado).toLocaleDateString('en-CA') : hoy(); }
  function medidas(c) {
    const s = (c.h.contenido || {}).signos_vitales || {}, d = (c.h.contenido || {}).esp || {};
    let peso = num(s.peso), talla = num(s.talla), pc = num(d.pc);
    if (peso && peso >= 300) peso = peso / 1000; if (talla && talla < 3) talla = talla * 100;
    return { peso, talla, pc };
  }
  function historial(c, sx, fn) {
    const L = [];
    (c.previas || []).forEach(h => { const cc = h.contenido || {}; const s = cc.signos_vitales || {}, e = cc.esp || {}; const f = String(h.firmada_en || h.creado || '').slice(0, 10); if (!f || !fn) return; const d = dEntre(fn, f); if (d < 0 || d > 6940) return;
      let peso = num(s.peso), talla = num(s.talla); const pc = num(e.pc); if (peso && peso >= 300) peso /= 1000; if (talla && talla < 3) talla *= 100;
      if (peso || talla || pc) L.push({ d, f, peso, talla, pc }); });
    return L.sort((a, b) => a.d - b.d);
  }
  function puntosDe(ind, hist, d, sx) {
    return hist.map(m => { const imc = m.peso && m.talla ? m.peso / Math.pow(m.talla / 100, 2) : null; const lbl = m.f.split('-').reverse().join('/') + ' · ' + edadTxt(m.d);
      if (ind === 'wfa' && m.peso) return { x: m.d, v: m.peso, d: m.d, lbl };
      if (ind === 'lhfa' && m.talla) return { x: m.d, v: m.talla, d: m.d, lbl };
      if (ind === 'bfa' && imc) return { x: m.d, v: imc, d: m.d, lbl };
      if (ind === 'hcfa' && m.pc) return { x: m.d, v: m.pc, d: m.d, lbl };
      if (ind === 'wflh' && m.peso && m.talla && (m.d < 731) === (d < 731)) return { x: m.talla, v: m.peso, d: m.d, lbl };
      return null; }).filter(Boolean);
  }
  function estadoActual(c) {
    const P = c.pac || {}, sx = sexoDe(P), fn = P.fecha_nac, fm = fechaMed(c), d = fn ? dEntre(fn, fm) : null;
    const cc = c.h.contenido || (c.h.contenido = {}); const cr = cc.crec || {}; const m = medidas(c);
    const pos = cr.posicion || (d != null && d < 731 ? 'acostado' : 'de pie');
    let tallaC = m.talla; if (tallaC && d != null) { if (d < 731 && pos === 'de pie') tallaC += 0.7; if (d >= 731 && pos === 'acostado') tallaC -= 0.7; }
    const r = calcular(d, sx, m.peso, tallaC, m.pc);
    return { P, sx, fn, fm, d, m, tallaC, pos, r, hist: fn ? historial(c, sx, fn) : [] };
  }
  function kpis(S) {
    const orden = ['wflh', 'lhfa', 'bfa', 'wfa', 'hcfa'];
    return orden.filter(k => !(k === 'hcfa' && S.d >= 1857) && !(k === 'wflh' && S.d >= 1826) && !(k === 'wfa' && S.d >= 3653)).map(k => { const x = S.r[k], col = x ? (CL[x.cl[0]] || CL.G) : CL.G;
      return '<div class="pdKc' + (ST.ind === k ? ' on' : '') + '" data-pdi="' + k + '" style="--pc:' + col[0] + ';--pg:' + col[1] + '"><i></i><small>' + IND[k].c + ' · ' + E(IND[k].t) + '</small><b>' + (x ? (x.z > 0 ? '+' : '') + f1(x.z, 2) : '—') + '</b><span>' + (x ? E(x.cl[1]) : 'Falta el dato') + '</span></div>'; }).join('');
  }
  function panelHTML(c, S, ro) {
    const dis = ro ? ' disabled' : '';
    if (!S.fn || !S.sx) return '<div class="pdC" id="pdCre"><h4>📈 Curvas de crecimiento OMS</h4><p class="pdNota">Para graficar se necesitan la <b>fecha de nacimiento</b> y el <b>sexo</b> del niño en la ficha del paciente.</p></div>';
    if (!ST.ind || (ST.ind === 'hcfa' && S.d >= 1857) || (ST.ind === 'wflh' && S.d >= 1826)) ST.ind = S.d < 1826 ? 'wflh' : 'bfa';
    return '<div class="pdC" id="pdCre"><h4>📈 Crecimiento · patrones OMS <small>Res. 2465 de 2016</small><span class="pdEd">🧒 ' + E(edadTxt(S.d)) + '</span><span class="pdEd">' + (S.sx === 'f' ? '♀ Niña' : '♂ Niño') + '</span>' + (S.hist.length ? '<span class="pdEd">🕘 ' + S.hist.length + ' control(es) anteriores</span>' : '') + '</h4>' +
      '<div class="pdIn"><div><label for="pdPeso">Peso (kg)</label><input id="pdPeso" inputmode="decimal" placeholder="0,0"' + dis + ' value="' + E(S.m.peso != null ? String(S.m.peso).replace('.', ',') : '') + '"></div>' +
      '<div><label for="pdTalla">' + (S.d < 731 ? 'Longitud' : 'Talla') + ' (cm)</label><input id="pdTalla" inputmode="decimal" placeholder="0,0"' + dis + ' value="' + E(S.m.talla != null ? String(S.m.talla).replace('.', ',') : '') + '"></div>' +
      '<div><label for="pdPc">Perímetro cefálico (cm)</label><input id="pdPc" inputmode="decimal" placeholder="' + (S.d < 1857 ? '0,0' : 'No aplica') + '"' + dis + ' value="' + E(S.m.pc != null ? String(S.m.pc).replace('.', ',') : '') + '"></div>' +
      '<div><label for="pdPos">Se midió</label><select id="pdPos"' + dis + '><option' + (S.pos === 'acostado' ? ' selected' : '') + '>acostado</option><option' + (S.pos === 'de pie' ? ' selected' : '') + '>de pie</option></select></div></div>' +
      '<div class="pdK" id="pdK">' + kpis(S) + '</div>' +
      '<div class="pdTabs" id="pdTabs">' + Object.keys(IND).filter(k => !(k === 'hcfa' && S.d >= 1857) && !(k === 'wflh' && S.d >= 1826) && !(k === 'wfa' && S.d >= 3653)).map(k => '<button type="button" data-pdt="' + k + '" class="' + (ST.ind === k ? 'on' : '') + '">' + IND[k].c + '</button>').join('') + '</div>' +
      '<div class="pdG" id="pdG"></div><div class="pdLeg"><span><i style="background:#ddf5ea"></i>−1 a +1 DE</span><span><i style="background:#fff0d4"></i>±1 a ±2</span><span><i style="background:#fde4e1"></i>±2 a ±3</span><span><i style="background:#fff;border:2px solid #3a5bd9"></i>Controles anteriores</span><span><i style="background:#13a37f;border-radius:50%"></i>Hoy</span></div>' +
      '<p class="pdNota">' + (S.r.imc ? 'IMC ' + f1(S.r.imc) + ' kg/m² · ' : '') + (S.tallaC && S.tallaC !== S.m.talla ? 'Talla corregida OMS ' + f1(S.tallaC) + ' cm (±0,7 por la posición) · ' : '') + 'El puntaje Z y la clasificación pasan solos a la tabla «Clasificación nutricional (OMS)» y a la historia impresa. El sistema no calcula dosis: el peso es para que usted decida.</p></div>';
  }
  function pintarGraf(S, anim) {
    const g = $('pdG'); if (!g) return; const k = ST.ind, x = S.r[k];
    const act = x ? { x: x.x, v: x.v, cl: x.cl[0], actual: true, d: S.d } : null;
    g.innerHTML = grafica(k, S.sx, S.d, puntosDe(k, S.hist, S.d, S.sx), act, { anim });
    ST.firma = k + '|' + S.d + '|' + S.sx + '|' + S.hist.length;
  }
  function moverPunto(S) {
    const k = ST.ind, firma = k + '|' + S.d + '|' + S.sx + '|' + S.hist.length; const g = $('pdG'); if (!g) return;
    const x = S.r[k]; const pt = g.querySelector('[data-pt]');
    if (firma !== ST.firma || !x || !pt) return pintarGraf(S, false);
    /* re-calcula solo la posición: se vuelve a dibujar en memoria y se toma la transformación nueva para que el punto se deslice */
    const tmp = document.createElement('div'); tmp.innerHTML = grafica(k, S.sx, S.d, puntosDe(k, S.hist, S.d, S.sx), { x: x.x, v: x.v, cl: x.cl[0], actual: true, d: S.d }, {});
    const np = tmp.querySelector('[data-pt]'); const vb1 = g.querySelector('svg'), vb2 = tmp.querySelector('svg');
    const ejesIguales = vb1 && vb2 && [...vb1.querySelectorAll('text')].slice(0, 6).map(t => t.textContent).join() === [...vb2.querySelectorAll('text')].slice(0, 6).map(t => t.textContent).join();
    if (!np || !ejesIguales) return pintarGraf(S, false);
    pt.style.transform = np.style.transform; const col = (CL[x.cl[0]] || CL.G)[0]; pt.querySelectorAll('circle').forEach(cc => cc.setAttribute('fill', col));
  }
  function guardarDerivados(c, S) {
    const cc = c.h.contenido; if (!cc) return; const kt = window.HCF && window.HCF.kt; const ro = c.h.estado === 'FIRMADA' || c.h.demo && false;
    cc.crec = Object.assign(cc.crec || {}, { v: 1, sexo: S.sx, fecha_nac: S.fn, fecha: S.fm, dias: S.d, posicion: S.pos, peso: S.m.peso, talla: S.m.talla, talla_corr: S.tallaC, pc: S.m.pc, imc: S.r.imc ? Math.round(S.r.imc * 10) / 10 : null,
      z: Object.fromEntries(Object.keys(IND).filter(k => S.r[k]).map(k => [k, { z: S.r[k].z, cl: S.r[k].cl[1], c: S.r[k].cl[0] }])), hist: S.hist.slice(-12) });
    if (ro || !kt) return;
    const MAP = [['wflh', 'Peso para la talla'], ['lhfa', 'Talla para la edad'], ['bfa', 'IMC para la edad'], ['hcfa', 'Perímetro cefálico para la edad']];
    MAP.forEach(([k, fila]) => { const x = S.r[k]; [['Desviación estándar', x ? (x.z > 0 ? '+' : '') + f1(x.z, 2) : ''], ['Clasificación', x ? x.cl[1] : '']].forEach(([col, val]) => { const el = inp('esp.' + kt('nutri', fila, col)); if (el && el.value !== val && (val || el.dataset.pdAuto)) { el.value = val; el.dataset.pdAuto = '1'; el.dispatchEvent(new Event('input', { bubbles: true })); } }); });
  }
  function sincroniza(origen) {
    const c = ctx(); if (!esPed(c)) return; const S = estadoActual(c); const k = $('pdK'); if (!k) return;
    k.innerHTML = kpis(S); ligarKpis(); moverPunto(S); guardarDerivados(c, S);
    const nota = $('pdCre') && $('pdCre').querySelector('.pdNota:last-child'); if (nota) nota.innerHTML = (S.r.imc ? 'IMC ' + f1(S.r.imc) + ' kg/m² · ' : '') + (S.tallaC && S.tallaC !== S.m.talla ? 'Talla corregida OMS ' + f1(S.tallaC) + ' cm (±0,7 por la posición) · ' : '') + 'El puntaje Z y la clasificación pasan solos a la tabla «Clasificación nutricional (OMS)» y a la historia impresa. El sistema no calcula dosis: el peso es para que usted decida.';
    if (origen !== 'panel') ['Peso', 'Talla', 'Pc'].forEach((n, i) => { const el = $('pd' + n); const v = [S.m.peso, S.m.talla, S.m.pc][i]; if (el && document.activeElement !== el) el.value = v != null ? String(v).replace('.', ',') : ''; });
  }
  function ligarKpis() { document.querySelectorAll('[data-pdi]').forEach(b => b.onclick = () => { ST.ind = b.dataset.pdi; document.querySelectorAll('[data-pdt]').forEach(t => t.classList.toggle('on', t.dataset.pdt === ST.ind)); document.querySelectorAll('[data-pdi]').forEach(t => t.classList.toggle('on', t.dataset.pdi === ST.ind)); const c = ctx(); if (c) pintarGraf(estadoActual(c), true); }); }
  function montarCrec() {
    const c = ctx(); if (!esPed(c) || !c.h) return; if ($('pdCre')) return;
    const grupo = [...document.querySelectorAll('#hcMain .hfG')].find(g => /Crecimiento, vacunas y alimentación/.test((g.querySelector('.hfT') || {}).textContent || '')); if (!grupo) return;
    const ro = c.h.estado === 'FIRMADA'; const S = estadoActual(c);
    grupo.insertAdjacentHTML('beforebegin', panelHTML(c, S, ro)); pintarGraf(S, true); ligarKpis();
    document.querySelectorAll('[data-pdt]').forEach(b => b.onclick = () => { ST.ind = b.dataset.pdt; document.querySelectorAll('[data-pdt]').forEach(t => t.classList.toggle('on', t === b)); document.querySelectorAll('[data-pdi]').forEach(t => t.classList.toggle('on', t.dataset.pdi === ST.ind)); pintarGraf(estadoActual(ctx()), true); });
    if (!ro) {
      const espejo = (id, k) => { const el = $(id); if (!el) return; el.oninput = () => { const o = inp(k); const v = el.value.trim(); if (o) { o.value = v; o.dispatchEvent(new Event('input', { bubbles: true })); } else { /* casilla no visible: se guarda directo */ const cc = ctx().h.contenido; const [a, b] = k.split('.'); cc[a] = cc[a] || {}; cc[a][b] = v; window.hcGuardarYa && window.hcGuardarYa(); } sincroniza('panel'); }; };
      espejo('pdPeso', 'signos_vitales.peso'); espejo('pdTalla', 'signos_vitales.talla'); espejo('pdPc', 'esp.pc');
      $('pdPos').onchange = () => { const cc = ctx().h.contenido; cc.crec = Object.assign(cc.crec || {}, { posicion: $('pdPos').value }); sincroniza('panel'); window.hcGuardarYa && window.hcGuardarYa(); };
    }
    guardarDerivados(c, S);
  }
  /* cualquier cambio en peso, talla o perímetro (escrito, dictado o pegado) mueve el punto */
  document.addEventListener('input', ev => { const k = ev.target && ev.target.dataset && ev.target.dataset.k; if (k && /^(signos_vitales\.(peso|talla)|esp\.pc)$/.test(k) && $('pdCre')) sincroniza('form'); });

  /* ═════════════ Desarrollo por hitos (visual) ═════════════ */
  const HITOS = {
    'Motricidad gruesa': [[2, 'Levanta la cabeza boca abajo'], [4, 'Sostiene la cabeza firme'], [6, 'Se voltea solo'], [9, 'Se sienta sin apoyo'], [10, 'Gatea'], [12, 'Se para con apoyo'], [15, 'Camina solo'], [24, 'Corre'], [30, 'Salta con los dos pies'], [48, 'Se para en un pie 2 segundos'], [60, 'Salta en un pie']],
    'Motricidad fina': [[2, 'Sigue objetos con la mirada'], [4, 'Junta las manos en la línea media'], [6, 'Agarra y pasa objetos de una mano a otra'], [9, 'Pinza inferior (pulgar y dedos)'], [12, 'Pinza fina (pulgar e índice)'], [18, 'Torre de 3 cubos'], [24, 'Torre de 6 cubos'], [30, 'Copia una línea vertical'], [36, 'Copia un círculo'], [48, 'Copia una cruz'], [60, 'Dibuja una persona con 6 partes']],
    'Audición y lenguaje': [[1, 'Reacciona a los sonidos'], [2, 'Vocaliza (gorjeos)'], [6, 'Balbucea (ba-ba, ma-ma)'], [9, 'Entiende «no» y su nombre'], [12, 'Dice mamá o papá con sentido'], [18, 'Dice 10 a 20 palabras'], [24, 'Une 2 palabras'], [30, 'Frases de 3 palabras'], [36, 'Dice su nombre y edad'], [48, 'Cuenta historias cortas'], [60, 'Habla claro y sigue 3 órdenes']],
    'Personal y social': [[2, 'Sonrisa social'], [4, 'Reconoce a la mamá'], [9, 'Extraña a los desconocidos'], [12, 'Aplaude y dice adiós'], [18, 'Come solo con cuchara'], [24, 'Imita tareas de la casa'], [36, 'Juega con otros niños'], [36, 'Controla esfínteres de día'], [48, 'Se viste solo con ayuda mínima'], [60, 'Juega con reglas']]
  };
  const hid = (a, i) => a.split(' ')[0].slice(0, 4) + i;
  function desarrolloHTML(c, d, ro) {
    const mes = d / 30.4375; const cr = (c.h.contenido.crec = c.h.contenido.crec || {}); const hi = cr.hitos || {};
    if (mes > 72) return '<div class="pdC" id="pdDes" style="background:linear-gradient(160deg,#f7f3ff,#fff 40%)"><h4 style="color:#5b3c8f">🧩 Desarrollo</h4><p class="pdNota">Mayor de 6 años: valore rendimiento escolar, relaciones, sueño, pantallas, salud mental y maduración sexual (Tanner) en las casillas de abajo.</p></div>';
    const areas = Object.keys(HITOS).map(a => { const L = HITOS[a].map((h, i) => ({ id: hid(a, i), m: h[0], t: h[1] })).filter(h => h.m <= Math.max(mes + 3, 2)); const esp = L.filter(h => h.m <= mes); const ok = esp.filter(h => hi[h.id] === 1).length; const p = esp.length ? Math.round(100 * ok / esp.length) : 100;
      return '<div class="pdDa"><h5><span class="pdRing" style="--p:' + p + ';--rc:' + (p >= 100 ? '#13a37f' : p >= 70 ? '#e3a21a' : '#d64545') + '" data-t="' + p + '%"></span>' + E(a) + '</h5>' + L.map(h => '<div class="pdHi' + (hi[h.id] === 1 ? ' si' : hi[h.id] === 0 ? ' no' : '') + (h.m <= mes - 3 ? ' vieja' : '') + '" data-hi="' + h.id + '"' + (ro ? ' style="pointer-events:none"' : '') + '><span class="ck">' + (hi[h.id] === 1 ? '✓' : hi[h.id] === 0 ? '✕' : '') + '</span>' + E(h.t) + '<em>' + (h.m < 24 ? h.m + ' m' : (h.m / 12) + ' a') + (h.m > mes ? ' · próximo' : '') + '</em></div>').join('') + '</div>'; }).join('');
    return '<div class="pdC" id="pdDes" style="background:linear-gradient(160deg,#f7f3ff,#fff 40%)"><h4 style="color:#5b3c8f">🧩 Desarrollo por hitos <small>toque una vez = lo hace · dos veces = no lo hace · tres = sin evaluar · Res. 3280 de 2018</small></h4><div class="pdD">' + areas + '</div><div class="pdSug" id="pdSugD"></div></div>';
  }
  function sugerenciaDes(c, d) {
    const mes = d / 30.4375, hi = (c.h.contenido.crec || {}).hitos || {}, R = {};
    Object.keys(HITOS).forEach(a => { const L = HITOS[a].map((h, i) => ({ id: hid(a, i), m: h[0], t: h[1] })).filter(h => h.m <= mes); const viejos = L.filter(h => h.m <= mes - 3 && hi[h.id] === 0), nuevos = L.filter(h => h.m > mes - 3 && hi[h.id] === 0), sin = L.filter(h => hi[h.id] == null);
      R[a] = { res: viejos.length ? 'Con alerta' : nuevos.length ? 'En riesgo' : sin.length === L.length ? 'No evaluado' : sin.length ? 'No evaluado' : 'Esperado para la edad', falta: viejos.concat(nuevos).map(h => h.t), sin: sin.length }; });
    return R;
  }
  function pintarSugD(c, d, ro) {
    const b = $('pdSugD'); if (!b) return; const R = sugerenciaDes(c, d);
    b.innerHTML = '<b>Sugerencia (usted decide):</b> ' + Object.keys(R).map(a => E(a) + ': <b style="color:' + ({ 'Esperado para la edad': '#13a37f', 'En riesgo': '#c98200', 'Con alerta': '#d64545' }[R[a].res] || '#777') + '">' + R[a].res + '</b>' + (R[a].sin && R[a].res !== 'No evaluado' ? ' <small>(' + R[a].sin + ' sin evaluar)</small>' : '')).join(' · ') + (ro ? '' : ' <button type="button" class="pdBtn" id="pdPasaD" style="margin-left:6px">Pasar a la historia</button>');
    if ($('pdPasaD')) $('pdPasaD').onclick = () => { const kt = window.HCF.kt; Object.keys(R).forEach(a => { if (R[a].res === 'No evaluado') return; const s = inp('esp.' + kt('desarrollo', a, 'Resultado')), o = inp('esp.' + kt('desarrollo', a, 'Observación')); if (s) { s.value = R[a].res; s.dispatchEvent(new Event('input', { bubbles: true })); } if (o) { o.value = R[a].falta.length ? 'No logra: ' + R[a].falta.join(', ').toLowerCase() : 'Hitos de la edad logrados'; o.dispatchEvent(new Event('input', { bubbles: true })); } }); T('✅ Desarrollo pasado a la tabla «Áreas del desarrollo»'); };
  }
  function montarDes() {
    const c = ctx(); if (!esPed(c) || $('pdDes')) return; const P = c.pac || {}; if (!P.fecha_nac) return; const d = dEntre(P.fecha_nac, fechaMed(c)); if (d < 0) return;
    const grupo = [...document.querySelectorAll('#hcMain .hfG')].find(g => /^Desarrollo$/.test(((g.querySelector('.hfT') || {}).textContent || '').trim())); if (!grupo) return;
    const ro = c.h.estado === 'FIRMADA'; grupo.insertAdjacentHTML('beforebegin', desarrolloHTML(c, d, ro)); pintarSugD(c, d, ro);
    document.querySelectorAll('[data-hi]').forEach(el => el.onclick = () => { const cr = ctx().h.contenido.crec = ctx().h.contenido.crec || {}; const hi = cr.hitos = cr.hitos || {}; const v = hi[el.dataset.hi]; hi[el.dataset.hi] = v === 1 ? 0 : v === 0 ? undefined : 1; if (hi[el.dataset.hi] === undefined) delete hi[el.dataset.hi];
      el.classList.toggle('si', hi[el.dataset.hi] === 1); el.classList.toggle('no', hi[el.dataset.hi] === 0); el.querySelector('.ck').textContent = hi[el.dataset.hi] === 1 ? '✓' : hi[el.dataset.hi] === 0 ? '✕' : '';
      const caja = el.closest('.pdDa'), it = [...caja.querySelectorAll('[data-hi]')].filter(x => !/próximo/.test(x.textContent)), ok = it.filter(x => x.classList.contains('si')).length, p = it.length ? Math.round(100 * ok / it.length) : 100, rg = caja.querySelector('.pdRing'); rg.style.setProperty('--p', p); rg.style.setProperty('--rc', p >= 100 ? '#13a37f' : p >= 70 ? '#e3a21a' : '#d64545'); rg.dataset.t = p + '%';
      pintarSugD(ctx(), d, false); clearTimeout(ST.tg); ST.tg = setTimeout(() => window.hcGuardarYa && window.hcGuardarYa(), 900); });
  }

  /* ═════════════ Vacunas PAI (referencia visual) ═════════════ */
  const PAI = [[0, 'Recién nacido', ['BCG', 'Hepatitis B']], [2, '2 meses', ['Pentavalente 1', 'Polio 1', 'Rotavirus 1', 'Neumococo 1']], [4, '4 meses', ['Pentavalente 2', 'Polio 2', 'Rotavirus 2', 'Neumococo 2']], [6, '6 meses', ['Pentavalente 3', 'Polio 3', 'Influenza 1']], [7, '7 meses', ['Influenza 2']], [12, '12 meses', ['Triple viral (SRP) 1', 'Varicela 1', 'Neumococo refuerzo', 'Hepatitis A']], [18, '18 meses', ['DPT refuerzo 1', 'Polio refuerzo 1', 'Fiebre amarilla', 'Triple viral (SRP) refuerzo']], [60, '5 años', ['DPT refuerzo 2', 'Polio refuerzo 2', 'Varicela 2']], [108, '9 años en adelante', ['VPH (niñas y niños 9 a 17 años)']]];
  function montarVac() {
    const c = ctx(); if (!esPed(c) || $('pdVac')) return; const P = c.pac || {}; if (!P.fecha_nac) return; const d = dEntre(P.fecha_nac, fechaMed(c)), mes = d / 30.4375; if (d < 0) return;
    const sel = inp('esp.vacunas'); if (!sel) return; const grupo = sel.closest('.hfG'); if (!grupo) return; const ro = c.h.estado === 'FIRMADA';
    const cr = c.h.contenido.crec = c.h.contenido.crec || {}; const va = cr.vac || {};
    grupo.insertAdjacentHTML('beforebegin', '<div class="pdC" id="pdVac" style="background:linear-gradient(160deg,#eef7ff,#fff 40%)"><h4 style="color:#1c5d93">💉 Vacunas según el carné <small>referencia del esquema PAI: confirme con el carné y los lineamientos vigentes del Ministerio</small></h4><div class="pdV">' +
      PAI.map(([m, t, L]) => '<div class="pdVe' + (m > mes ? ' fut' : '') + '"><b>' + E(t) + (m > mes ? ' · más adelante' : '') + '</b>' + L.map(v => { const id = m + '|' + v; return '<div class="pdHi' + (va[id] === 1 ? ' si' : va[id] === 0 ? ' no' : '') + '" data-va="' + E(id) + '"' + (ro || m > mes ? ' style="pointer-events:none"' : '') + '><span class="ck">' + (va[id] === 1 ? '✓' : va[id] === 0 ? '✕' : '') + '</span>' + E(v) + '</div>'; }).join('') + '</div>').join('') + '</div>' + (ro ? '' : '<div class="pdSug" style="background:#eef6fd"><span id="pdVacR"></span> <button type="button" class="pdBtn" id="pdPasaV" style="margin-left:6px;background:#1c5d93">Pasar a la historia</button></div>') + '</div>');
    const resumen = () => { const vencidas = PAI.filter(p => p[0] <= mes).flatMap(p => p[2].map(v => p[0] + '|' + v)); const no = vencidas.filter(id => va[id] === 0), sin = vencidas.filter(id => va[id] == null); return { no, sin, total: vencidas.length }; };
    const pinta = () => { const r = resumen(), b = $('pdVacR'); if (b) b.innerHTML = r.total ? (r.no.length ? '<b style="color:#d64545">Pendientes: ' + r.no.length + '</b> · ' : '<b style="color:#13a37f">Sin pendientes marcados</b> · ') + (r.sin.length ? r.sin.length + ' sin revisar' : 'todo revisado') : 'Recién nacido: revise BCG y hepatitis B.'; };
    pinta();
    document.querySelectorAll('[data-va]').forEach(el => el.onclick = () => { const v = va[el.dataset.va]; va[el.dataset.va] = v === 1 ? 0 : v === 0 ? undefined : 1; if (va[el.dataset.va] === undefined) delete va[el.dataset.va]; cr.vac = va; el.classList.toggle('si', va[el.dataset.va] === 1); el.classList.toggle('no', va[el.dataset.va] === 0); el.querySelector('.ck').textContent = va[el.dataset.va] === 1 ? '✓' : va[el.dataset.va] === 0 ? '✕' : ''; pinta(); clearTimeout(ST.tv); ST.tv = setTimeout(() => window.hcGuardarYa && window.hcGuardarYa(), 900); });
    if ($('pdPasaV')) $('pdPasaV').onclick = () => { const r = resumen(); if (r.sin.length && !confirm('Hay ' + r.sin.length + ' vacunas sin revisar. ¿Pasar de todas formas?')) return; const s = inp('esp.vacunas'), f = inp('esp.vac_falta'); if (s) { s.value = r.no.length ? 'Incompleto' : 'Completo para la edad'; s.dispatchEvent(new Event('input', { bubbles: true })); } if (f) { f.value = r.no.map(id => id.split('|')[1]).join(', '); f.dispatchEvent(new Event('input', { bubbles: true })); } T('✅ Vacunas pasadas a la historia'); };
  }

  /* montaje: cada vez que la historia se vuelve a pintar */
  let tM = null; new MutationObserver(() => { clearTimeout(tM); tM = setTimeout(() => { try { if (document.querySelector('#hcMain')) { montarCrec(); montarDes(); montarVac(); } } catch (e) { console.warn('pediatría', e); } }, 120); }).observe(document.body, { childList: true, subtree: true });

  /* ═════════════ Historia impresa: tabla y curvas ═════════════ */
  function impreso(cc) {
    const cr = cc.crec; if (!cr || !cr.sexo || cr.dias == null || !cr.z || !Object.keys(cr.z).length) return '';
    const filas = Object.keys(IND).filter(k => cr.z[k]).map(k => '<tr><td class="r">' + IND[k].t + '</td><td><b>' + (cr.z[k].z > 0 ? '+' : '') + f1(cr.z[k].z, 2) + '</b></td><td>' + E(cr.z[k].cl) + '</td></tr>').join('');
    const hist = cr.hist || [], d = cr.dias, sx = cr.sexo;
    const act = k => { const x = cr.z[k]; if (!x) return null; const v = k === 'wfa' ? cr.peso : k === 'lhfa' ? cr.talla_corr : k === 'bfa' ? cr.imc : k === 'hcfa' ? cr.pc : cr.peso; const xx = k === 'wflh' ? cr.talla_corr : d; return v ? { x: xx, v, cl: x.c, actual: true, d } : null; };
    const ks = (d < 1826 ? ['wflh', 'lhfa', 'hcfa', 'bfa'] : ['lhfa', 'bfa']).filter(k => cr.z[k]).slice(0, 4);
    const graf = ks.map(k => '<div style="width:49%;display:inline-block;vertical-align:top;margin:0 0 6px"><div style="font-size:11px;font-weight:700;color:#0f6f5c;margin:2px 0">' + IND[k].t + '</div>' + grafica(k, sx, d, puntosDe(k, hist, d, sx), act(k), { estatico: true, alto: 300 }) + '</div>').join('');
    const hit = cr.hitos && Object.keys(cr.hitos).length ? '<p style="font-size:11.5px;margin:4px 0"><b>Hitos del desarrollo revisados:</b> ' + Object.keys(cr.hitos).length + ' (' + Object.values(cr.hitos).filter(v => v === 1).length + ' logrados, ' + Object.values(cr.hitos).filter(v => v === 0).length + ' no logrados).</p>' : '';
    return '<section><h3>Crecimiento (patrones OMS · Res. 2465 de 2016)</h3><p style="margin:2px 0 6px;font-size:12px">Edad ' + E(edadTxt(d)) + ' · ' + (sx === 'f' ? 'Femenino' : 'Masculino') + (cr.peso ? ' · Peso ' + f1(cr.peso, 2) + ' kg' : '') + (cr.talla ? ' · Talla ' + f1(cr.talla) + ' cm (' + E(cr.posicion || '') + ')' : '') + (cr.pc ? ' · PC ' + f1(cr.pc) + ' cm' : '') + (cr.imc ? ' · IMC ' + f1(cr.imc) + '' : '') + '</p><table class="t"><tr><th style="width:34%">Indicador</th><th style="width:14%">Puntaje Z</th><th>Clasificación</th></tr>' + filas + '</table><div style="margin-top:8px">' + graf + '</div>' + hit + '</section>';
  }
  function envolverImpreso() {
    if (!window.HCF || !window.HCF.cuerpoHC || window.HCF.cuerpoHC.__ped) return !!(window.HCF && window.HCF.cuerpoHC && window.HCF.cuerpoHC.__ped);
    const o = window.HCF.cuerpoHC; const n = function (h) { let s = o.apply(this, arguments); try { if (/pediatr/i.test(h.especialidad || '')) { const extra = impreso(h.contenido || {}); if (extra) { const i = s.indexOf('<section><h3>Examen físico'); s = i >= 0 ? s.slice(0, i) + extra + s.slice(i) : s + extra; } } } catch (e) { console.warn(e); } return s; }; n.__ped = true; window.HCF.cuerpoHC = n; return true;
  }
  const tI = setInterval(() => { if (envolverImpreso()) clearInterval(tI); }, 700);

  /* ═════════════ 4 pacientes de prueba (no se guardan) ═════════════ */
  const menos = (m, d) => { const x = new Date(Date.now() - 5 * 3600e3); x.setMonth(x.getMonth() - m); x.setDate(x.getDate() - (d || 0)); return x.toISOString().slice(0, 10); };
  const CASOS = [
    { n: 'SOFÍA PRUEBA LACTANTE (NO REAL)', s: 'Femenino', m: 6, cuadro: 'Lactante de 6 meses a control de crecimiento y desarrollo. Lactancia materna exclusiva. Empieza alimentación complementaria. Mídala: peso 7,3 kg, longitud 65,5 cm, perímetro cefálico 42 cm.', prev: [[0, 3.15, 49.5, 34], [2, 5.0, 57, 38.4], [4, 6.3, 62, 40.6]] },
    { n: 'MATEO PRUEBA DOS AÑOS (NO REAL)', s: 'Masculino', m: 24, cuadro: 'Niño de 2 años con fiebre de 38,8 °C y tos de 2 días. Come menos. Busque signos de peligro (AIEPI). Mídalo: peso 11,2 kg, talla 85 cm, PC 48 cm.', prev: [[12, 9.4, 74.5, 46], [18, 10.5, 80.5, 47.2]] },
    { n: 'VALENTINA PRUEBA ESCOLAR (NO REAL)', s: 'Femenino', m: 96, cuadro: 'Escolar de 8 años con dolor abdominal recurrente hace 3 meses. Le va regular en el colegio. Mídala: peso 33 kg, talla 128 cm (mire el IMC para la edad).', prev: [[72, 21, 115], [84, 25.5, 121.5]] },
    { n: 'SANTIAGO PRUEBA ADOLESCENTE (NO REAL)', s: 'Masculino', m: 168, cuadro: 'Adolescente de 14 años a control. Mucho tiempo en pantallas, poco ejercicio. Pregunte por salud mental y sueño. Mídalo: peso 47 kg, talla 152 cm (mire la talla para la edad y el Tanner).', prev: [[144, 36, 141], [156, 41, 146]] }
  ];
  window.pedPracticar = function (i) {
    const k = CASOS[i]; if (!k || !window.hcPrueba) return T('Abra primero su pantalla de especialista.');
    window.hcPrueba('Pediatría'); const c = ctx(); if (!c) return; const fn = menos(k.m, 3);
    Object.assign(c.pac, { nombre: k.n, fecha_nac: fn, sexo: k.s, tipo_doc: k.m >= 84 ? 'TI' : 'RC', documento: '0000000' + (i + 1), ocupacion: k.m >= 72 ? 'Estudiante' : 'Menor', acomp_nombre: 'Mamá (prueba)', sin_acompanante: false });
    c.h.paciente = k.n; c.previas.length = 0;
    k.prev.forEach((p, j) => { const f = menos(k.m - p[0]); c.previas.push({ id: -100 - j, estado: 'FIRMADA', especialidad: 'Pediatría', creado: f + 'T15:00:00Z', firmada_en: f + 'T15:00:00Z', profesional: 'CONTROL ANTERIOR (PRUEBA)', contenido: { signos_vitales: { peso: String(p[1]), talla: String(p[2]) }, esp: p[3] ? { pc: String(p[3]) } : {} } }); });
    window.hcRepintar('🎓 Paciente de prueba: ' + k.n);
    setTimeout(() => { const al = $('hcAlertas'); if (al) al.innerHTML = '<div class="card" style="border-left:6px solid #e0620c;background:#fff8f1"><b style="color:#c46200">🎓 PACIENTE DE PRUEBA ' + (i + 1) + ' de 4 — no es real, no se guarda, no se factura ni va a RIPS.</b><p style="margin:6px 0 0">' + E(k.cuadro) + '</p><p class="muted" style="margin:6px 0 0;font-size:13px">Practique: dicte o escriba la historia, llene peso, talla y perímetro en «Crecimiento» y mire cómo se mueve el punto; marque hitos y vacunas; formule y ordene. Al final toque «Guardar y firmar» para ver qué le mandaría a recepción.</p><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">' + CASOS.map((x, j) => '<button class="btn ' + (j === i ? '' : 'sec') + ' peq" onclick="window.pedPracticar(' + j + ')">' + (j + 1) + '. ' + E(x.n.split(' PRUEBA')[0]) + '</button>').join('') + '</div></div>'; }, 350);
  };

  /* ═════════════ Curso de inducción de pediatría ═════════════ */
  const CURSO = { titulo: 'Inducción de pediatría en AMI SALUD 360', pasos: [
    ['Bienvenida', 'Bienvenida a la familia AMI SALUD IPS. Este curso le muestra, paso a paso, cómo va a trabajar en el 360: su agenda, la historia clínica de pediatría con curvas de crecimiento OMS, la fórmula, las órdenes, su firma y sus honorarios. Al final hay unas preguntas y luego practica con 4 pacientes de prueba.'],
    ['Cómo entrar', 'Entre siempre por Google Chrome a la dirección que le enviamos (o amisaludips.com › Acceso › Funcionarios), con su correo y su clave. El sistema le pide la verificación en dos pasos con Google Authenticator: es obligatoria para proteger las historias. Nunca comparta su clave; al terminar, cierre la sesión.'],
    ['Su pantalla', 'Al entrar ve «Mi día»: sus pacientes de la jornada de hoy (o de la próxima), con su tipo (particular, TTP o convenio) y lo que se le liquida por cada uno. En «Mi agenda e historias» ve otros días, busca un paciente por documento y abre historias anteriores. Las fechas de sus jornadas las fija gerencia en la agenda (tabla única de jornadas).'],
    ['Cuándo se abre la historia', 'El paciente aparece cuando atención al usuario marca «Llegó» y queda registrado y pagado. Solo entonces se le habilita «Iniciar historia clínica» y el botón «📢 Llamar», que avisa en recepción que el paciente pase a su consultorio.'],
    ['Dictado con IA', 'Puede dictar: toque el micrófono grande y hable como en la consulta. La IA organiza lo dictado en lenguaje clínico en motivo, enfermedad actual, antecedentes, examen, análisis y plan. Revise siempre lo que quedó: usted es responsable de lo que firma. También puede escribir en cualquier casilla o dictar en una sola casilla con el micrófono pequeño.'],
    ['Datos del niño', 'Revise arriba la edad, el sexo y quién lo trae. Sin fecha de nacimiento y sexo no se pueden graficar las curvas. Registre nombre y parentesco del acompañante, quién lo cuida y con quién vive.'],
    ['Antecedentes perinatales y alimentación', 'Llene edad gestacional, peso y talla al nacer, APGAR, tipo de parto, tamizajes (TSH neonatal, auditivo, visual), hospitalización al nacer; lactancia materna, edad de inicio de la alimentación complementaria, suplementos (hierro, vitamina A, desparasitación), sueño, pantallas y salud bucal.'],
    ['Curvas de crecimiento OMS', 'En el cuadro «📈 Crecimiento» escriba peso, talla o longitud y perímetro cefálico. El punto aparece y se mueve sobre la curva al instante, con las bandas de −3 a +3 desviaciones estándar. Al lado salen el puntaje Z y la clasificación de la Resolución 2465 de 2016, que pasan solos a la tabla de clasificación nutricional y a la historia impresa. Los controles anteriores aparecen unidos por una línea para ver la tendencia.'],
    ['Pestañas e interpretación', 'Toque P/T, T/E, IMC/E, P/E o PC/E para cambiar de curva. En menores de 2 años se mide acostado (longitud) y desde los 2 años de pie: si midió distinto, cámbielo en «Se midió» y el sistema corrige 0,7 cm como indica la OMS. En menores de 5 años la clasificación principal es peso para la talla; de 5 a 17 años, IMC para la edad y talla para la edad.'],
    ['Desarrollo', 'En «🧩 Desarrollo por hitos» toque cada hito: una vez = lo hace, dos = no lo hace, tres = sin evaluar. Los anillos muestran el avance por área y el sistema sugiere «Esperado para la edad», «En riesgo» o «Con alerta»; usted decide y lo pasa a la tabla con «Pasar a la historia». Si aplica la EAD-3 u otra escala, registre el puntaje en «Escalas aplicadas».'],
    ['Vacunas', 'En «💉 Vacunas según el carné» marque lo que trae el carné; lo pendiente pasa a «Vacunas pendientes» con un toque. AMI SALUD no vacuna: si falta algo, se orienta a la familia al punto de vacunación.'],
    ['Examen, signos de peligro y maltrato', 'Registre signos vitales con los rangos de la edad, el examen por sistemas y los signos de peligro AIEPI en menores de 5 años. Si marca signos de peligro, la conducta no puede ser ambulatoria sin justificarla. Si sospecha maltrato o violencia sexual, active la ruta (ICBF, comisaría, SIVIGILA) y escríbalo en el plan.'],
    ['Diagnósticos, fórmula y órdenes', 'Agregue diagnósticos CIE-10 (hay botones con los más frecuentes de pediatría). En la fórmula, el sistema muestra lo que hay en la farmacia de la clínica; las dosis las decide usted: el 360 no calcula dosis, solo le recuerda el peso del niño. Si un medicamento no está, márquelo como fórmula externa. Las órdenes de laboratorio salen con precio y preparación para la familia.'],
    ['Firmar y mandar a recepción', 'Al terminar toque «Guardar y firmar». Su nombre, especialidad, registro médico y firma salen en la historia, la fórmula, las órdenes y la incapacidad. Después escoja qué mandar a recepción para imprimir (historia, fórmula, órdenes). Una historia firmada ya no se cambia: si necesita corregir, agregue una nota aclaratoria.'],
    ['Sus honorarios', 'Se le paga por evento (cada consulta o control atendido), igual que a los demás especialistas: consulta de primera vez particular o convenio $120.000 y TTP $75.000; control particular o convenio $99.200 y TTP $49.600. En «Mi día» ve lo de cada paciente y en «💵 Mi liquidación» el total del mes, que puede descargar.'],
    ['Documentos, contrato y ayuda', 'Sus documentos de habilitación quedan en «Mis documentos»: si algo se vence, el sistema le avisa para que suba el nuevo. Su contrato por evento lo firma en el 360 y lo puede ver e imprimir cuando quiera. Si tiene dudas, sugerencias o cambios para la historia de pediatría, escríbalos en Mensajes › canal «Claude» (con foto si quiere) o a gerencia por WhatsApp.'],
    ['Habilitación', 'Pediatría se está inscribiendo en el REPS de la Secretaría de Salud de Caldas. Hasta que gerencia no confirme que quedó inscrita y le dé la fecha de la primera jornada, no se atienden pacientes reales de pediatría: mientras tanto practique con los 4 pacientes de prueba.']],
    preguntas: [
      ['¿Cuándo se le habilita la historia de un paciente?', ['Cuando atención al usuario lo marca «Llegó» y queda registrado y pagado', 'Apenas el paciente pide la cita', 'Cuando usted quiera, sin pasar por recepción'], 0],
      ['¿Qué hace el 360 con las dosis pediátricas?', ['Las calcula solo y las pone en la fórmula', 'No las calcula: muestra el peso y la médica decide', 'Copia la dosis de adultos'], 1],
      ['En un niño de 3 años, ¿cuál es la clasificación nutricional principal según la Res. 2465?', ['Peso para la talla', 'Solo el peso para la edad', 'El IMC de adulto'], 0],
      ['Midió acostado a un niño de 3 años. ¿Qué hace?', ['Nada, da igual', 'Escoge «acostado» en «Se midió» y el sistema corrige 0,7 cm', 'Borra la talla'], 1],
      ['¿Qué significa un punto entre −2 y −3 en talla para la edad?', ['Talla adecuada', 'Talla baja para la edad (retraso en talla)', 'Obesidad'], 1],
      ['Sospecha maltrato. ¿Qué debe quedar en la historia?', ['Nada, para no meterse en problemas', 'La ruta que activó (ICBF, comisaría, SIVIGILA) escrita en el plan', 'Solo una nota verbal a la mamá'], 1],
      ['¿Dónde manda sugerencias o cambios para la historia de pediatría?', ['En Mensajes, canal «Claude», o a gerencia', 'En un papel en recepción', 'No se puede'], 0],
      ['Mientras pediatría no esté inscrita en el REPS…', ['Puede atender pacientes reales igual', 'Solo practica con pacientes de prueba hasta que gerencia confirme la inscripción y la fecha', 'Factura como medicina general'], 1]] };
  function registrarCurso() { if (window.cuCursos && !window.cuCursos.ind_pediatria) { window.cuCursos.ind_pediatria = CURSO; return true; } return !!(window.cuCursos && window.cuCursos.ind_pediatria); }
  const tC = setInterval(() => { if (registrarCurso()) clearInterval(tC); }, 600);
  window.pedCurso = async function () { registrarCurso(); if (!window.cuCurso) return T('El curso no cargó. Refresque la página.'); const ok = await window.cuCurso('ind_pediatria', true); if (ok) { try { await sb.rpc('esp_induccion_ok'); } catch (e) {} T('🎓 ¡Curso aprobado! Ahora practique con los 4 pacientes de prueba.', 6000); if ($('ingF')) ingreso.abrir(4); } return ok; };

  /* ═════════════ Contrato de prestación de servicios por evento ═════════════ */
  const VERSION = 'CPS-EVENTO-2026-12-v1';
  const FECHA_LARGA = d => d.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
  function contratoTexto(D) {
    const v = D.valores || {}, V = k => pesos(v[k] || 0), hoyF = FECHA_LARGA(new Date());
    const p = s => '<p>' + s + '</p>', h = s => '<h3>' + s + '</h3>';
    return '<div class="ctx">' +
      '<h2 style="text-align:center;font:800 17px system-ui;color:#0f6f5c;margin:0 0 4px">CONTRATO DE PRESTACIÓN DE SERVICIOS PROFESIONALES EN SALUD<br>MODALIDAD DE PAGO POR EVENTO</h2><p style="text-align:center;margin:0 0 10px"><b>N.º ' + E(VERSION) + '-' + E(D.personal_id) + '</b></p>' +
      p('Entre los suscritos, <b>AMI SALUD I.P.S. S.A.S.</b>, sociedad comercial identificada con NIT 901.164.275-0, Institución Prestadora de Servicios de Salud con código de habilitación REPS 1704202639-01, domiciliada en la Carrera 4 # 6-23 de Anserma (Caldas), representada legalmente por <b>EDWIN RIVERA PÉREZ</b>, quien en adelante se denominará <b>EL CONTRATANTE</b>, y <b>' + E(String(D.nombre || '').toUpperCase()) + '</b>, mayor de edad, identificado(a) con cédula de ciudadanía N.º <b>' + E(D.cedula || '') + '</b>, médico(a) especialista en <b>' + E(D.especialidad || '') + '</b>, con registro médico N.º <b>' + E(D.registro || '') + '</b>, quien obra en nombre propio y en adelante se denominará <b>LA CONTRATISTA</b>, acuerdan celebrar el presente contrato de prestación de servicios profesionales, que se rige por los artículos 1495 y siguientes y 2063 y siguientes del Código Civil, la Ley 1164 de 2007, la Ley 1751 de 2015 y las normas del Sistema Obligatorio de Garantía de Calidad, y por las siguientes cláusulas:') +
      h('PRIMERA. Objeto') + p('LA CONTRATISTA se obliga a prestar, con autonomía técnica, científica y administrativa, sus servicios profesionales como médico(a) especialista en ' + E(D.especialidad || '') + ' a los usuarios de EL CONTRATANTE (particulares, usuarios de la Tarjeta de Salud TTP y de convenios), en la modalidad de consulta externa intramural, en las jornadas que las partes acuerden, en la sede de EL CONTRATANTE en Anserma (Caldas). El servicio solo se prestará una vez el servicio de ' + E(D.especialidad || '') + ' se encuentre inscrito en el Registro Especial de Prestadores de Servicios de Salud (REPS); EL CONTRATANTE informará por escrito la fecha de la primera jornada.') +
      h('SEGUNDA. Naturaleza del contrato') + p('El presente es un contrato civil de prestación de servicios. No genera relación laboral, subordinación ni prestaciones sociales. LA CONTRATISTA actúa de manera independiente, con sus propios medios profesionales y bajo su responsabilidad, sin horario impuesto distinto al de las jornadas acordadas para la atención de los pacientes agendados.') +
      h('TERCERA. Valor por evento') + p('EL CONTRATANTE pagará a LA CONTRATISTA por cada evento efectivamente atendido y registrado con historia clínica firmada en el software AMI SALUD 360, así: <b>consulta de primera vez</b>: particular ' + V('consulta_particular') + ', convenio ' + V('consulta_convenio') + ' y usuario TTP ' + V('consulta_ttp') + '; <b>consulta de control</b>: particular ' + V('control_particular') + ', convenio ' + V('control_convenio') + ' y usuario TTP ' + V('control_ttp') + '. Los procedimientos que se acuerden por escrito se pagarán según la tarifa de liquidación registrada en el 360 antes de prestarse. No se pagan eventos no atendidos, cancelados o sin historia clínica firmada. El valor total del contrato es indeterminado pero determinable, y corresponde a la suma de los eventos atendidos durante su vigencia.') +
      h('CUARTA. Forma de pago') + p('La liquidación se hace por jornada en el 360, donde LA CONTRATISTA puede consultar en todo momento sus atenciones y lo que se le liquida. EL CONTRATANTE pagará mediante transferencia a la cuenta que LA CONTRATISTA certifique, dentro de los diez (10) días hábiles siguientes a la presentación de la cuenta de cobro o factura electrónica del período, acompañada de la planilla de seguridad social (PILA) pagada como independiente. EL CONTRATANTE practicará las retenciones de ley que correspondan.') +
      h('QUINTA. Obligaciones de LA CONTRATISTA') + p('1) Atender a los pacientes agendados con calidad, oportunidad, pertinencia y trato humanizado, según la lex artis y las guías de práctica clínica adoptadas por EL CONTRATANTE. 2) Diligenciar completa la historia clínica de cada atención en el software AMI SALUD 360, con su firma y registro, y entregar la información necesaria para los RIPS (Resolución 1995 de 1999, Resolución 3100 de 2019 y normas que las modifiquen). 3) Formular y ordenar con criterio de pertinencia y uso racional; la dosificación pediátrica es responsabilidad exclusiva de la profesional. 4) Activar las rutas de atención en casos de maltrato infantil, violencia sexual y eventos de interés en salud pública. 5) Mantener vigentes y cargados en el 360 su título, especialización, registro, inscripción en el ReTHUS, cursos exigidos (incluido el de atención a víctimas de violencia sexual) y demás soportes de habilitación. 6) Afiliarse y pagar por su cuenta, como independiente, la seguridad social integral (salud, pensión y riesgos laborales) sobre el 40 % de lo recibido, y presentar la planilla cada mes. 7) Mantener vigente una póliza de responsabilidad civil profesional. 8) Cumplir el reglamento interno, los programas de seguridad del paciente y las políticas de calidad de EL CONTRATANTE. 9) Avisar con anticipación razonable cualquier novedad que impida asistir a una jornada.') +
      h('SEXTA. Obligaciones de EL CONTRATANTE') + p('1) Pagar oportunamente los eventos atendidos. 2) Disponer del consultorio, la dotación, los insumos y el personal de apoyo del servicio, conforme a la habilitación. 3) Agendar a los pacientes, registrarlos, cobrarlos y entregar los documentos que la profesional envíe a recepción. 4) Dar acceso al software AMI SALUD 360 y a la inducción necesaria. 5) Mantener la habilitación del servicio en el REPS.') +
      h('SÉPTIMA. Confidencialidad y protección de datos') + p('LA CONTRATISTA guardará reserva sobre la historia clínica y toda la información de los pacientes y de EL CONTRATANTE (Ley 23 de 1981, Resolución 1995 de 1999). Tratará los datos personales y los datos sensibles de salud, en especial los de niñas, niños y adolescentes, solo para la atención, conforme a la Ley 1581 de 2012, el Decreto 1377 de 2013 y la política de tratamiento de datos de EL CONTRATANTE (amisaludips.com/politica-de-datos). No podrá copiar, fotografiar, extraer ni divulgar información del software. Su usuario y clave son personales e intransferibles. Esta obligación continúa después de terminado el contrato.') +
      h('OCTAVA. Responsabilidad e indemnidad') + p('Cada parte responde por sus propios actos. LA CONTRATISTA responde por sus actos profesionales y mantendrá indemne a EL CONTRATANTE por los daños que se deriven de su culpa o dolo profesional, sin perjuicio de la póliza de responsabilidad civil.') +
      h('NOVENA. Vigencia') + p('El contrato rige desde su firma hasta el 31 de diciembre de 2027 y se prorrogará automáticamente por períodos iguales si ninguna de las partes avisa por escrito lo contrario con treinta (30) días de anticipación.') +
      h('DÉCIMA. Terminación') + p('El contrato termina: a) por mutuo acuerdo; b) por decisión de cualquiera de las partes, con aviso escrito de quince (15) días, sin indemnización; c) de inmediato, por incumplimiento grave de las obligaciones, en especial las de calidad, confidencialidad, habilitación y seguridad social; d) si se pierde la habilitación del servicio o la profesional pierde los requisitos para ejercer. A la terminación se pagarán los eventos atendidos hasta esa fecha.') +
      h('UNDÉCIMA. Cesión, domicilio y solución de controversias') + p('LA CONTRATISTA no podrá ceder el contrato ni hacerse reemplazar sin autorización escrita. Para todos los efectos el domicilio contractual es Anserma (Caldas). Las diferencias se resolverán primero por arreglo directo y, si no es posible, ante la jurisdicción ordinaria.') +
      h('DUODÉCIMA. Firma electrónica') + p('Las partes acuerdan que este contrato se firma por medios electrónicos en el software AMI SALUD 360, conforme a la Ley 527 de 1999 y el Decreto 2364 de 2012. Como prueba quedan la imagen de la firma de cada parte, la fecha y hora, la dirección IP, el dispositivo y la huella digital (SHA-256) del texto, que se conservan en la base de datos de EL CONTRATANTE. Ambas partes reconocen esta firma con la misma validez de la firma manuscrita.') +
      p('Para constancia se firma en Anserma (Caldas), el ' + hoyF + '.') + '</div>';
  }
  async function sha256(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
  function membrete(titulo) { return '<div style="display:flex;align-items:center;gap:12px;border-bottom:3px solid #0f6f5c;padding-bottom:8px;margin-bottom:12px"><img src="' + E(window.AMI_LOGO || (APP + 'logo_ami.png')) + '" alt="" style="height:56px"><div style="flex:1;font:12px system-ui"><b style="font-size:16px;color:#0f6f5c;display:block">AMI SALUD I.P.S. S.A.S.</b>NIT 901.164.275-0 · REPS 1704202639-01 · ' + E(titulo) + '</div><span style="font:700 10px system-ui;letter-spacing:.12em;color:#0f6f5c;border:1px solid #0f6f5c;border-radius:4px;padding:3px 6px">USO INSTITUCIONAL</span></div>'; }
  const PIE = '<div style="margin-top:22px;border-top:2px solid #0f6f5c;padding-top:6px;font:11px system-ui;color:#355;text-align:center">AMI SALUD I.P.S. S.A.S. · Carrera 4 # 6-23, Anserma, Caldas · WhatsApp 311 362 0668 · Llamadas 24 horas 606 347 0173 · amisaludips.com</div>';
  function bloqueFirmas(D, ct) {
    const fG = D.firma_gerente, fM = ct ? ct.firma : null; const cuando = ct && ct.firmado_en ? new Date(ct.firmado_en).toLocaleString('es-CO', { timeZone: 'America/Bogota' }) : null;
    return '<div style="display:flex;gap:24px;flex-wrap:wrap;margin-top:26px;font:12.5px system-ui">' +
      '<div style="flex:1;min-width:240px"><div style="height:80px;display:flex;align-items:flex-end">' + (fG ? '<img alt="Firma" src="' + E(fG) + '" style="max-height:78px;max-width:240px">' : '') + '</div><div style="border-top:1px solid #333;padding-top:4px"><b>EDWIN RIVERA PÉREZ</b><br>Representante legal · AMI SALUD I.P.S. S.A.S.<br>NIT 901.164.275-0 · EL CONTRATANTE</div></div>' +
      '<div style="flex:1;min-width:240px"><div style="height:80px;display:flex;align-items:flex-end">' + (fM ? '<img alt="Firma" src="' + E(fM) + '" style="max-height:78px;max-width:240px">' : '<span style="color:#b3261e">Pendiente de firma</span>') + '</div><div style="border-top:1px solid #333;padding-top:4px"><b>' + E(String((ct && ct.nombre) || D.nombre || '').toUpperCase()) + '</b><br>C.C. ' + E((ct && ct.cedula) || D.cedula || '') + ' · R.M. ' + E(D.registro || '') + '<br>Especialista en ' + E(D.especialidad || '') + ' · LA CONTRATISTA</div></div></div>' +
      (ct ? '<p style="font:11px system-ui;color:#456;margin-top:12px;background:#f3f8f6;border-radius:8px;padding:8px">Firmado electrónicamente en AMI SALUD 360 el ' + E(cuando) + (ct.ip ? ' · IP ' + E(ct.ip) : '') + ' · Huella SHA-256 del texto: <span style="font-family:monospace;word-break:break-all">' + E(ct.hash) + '</span> · Documento ' + E(ct.version) + '-' + E(ct.id) + '</p>' : '');
  }
  window.pedContratoImprimir = async function (personalId) {
    const w = window.open('', '_blank'); if (!w) return T('Permita las ventanas emergentes para ver el contrato.');
    const { data: D, error } = await sb.rpc('esp_contrato_datos', personalId ? { p_personal: personalId } : {}); if (error || !D) { w.close(); return T('No se pudo abrir: ' + (error ? error.message : 'sin datos')); }
    const ct = D.contrato; const cuerpo = ct ? ct.texto : contratoTexto(D);
    w.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Contrato por evento · ' + E(D.nombre) + '</title><style>body{font:14px/1.55 Georgia,serif;color:#1d2a27;margin:28px 34px;max-width:820px}h3{font:800 14px system-ui;color:#0f6f5c;margin:12px 0 3px}p{margin:5px 0;text-align:justify}@media print{body{margin:14mm}}</style></head><body>' + membrete('Contratos') + cuerpo + bloqueFirmas(D, ct) + PIE + '<script>setTimeout(()=>print(),600)<\/script></body></html>'); w.document.close();
  };

  /* ═════════════ Ingreso del especialista (documentos primero) ═════════════ */
  const ESTC = { CUMPLE: ['✔ Al día', '#13a37f', '#e8f7f1'], REVISAR: ['⏳ Enviado · en revisión', '#b7791f', '#fff7e6'], FALTA: ['✖ Falta', '#d64545', '#fdecea'], VENCIDO: ['⛔ Vencido', '#c0392b', '#fdecea'], NA: ['— No aplica', '#7b8b87', '#f1f4f3'] };
  const AYUDA = { HV: 'Hoja de vida actualizada (PDF).', CEDULA: 'Por ambas caras.', TITULO: 'Diploma o acta de médico cirujano.', ESPEC: 'Diploma de especialista en pediatría.', ACTA: 'Actas de grado de medicina y de la especialidad.', RETHUS: 'Pantallazo o certificado de la consulta del ReTHUS (web del Ministerio).', TARJETA: 'Tarjeta profesional o resolución de registro médico.', POLIZA: 'Póliza de responsabilidad civil vigente.', PLANILLA: 'Planilla PILA pagada del último mes, como independiente.', RUT: 'RUT actualizado.', BANCO: 'Certificado bancario de la cuenta donde se le paga.', VS: 'Certificado del curso de atención integral a víctimas de violencia sexual.', BLS: 'Soporte vital básico o avanzado (BLS/ACLS/PALS).', IAMI: 'AIEPI o IAMI, si lo tiene.', SEGPAC: 'Curso de seguridad del paciente.', RESIDUOS: 'Manejo de residuos hospitalarios.', VACUNAS: 'Carné de vacunas: hepatitis B, influenza, tétanos.', CONTRATO: 'Lo firma aquí mismo, en el paso 3.', INDUCCION: 'Se aprueba con el curso del paso 4.', CONVAL: 'Solo si su título es del exterior.' };
  const ingreso = { E: null, paso: 1,
    async cargar() { const { data } = await sb.rpc('esp_ingreso_estado'); this.E = data; return data; },
    docsOk(Q) { return (Q.docs || []).filter(x => x.obligatorio).every(x => ['CUMPLE', 'REVISAR', 'NA'].includes(x.estado)); },
    completo(Q) { return this.docsOk(Q) && Q.tiene_firma && Q.registro && Q.contrato && Q.curso; },
    async abrir(paso) {
      const Q = await this.cargar(); if (!E) return; if (paso) this.paso = paso; if (!this.docsOk(Q)) this.paso = 1;
      let f = $('ingF'); if (!f) { f = document.createElement('div'); f.id = 'ingF'; f.className = 'ingF'; document.body.appendChild(f); }
      const dOk = this.docsOk(Q), oblig = (Q.docs || []).filter(x => x.obligatorio), hechos = oblig.filter(x => ['CUMPLE', 'REVISAR', 'NA'].includes(x.estado)).length;
      const pasos = [[1, '📄 Documentos', dOk ? '✔ Cargados' : hechos + ' de ' + oblig.length, dOk], [2, '✍️ Firma y registro', Q.tiene_firma && Q.registro ? '✔ Listo' : 'Para sus historias', Q.tiene_firma && Q.registro], [3, '📝 Contrato por evento', Q.contrato ? '✔ Firmado' : 'Leer y firmar', !!Q.contrato], [4, '🎓 Curso y práctica', Q.curso ? '✔ Aprobado' : 'Con 4 pacientes de prueba', Q.curso]];
      const nombre = String(Q.nombre || '').split(' ')[0]; const tit = (/^(MANUELA|NATHALIA|NATALIA)/i.test(Q.nombre || '') ? 'Doctora ' : 'Doctor(a) ') + nombre.charAt(0) + nombre.slice(1).toLowerCase();
      f.innerHTML = '<div class="ingB"><div class="ingH"><h2>👋 Bienvenida a la familia AMI SALUD IPS, ' + E(tit) + '</h2><p>' + E(Q.especialidad || 'Especialista') + ' · Antes de empezar dejamos todo en regla: primero sus documentos (obligatorio), luego su firma, su contrato y el curso.</p>' + (this.completo(Q) || dOk ? '<button class="btn sec" id="ingX" style="position:absolute;right:16px;top:16px;background:#ffffff22;color:#fff;border:1px solid #ffffff55">Cerrar ✕</button>' : '') + '</div>' +
        '<div class="ingS">' + pasos.map(p => '<button data-ip="' + p[0] + '" class="' + (this.paso === p[0] ? 'on ' : '') + (p[3] ? 'ok' : '') + '"' + (p[0] > 1 && !dOk ? ' disabled' : '') + '>' + p[1] + '<small>' + p[2] + '</small></button>').join('') + '</div><div class="ingC" id="ingC"></div></div>';
      f.querySelectorAll('[data-ip]').forEach(b => b.onclick = () => { this.paso = +b.dataset.ip; this.abrir(); });
      if ($('ingX')) $('ingX').onclick = () => f.remove();
      const C = $('ingC');
      if (this.paso === 1) this.docs(C, Q); else if (this.paso === 2) this.firma(C, Q); else if (this.paso === 3) this.contrato(C, Q); else this.curso(C, Q);
    },
    docs(C, Q) {
      const L = Q.docs || [], ob = L.filter(x => x.obligatorio), op = L.filter(x => !x.obligatorio && x.estado !== 'NA' && !['CONTRATO', 'INDUCCION'].includes(x.req)), hechos = ob.filter(x => ['CUMPLE', 'REVISAR', 'NA'].includes(x.estado)).length;
      const fila = x => { const s = ESTC[x.estado] || ESTC.FALTA; const sube = !['CUMPLE', 'NA'].includes(x.estado); return '<div class="ingR"><div><b>' + E(x.nombre) + (x.obligatorio ? ' <span style="color:#d64545">*</span>' : '') + '</b><small>' + E(AYUDA[x.req] || '') + (x.nota && /Falta revisión|Subido/.test(x.nota) ? '' : x.nota ? ' · ' + E(x.nota) : '') + '</small></div><div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end"><span class="ingE" style="color:' + s[1] + ';background:' + s[2] + '">' + s[0] + '</span>' + (sube ? '<label class="ingUp">' + (x.estado === 'REVISAR' ? 'Cambiar' : '⬆ Subir') + '<input type="file" accept="image/*,application/pdf" data-iu="' + x.id + '" data-ir="' + E(x.req) + '" style="display:none"></label>' : '') + '</div></div>'; };
      C.innerHTML = '<h3 style="margin:0;color:#0f6f5c">Paso 1 · Sus documentos de habilitación</h3><p class="muted" style="margin:4px 0">Los que tienen <b style="color:#d64545">*</b> son obligatorios para seguir. Puede subir foto (clara, sin reflejos) o PDF. Gerencia los revisa y quedan al día.</p><div class="ingBar"><i style="width:' + Math.round(100 * hechos / Math.max(1, ob.length)) + '%"></i></div><b>' + hechos + ' de ' + ob.length + ' obligatorios cargados</b>' +
        ob.map(fila).join('') + (op.length ? '<h4 style="margin:16px 0 4px;color:#365a52">Recomendados (puede subirlos ahora o después)</h4>' + op.map(fila).join('') : '') +
        '<div style="margin-top:14px;display:flex;gap:8px;justify-content:flex-end"><button class="btn" id="ingSig"' + (this.docsOk(Q) ? '' : ' disabled') + '>Continuar: firma y registro →</button></div>';
      C.querySelectorAll('[data-iu]').forEach(i => i.onchange = async () => { const fl = i.files[0]; i.value = ''; if (!fl) return; if (fl.size > 15e6) return T('Ese archivo pesa demasiado (máximo 15 MB).'); const y = yo(); const ext = (fl.name.split('.').pop() || 'pdf').toLowerCase().replace(/[^a-z0-9]/g, '');
        const ruta = y.id + '/hab_' + i.dataset.iu + '_' + Date.now() + '.' + ext; T('Subiendo…'); const u = await sb.storage.from('th_docs').upload(ruta, fl, { contentType: fl.type || 'application/pdf' }); if (u.error) return T('No subió: ' + u.error.message, 7000);
        const r = await sb.rpc('th_req_subir', { p_id: +i.dataset.iu, p_ruta: ruta, p_nombre: fl.name }); if (r.error) return T(r.error.message, 7000); T('✔ Recibido. Gerencia lo revisa.', 4000); this.abrir(1); });
      if ($('ingSig')) $('ingSig').onclick = () => { this.paso = 2; this.abrir(); };
    },
    firma(C, Q) {
      C.innerHTML = '<h3 style="margin:0;color:#0f6f5c">Paso 2 · Su firma y su registro médico</h3><p class="muted" style="margin:4px 0 10px">Salen en cada historia clínica, fórmula, orden e incapacidad que firme, junto con su nombre y especialidad (como en las historias del psiquiatra y el urólogo).</p>' +
        '<div class="ingR"><div><b>Registro médico</b><small>Número de su tarjeta profesional o resolución de registro.</small></div><div style="display:flex;gap:6px"><input id="ingRM" value="' + E(Q.registro || '') + '" placeholder="Ej. 12345" style="max-width:170px"><button class="btn peq" id="ingRMg">Guardar</button></div></div>' +
        '<div class="ingR"><div><b>Firma</b><small>' + (Q.tiene_firma ? '✔ Ya tiene firma guardada. Puede cambiarla.' : 'Suba una foto de su firma en hoja blanca (el sistema quita el fondo) o dibújela con el dedo.') + '</small></div><button class="btn ' + (Q.tiene_firma ? 'sec ' : '') + 'peq" id="ingFi">' + (Q.tiene_firma ? 'Cambiar firma' : '✍️ Poner mi firma') + '</button></div>' +
        '<div class="ingR"><div><b>Así saldrá en sus historias</b><small>' + E(Q.nombre) + ' · ' + E(Q.especialidad || '') + (Q.registro ? ' · R.M. ' + E(Q.registro) : '') + '</small></div><span class="ingE" style="background:' + (Q.tiene_firma && Q.registro ? '#e8f7f1;color:#13a37f' : '#fff7e6;color:#b7791f') + '">' + (Q.tiene_firma && Q.registro ? '✔ Listo' : 'Falta') + '</span></div>' +
        '<div style="margin-top:14px;display:flex;gap:8px;justify-content:space-between"><button class="btn sec" id="ingAt">← Documentos</button><button class="btn" id="ingSig"' + (Q.tiene_firma && Q.registro ? '' : ' disabled') + '>Continuar: contrato →</button></div>';
      $('ingRMg').onclick = async () => { const { error } = await sb.rpc('esp_prof_datos', { p_registro: $('ingRM').value }); if (error) return T(error.message, 6000); try { YO.registro_profesional = $('ingRM').value.trim(); } catch (e) {} T('✔ Registro guardado'); this.abrir(2); };
      $('ingFi').onclick = async () => { if (!window.firmaVentana) return T('Refresque la página.'); await window.firmaVentana(null, '', 'mia'); setTimeout(() => this.abrir(2), 500); };
      $('ingAt').onclick = () => { this.paso = 1; this.abrir(); }; $('ingSig').onclick = () => { this.paso = 3; this.abrir(); };
    },
    async contrato(C, Q) {
      C.innerHTML = '<p class="muted">Cargando su contrato…</p>'; const { data: D, error } = await sb.rpc('esp_contrato_datos'); if (error) return C.innerHTML = '<div class="aviso mal">' + E(error.message) + '</div>';
      if (D.contrato) { C.innerHTML = '<h3 style="margin:0;color:#0f6f5c">Paso 3 · Contrato por evento</h3><div class="ingR"><div><b>✔ Contrato firmado</b><small>El ' + E(new Date(D.contrato.firmado_en).toLocaleString('es-CO', { timeZone: 'America/Bogota' })) + ' · huella ' + E(String(D.contrato.hash).slice(0, 16)) + '…</small></div><button class="btn peq" id="ingVer">🖨 Ver e imprimir</button></div><div style="margin-top:14px;display:flex;justify-content:flex-end"><button class="btn" id="ingSig">Continuar: curso →</button></div>'; $('ingVer').onclick = () => window.pedContratoImprimir(); $('ingSig').onclick = () => { this.paso = 4; this.abrir(); }; return; }
      const falta = [!D.cedula && 'su cédula en la ficha personal', !D.registro && 'su registro médico (paso 2)'].filter(Boolean);
      const texto = contratoTexto(D);
      C.innerHTML = '<h3 style="margin:0;color:#0f6f5c">Paso 3 · Contrato de prestación de servicios por evento</h3><p class="muted" style="margin:4px 0 8px">Léalo con calma. Ya viene firmado por gerencia. Cuando lo acepte, queda firmado con su firma, la fecha y hora, la IP y una huella digital del texto.</p>' + (falta.length ? '<div class="aviso mal">Antes de firmar falta ' + falta.join(' y ') + '.</div>' : '') +
        '<div class="ingCt">' + membrete('Contratos') + texto + bloqueFirmas(D, null) + '</div>' +
        '<div style="margin-top:12px"><b>Su firma</b> <span class="muted" style="font-size:13px">' + (D.firma_medico ? '(se usa la firma que guardó; si quiere, dibuje otra aquí)' : '(dibújela con el dedo o el mouse)') + '</span>' + (D.firma_medico ? '<div style="margin:6px 0"><img alt="Su firma" src="' + E(D.firma_medico) + '" style="max-height:70px"></div>' : '') + '<canvas class="ingLz" id="ingLz"></canvas><button class="btn sec peq" id="ingLzB">Borrar trazo</button></div>' +
        '<label style="display:flex;gap:8px;align-items:flex-start;margin:12px 0;text-transform:none;font-weight:600"><input type="checkbox" id="ingAc" style="width:22px;height:22px"> Leí el contrato completo y lo acepto. Firmo electrónicamente como LA CONTRATISTA.</label>' +
        '<div style="display:flex;gap:8px;justify-content:space-between"><button class="btn sec" id="ingAt">← Firma y registro</button><button class="btn" id="ingFir"' + (falta.length ? ' disabled' : '') + '>✍️ Firmar contrato</button></div><div id="ingMsg"></div>';
      const cv = $('ingLz'), x = cv.getContext('2d'); let pinta = false, largo = 0, ult = null; const aj = () => { const r = cv.getBoundingClientRect(); cv.width = Math.round(r.width * 2); cv.height = Math.round(r.height * 2); x.lineWidth = 5; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#0b2f8a'; largo = 0; }; setTimeout(aj, 30);
      const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
      cv.onpointerdown = e => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (z) {} pinta = true; ult = pos(e); x.beginPath(); x.moveTo(...ult); };
      cv.onpointermove = e => { if (!pinta) return; const p = pos(e); largo += Math.hypot(p[0] - ult[0], p[1] - ult[1]); ult = p; x.lineTo(...p); x.stroke(); }; cv.onpointerup = cv.onpointercancel = () => { pinta = false; };
      $('ingLzB').onclick = aj; $('ingAt').onclick = () => { this.paso = 2; this.abrir(); };
      $('ingFir').onclick = async () => { if (!$('ingAc').checked) return $('ingMsg').innerHTML = '<div class="aviso mal">Marque la casilla de aceptación.</div>';
        let fir = null; if (largo > 60) fir = window.firmaLimpiar ? window.firmaLimpiar(cv, false) : cv.toDataURL('image/png'); if (!fir && !D.firma_medico) return $('ingMsg').innerHTML = '<div class="aviso mal">Dibuje su firma.</div>';
        $('ingFir').disabled = true; const hash = await sha256(texto);
        const { error: er } = await sb.rpc('esp_contrato_firmar', { p_version: VERSION, p_texto: texto, p_hash: hash, p_firma: fir, p_agente: navigator.userAgent, p_valores: D.valores || {} });
        if (er) { $('ingFir').disabled = false; return $('ingMsg').innerHTML = '<div class="aviso mal">No se firmó: ' + E(er.message) + '</div>'; }
        T('✅ Contrato firmado. Puede verlo e imprimirlo cuando quiera.', 6000); this.paso = 4; this.abrir(); };
    },
    curso(C, Q) {
      C.innerHTML = '<h3 style="margin:0;color:#0f6f5c">Paso 4 · Curso de inducción y práctica</h3><p class="muted" style="margin:4px 0 10px">Un curso largo, paso a paso, de cómo trabajar en el 360 (agenda, historia de pediatría, curvas, desarrollo, vacunas, fórmula, firma y honorarios), con preguntas al final. Luego practique con 4 pacientes de prueba: no son reales, no se guardan ni se facturan.</p>' +
        '<div class="ingR"><div><b>🎓 Curso de inducción de ' + E(Q.especialidad || 'su especialidad') + '</b><small>' + (Q.curso ? '✔ Aprobado. Puede repasarlo cuando quiera.' : '17 pasos y 8 preguntas · unos 15 minutos') + '</small></div><button class="btn ' + (Q.curso ? 'sec ' : '') + 'peq" id="ingCu">' + (Q.curso ? 'Repasar' : 'Empezar el curso') + '</button></div>' +
        (/pediatr/i.test(Q.especialidad || '') ? '<h4 style="margin:14px 0 6px;color:#365a52">Pacientes de prueba</h4><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:8px">' + CASOS.map((k, i) => '<button class="ingR" style="display:block;text-align:left;cursor:pointer" data-pp="' + i + '"' + (Q.curso ? '' : ' disabled title="Primero apruebe el curso"') + '><b>' + ['👶', '🧒', '👧', '🧑'][i] + ' ' + E(k.n.split(' PRUEBA')[0]) + '</b><small>' + ['Lactante de 6 meses', 'Niño de 2 años', 'Escolar de 8 años', 'Adolescente de 14 años'][i] + '</small></button>').join('') + '</div>' : '') +
        '<p class="muted" style="margin:14px 0 0;font-size:13px">¿Sugerencias o cambios para la historia? Escríbalos en Mensajes › canal «Claude» o a gerencia. Quedamos atentos a la fecha de su primera jornada.</p>' +
        '<div style="margin-top:14px;display:flex;justify-content:space-between"><button class="btn sec" id="ingAt">← Contrato</button>' + (this.completo(Q) ? '<button class="btn" id="ingFin">✔ Terminar</button>' : '') + '</div>';
      $('ingCu').onclick = async () => { $('ingF').style.display = 'none'; await window.pedCurso(); const f = $('ingF'); if (f) f.style.display = ''; this.abrir(4); };
      C.querySelectorAll('[data-pp]').forEach(b => b.onclick = () => { if (!Q.curso) return T('Primero apruebe el curso.'); const f = $('ingF'); if (f) f.remove(); if (typeof irA === 'function') irA('cuadros'); setTimeout(() => window.pedPracticar(+b.dataset.pp), 600); });
      $('ingAt').onclick = () => { this.paso = 3; this.abrir(); }; if ($('ingFin')) $('ingFin').onclick = () => { const f = $('ingF'); if (f) f.remove(); T('🎉 ¡Todo listo! Bienvenida a AMI SALUD IPS.', 6000); };
    }
  };
  window.pedIngreso = p => ingreso.abrir(p);
  /* al entrar: si es especialista por invitación y le falta algo, se abre; sin documentos no puede usar el resto */
  async function revisarIngreso() {
    const y = yo(); if (!y || !/^(ESPECIALISTA|MEDICO)$/.test(y.rol) || window.CZ_VISTA) return;
    const E0 = await ingreso.cargar(); if (!E0 || !E0.bloquea) return;
    if (!ingreso.completo(E0)) ingreso.abrir(ingreso.docsOk(E0) ? (E0.tiene_firma && E0.registro ? (E0.contrato ? 4 : 3) : 2) : 1);
    /* botón fijo para volver a su ingreso mientras falte algo */
    if (!ingreso.completo(E0) && !$('ingBtn')) { const b = document.createElement('button'); b.id = 'ingBtn'; b.textContent = '🩺 Mi ingreso'; b.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:8000;border:0;border-radius:30px;padding:12px 16px;font-weight:900;background:linear-gradient(135deg,#e0832f,#d9622b);color:#fff;box-shadow:0 8px 24px #0004;cursor:pointer'; b.onclick = () => ingreso.abrir(); document.body.appendChild(b); }
    /* candado: historias reales solo con documentos y contrato */
    ['hcAbrirCod', 'hcAbrir'].forEach(fn => { const o = window[fn]; if (typeof o !== 'function' || o.__ped) return; const n = async function () { const E1 = await ingreso.cargar(); if (E1 && E1.bloquea && !(ingreso.docsOk(E1) && E1.contrato)) { T('Primero termine su ingreso: documentos y contrato.', 6000); return ingreso.abrir(); } return o.apply(this, arguments); }; n.__ped = true; window[fn] = n; });
  }
  const tY = setInterval(() => { const y = yo(); if (y && y.id) { clearInterval(tY); setTimeout(revisarIngreso, 1500); setTimeout(panelGer, 1800); } }, 900);

  /* ═════════════ Pantalla de entrada con invitación (?inv=…) ═════════════ */
  (async function () {
    const q = new URLSearchParams(location.search).get('inv'); if (!q) return; try { localStorage.setItem('ami360_inv', q); } catch (e) {}
    const { data } = await sb.rpc('esp_inv_ver', { p_codigo: q }).then(r => r, () => ({})); const lg = $('login'); if (!lg || !data) return;
    const ban = document.createElement('div'); ban.style.cssText = 'background:linear-gradient(135deg,#fff3e6,#ffe1c4);border:1px solid #f3c99b;border-radius:16px;padding:12px 14px;margin:0 0 12px;color:#6b3a0c;font-size:14px';
    ban.innerHTML = data.ok ? '<b>🩺 Registro de ' + E(data.especialidad) + '</b><br>Bienvenida, ' + E(data.nombre) + '. Escriba <b>su correo personal</b>, invente una clave de mínimo 8 caracteres, repítala y toque «Activar mi clave y entrar».' : data.usado ? '<b>Este enlace de registro ya se usó.</b><br>Entre con su correo y su clave. Si no la recuerda, toque «No recuerdo mi clave».' : '<b>El enlace de registro no es válido o se venció.</b> Pídale a gerencia uno nuevo.';
    const t = $('lgTit'); if (t) t.insertAdjacentElement('beforebegin', ban);
    if (data.ok) { const b = $('bPrimera'); if (b && $('pPrimera') && $('pPrimera').classList.contains('oculto')) b.click(); const sb2 = $('lgSub'); if (sb2) sb2.textContent = 'Use su correo personal (el que más revisa).'; }
  })();

  /* ═════════════ Gerencia: especialistas nuevos y habilitación ═════════════ */
  function mensajeWA(inv) {
    const link = APP + '?inv=' + inv.codigo; const nom = String(inv.nombre || '').split(' ').map(w => w.charAt(0) + w.slice(1).toLowerCase()).join(' ');
    return 'Doctora ' + nom + ', ¡bienvenida a la familia AMI SALUD IPS! 🩺💚\n\nNos alegra mucho empezar con usted esta labor en pediatría; deseamos que sea una labor muy próspera para los niños de Anserma y para usted.\n\nLe dejamos todo listo en nuestro software AMI SALUD 360. Así se registra:\n1. Abra este enlace en Google Chrome: ' + link + '\n2. Escriba su correo personal, invente una clave (mínimo 8 caracteres), repítala y toque «Activar mi clave y entrar».\n3. Llene su ficha personal y active la verificación en dos pasos (Google Authenticator), que es obligatoria para proteger las historias.\n\nLo primero que le va a pedir el sistema es cargar sus documentos (foto clara o PDF): hoja de vida, cédula, diploma de médico y de especialista en pediatría, actas de grado, registro médico o tarjeta profesional, ReTHUS, certificado del curso de atención a víctimas de violencia sexual, póliza de responsabilidad civil, planilla de seguridad social del mes, RUT y certificado bancario. Si tiene soporte vital, AIEPI o seguridad del paciente, súbalos también. Hasta cargar los obligatorios no se abre lo demás.\n\nLuego: suba su firma y su número de registro médico (salen en sus historias), lea y firme ahí mismo su contrato de prestación de servicios por evento, y haga el curso de inducción, donde le mostramos cómo funciona la historia clínica de pediatría (curvas de crecimiento OMS, desarrollo, vacunas, fórmula y órdenes). Al final practica con 4 pacientes de prueba.\n\nSus honorarios son los mismos de los demás especialistas, por evento, y los ve en su pantalla en «Mi liquidación».\n\nSi tiene sugerencias o cambios para la historia de pediatría, nos los escribe por la mensajería del 360 (canal «Claude») o por aquí.\n\nQuedamos atentos a la fecha de su primera jornada para empezar la publicidad. ¡Bienvenida!\n\nEdwin Rivera Pérez\nGerente · AMI SALUD IPS';
  }
  async function panelGer() {
    if (!ger()) return; const hero = document.querySelector('#t-mi .mi-hero'); if (!hero) return;
    let card = $('pedGer'); if (!card) { card = document.createElement('div'); card.id = 'pedGer'; card.className = 'card'; card.style.marginBottom = '14px'; hero.insertAdjacentElement('afterend', card); }
    const { data, error } = await sb.rpc('esp_ingreso_ger'); if (error) { card.innerHTML = '<p class="muted">' + E(error.message) + '</p>'; return; }
    const L = data || []; if (!L.length) { card.remove(); return; }
    card.innerHTML = '<h3 style="margin:0;color:var(--v)">🩺 Especialistas nuevos · ingreso por invitación</h3><p class="muted" style="margin:4px 0 8px">Se registran solos con su enlace. Primero cargan documentos (sin eso no usan nada), luego firma y registro, contrato por evento y curso.</p>' +
      L.map((x, i) => { const s = x.estado; const ob = s ? (s.docs || []).filter(d => d.obligatorio) : [], ok = ob.filter(d => ['CUMPLE', 'REVISAR', 'NA'].includes(d.estado)).length, rev = s ? (s.docs || []).filter(d => d.estado === 'REVISAR').length : 0;
        const chip = (t, b) => '<span class="mi-chip" style="display:inline-block;margin:2px;background:' + (b ? '#e7f6f1;color:#0b4f43' : '#fff4e5;color:#8a5300') + '">' + (b ? '✔ ' : '⏳ ') + t + '</span>';
        return '<div style="border:1.5px solid #e3efeb;border-radius:14px;padding:10px 12px;margin:6px 0"><b>' + E(x.nombre) + '</b> · ' + E(x.especialidad) + (x.usado_en ? ' · registrada el ' + E(new Date(x.usado_en).toLocaleDateString('es-CO')) + ' (' + E(x.correo) + ')' : ' · <span style="color:#b7791f">todavía no se registra</span> · el enlace vence el ' + E(new Date(x.vence).toLocaleDateString('es-CO'))) + '<div style="margin-top:4px">' +
          (s ? chip('Documentos ' + ok + '/' + ob.length + (rev ? ' · ' + rev + ' por revisar' : ''), ok === ob.length) + chip('Firma', s.tiene_firma) + chip('Registro ' + (s.registro || ''), !!s.registro) + chip('Contrato', !!s.contrato) + chip('Curso', s.curso) : '') + '</div>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px"><button class="btn peq" data-pgw="' + i + '">📋 Copiar mensaje de WhatsApp</button><button class="btn sec peq" data-pgl="' + i + '">🔗 Copiar enlace</button>' + (s && s.persona_id && window.thpFicha ? '<button class="btn sec peq" data-pgd="' + s.persona_id + '">📄 Revisar documentos</button>' : '') + (s && s.contrato ? '<button class="btn sec peq" data-pgc="' + x.personal_id + '">🖨 Ver contrato</button>' : '') + (/pediatr/i.test(x.especialidad) ? '<button class="btn sec peq" data-pgh="1">✅ Habilitación de pediatría</button>' : '') + '</div></div>'; }).join('');
    const copia = async t => { try { await navigator.clipboard.writeText(t); T('📋 Copiado'); } catch (e) { prompt('Copie:', t); } };
    card.querySelectorAll('[data-pgw]').forEach(b => b.onclick = () => copia(mensajeWA(L[b.dataset.pgw])));
    card.querySelectorAll('[data-pgl]').forEach(b => b.onclick = () => copia(APP + '?inv=' + L[b.dataset.pgl].codigo));
    card.querySelectorAll('[data-pgd]').forEach(b => b.onclick = () => window.thpFicha(+b.dataset.pgd));
    card.querySelectorAll('[data-pgc]').forEach(b => b.onclick = () => window.pedContratoImprimir(+b.dataset.pgc));
    card.querySelectorAll('[data-pgh]').forEach(b => b.onclick = () => window.pedChecklist('Pediatría'));
  }
  const origMi = window.cargarMi; if (typeof origMi === 'function') window.cargarMi = async function () { const r = await origMi.apply(this, arguments); setTimeout(panelGer, 800); return r; };

  window.pedChecklist = async function (serv) {
    serv = serv || 'Pediatría'; const { data, error } = await sb.rpc('hab_check_lista', { p_servicio: serv }); if (error) return T(error.message, 6000);
    const L = data || []; const EST = ['CUMPLE', 'PARCIAL', 'NO CUMPLE', 'POR VERIFICAR', 'NO APLICA'], COL = { CUMPLE: '#13a37f', PARCIAL: '#d98a12', 'NO CUMPLE': '#d64545', 'POR VERIFICAR': '#7b8b87', 'NO APLICA': '#9aa' };
    const d = document.createElement('div'); d.className = 'ingF'; d.style.zIndex = 9100; document.body.appendChild(d);
    const pinta = () => { const cnt = EST.map(s => [s, L.filter(x => x.estado === s).length]); const ap = L.filter(x => x.estado !== 'NO APLICA'), pc = ap.length ? Math.round(100 * ap.filter(x => x.estado === 'CUMPLE').length / ap.length) : 0; const grupos = [...new Set(L.map(x => x.grupo))];
      d.innerHTML = '<div class="ingB"><div class="ingH" style="background:linear-gradient(135deg,#1c5d93,#2f86c9)"><h2>✅ Habilitación de ' + E(serv) + ' · lista de chequeo</h2><p>Borrador de autoevaluación (Res. 3100 de 2019). Consulta externa · servicio REPS 342 · sede 01. <b>No se ha radicado nada.</b></p><button class="btn sec" id="ckX" style="position:absolute;right:16px;top:16px;background:#ffffff22;color:#fff;border:1px solid #ffffff55">Cerrar ✕</button></div><div class="ingC">' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><span class="pdRing" style="--p:' + pc + ';--rc:' + (pc >= 90 ? '#13a37f' : pc >= 60 ? '#e3a21a' : '#d64545') + ';width:58px;height:58px" data-t="' + pc + '%"></span>' + cnt.map(c => '<span class="ingE" style="background:#f3f6f5;color:' + COL[c[0]] + '">' + c[0] + ': ' + c[1] + '</span>').join('') + '<button class="btn peq" id="ckImp" style="margin-left:auto">🖨 Imprimir autoevaluación (borrador)</button></div>' +
        grupos.map(g => '<h4 style="margin:16px 0 4px;color:#1c5d93">' + E(g) + '</h4><table class="chkT"><tr><th style="width:44%">Criterio</th><th style="width:16%">Estado</th><th>Evidencia / qué falta</th></tr>' + L.filter(x => x.grupo === g).map(x => '<tr><td><b>' + E(x.item) + '</b><br><small class="muted">' + E(x.norma || '') + '</small></td><td><select data-ck="' + x.id + '" style="color:' + COL[x.estado] + ';font-weight:800">' + EST.map(s => '<option' + (s === x.estado ? ' selected' : '') + '>' + s + '</option>').join('') + '</select></td><td><small>' + E(x.evidencia || '') + '</small><input data-ckn="' + x.id + '" value="' + E(x.nota || '') + '" placeholder="Nota de gerencia" style="width:100%;margin-top:3px;font-size:12.5px"></td></tr>').join('') + '</table>').join('') + '</div></div>';
      $('ckX').onclick = () => d.remove();
      d.querySelectorAll('[data-ck]').forEach(s => s.onchange = async () => { const x = L.find(z => z.id == s.dataset.ck); const { error: e2 } = await sb.rpc('hab_check_set', { p_id: x.id, p_estado: s.value, p_nota: (d.querySelector('[data-ckn="' + x.id + '"]') || {}).value || x.nota || null }); if (e2) return T(e2.message); x.estado = s.value; pinta(); });
      d.querySelectorAll('[data-ckn]').forEach(i => i.onchange = async () => { const x = L.find(z => z.id == i.dataset.ckn); const { error: e2 } = await sb.rpc('hab_check_set', { p_id: x.id, p_estado: x.estado, p_nota: i.value }); if (e2) return T(e2.message); x.nota = i.value; T('Nota guardada'); });
      $('ckImp').onclick = () => { const w = window.open('', '_blank'); if (!w) return; w.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Autoevaluación ' + E(serv) + '</title><style>body{font:12.5px/1.45 system-ui,Arial;color:#1d2a27;margin:24px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #cfdcd8;padding:5px;text-align:left;vertical-align:top}th{background:#eef5f3}h3{color:#1c5d93;margin:14px 0 4px}</style></head><body>' + membrete('Sistema de calidad · Habilitación') + '<h2 style="margin:0;color:#0f6f5c">Autoevaluación de estándares de habilitación — BORRADOR</h2><p>Servicio: <b>Consulta externa de ' + E(serv) + ' (código 342)</b> · Sede 01 · Modalidad intramural · Resolución 3100 de 2019. Cumplimiento: <b>' + pc + ' %</b> (sin contar los que no aplican). Documento interno para revisión de gerencia; no constituye radicación ante la Secretaría de Salud.</p>' + grupos.map(g => '<h3>' + E(g) + '</h3><table><tr><th style="width:42%">Criterio</th><th style="width:13%">Estado</th><th>Evidencia y observaciones</th></tr>' + L.filter(x => x.grupo === g).map(x => '<tr><td>' + E(x.item) + '<br><small>' + E(x.norma || '') + '</small></td><td><b>' + E(x.estado) + '</b></td><td>' + E(x.evidencia || '') + (x.nota ? '<br><i>' + E(x.nota) + '</i>' : '') + '</td></tr>').join('') + '</table>').join('') + '<p style="margin-top:24px">Revisó: ______________________ &nbsp; Fecha: ____________</p>' + PIE + '<script>setTimeout(()=>print(),500)<\/script></body></html>'); w.document.close(); };
    };
    pinta();
  };
})();
