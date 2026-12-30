/* AMI SALUD 360 Nube · NOTA DE TOMA DE MUESTRA DEL LABORATORIO (v432 · 30 dic 2026 · orden de gerencia)
   Cuando Lina (auxiliar) o la bacterióloga sangra o recibe la muestra de un paciente, no solo lo recibe: verifica la orden y deja
   la nota con lo que pide la norma (Res. 3100/2019, paquete de identificación correcta y laboratorio seguro del MinSalud, CLSI GP41):
   orden verificada, dos identificadores + confirmación verbal, consentimiento cuando aplica, ayuno/medicamentos/embarazo, hora,
   tipo de toma, brazo y vena, punciones, torniquete, tubos, complicaciones y conducta, rotulado frente al paciente, muestra
   rechazada o por repetir, observaciones, quién tomó y la hora real (la pone el servidor; no se edita, se anula con motivo).
   - Se engancha solo: envuelve window.locLab (mod_labctl.js), que mod_cuadros.js llama cada vez que pinta el día del laboratorio
     (pestañas «Toma de muestras» y «Resultados»). En cada paciente pone «🩸 Nota de toma de muestra», las notas hechas y el aviso
     de toma difícil en una visita anterior. No cambia nada de lo que ya hace esa pantalla.
   - Si Lina toca «✍️ Firmar toma de muestra» sin nota, le recuerda hacerla (TM_EXIGIR = true la vuelve obligatoria).
   - Con complicación, ofrece enviarla de una vez a Seguridad del paciente (cal_eventos, el mismo reporte de Calidad).
   - Gerencia, Calidad y la bacterióloga: «📊 Informe de toma de muestras» (tomas por día, punciones promedio, % complicaciones,
     por funcionario, rechazos y cuántas comandas firmadas tienen nota).
   Base (SQL v432): rpc tm_registrar, tm_anular, tm_ver, tm_paciente, tm_dia, tm_informe.
   Usa de index.html: sb, YO, esc, toast, hoyISO. Globales nuevas: tmNota, tmVer, tmHistorial, tmInforme. */
(function () {
  if (window.tmNota) return;
  const TM_EXIGIR = false; /* true = no deja firmar la toma de muestra sin la nota (decisión de gerencia) */
  const e = s => (typeof esc === 'function' ? esc(String(s == null ? '' : s)) : String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]));
  const T = (t, ms) => (typeof toast === 'function' ? toast(t, ms) : console.log(t));
  const hoy = () => (typeof hoyISO === 'function' ? hoyISO() : new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10));
  const rpc = async (f, a) => { const { data, error } = await sb.rpc(f, a || {}); if (error) throw new Error(error.message); return data; };
  const enVista = () => !!(window.czVista && window.czVista());
  const fe = f => f ? String(f).slice(0, 10).split('-').reverse().join('/') : '';
  const hh = t => t ? new Date(t).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' }) : '';
  const fh = t => t ? new Date(t).toLocaleString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' }) : '';
  const pn = n => String(n || '').trim().split(/\s+/)[0].toLowerCase().replace(/^./, c => c.toUpperCase());
  const uid = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'tm-' + Date.now() + '-' + Math.random().toString(36).slice(2);
  const ahoraHM = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Bogota' });

  /* Listas (las mismas que valida el SQL) */
  const ORIG = [['MEDICO', '🩺 Orden de nuestro médico'], ['AFUERA', '📄 Orden de afuera'], ['PROPIA', '🙋 Sin orden (lo pide el paciente)'], ['SIN_REGISTRO', '❔ Recepción no registró el origen']];
  const TIPOS = [['VENOSA', '🩸 Venosa'], ['CAPILAR', '👆 Capilar'], ['ORINA', '🧪 Orina'], ['HECES', '💩 Heces'], ['SECRECION', '🧫 Secreción / frotis'], ['OTRA', 'Otra']];
  const BRAZO = [['IZQUIERDO', 'Izquierdo'], ['DERECHO', 'Derecho'], ['NO_APLICA', 'No aplica']];
  const SITIO = [['CUBITAL_MEDIANA', 'Cubital mediana'], ['CEFALICA', 'Cefálica'], ['BASILICA', 'Basílica'], ['DORSO_MANO', 'Dorso de la mano'], ['DEDO', 'Dedo (capilar)'], ['TALON', 'Talón (bebé)'], ['OTRO', 'Otro']];
  const TORN = [['MENOS_1', 'Menos de 1 minuto'], ['MAS_1', 'Más de 1 minuto'], ['NO_USO', 'No se usó']];
  const REC = [['ROJO', 'Rojo', '#d93025'], ['AMARILLO', 'Amarillo', '#e0b000'], ['LILA', 'Lila', '#8e44ad'], ['AZUL', 'Azul (citrato)', '#1e6fd9'], ['GRIS', 'Gris (fluoruro)', '#7f8c8d'], ['VERDE', 'Verde (heparina)', '#1e8449'], ['ORINA', 'Frasco orina', '#c9a227'], ['HECES', 'Frasco heces', '#8d6e63'], ['HISOPO', 'Hisopo', '#5d6d7e'], ['LAMINA', 'Lámina', '#2e86c1'], ['OTRO', 'Otro', '#566573']];
  const COMP = [['NINGUNA', '✅ Ninguna'], ['HEMATOMA', 'Hematoma'], ['VASOVAGAL', 'Mareo / desmayo (vasovagal)'], ['PUNCION_FALLIDA', 'Punción fallida'], ['DOLOR_INTENSO', 'Dolor intenso'], ['SANGRADO_PROLONGADO', 'Sangrado prolongado'], ['PARESTESIA', 'Corrientazo / hormigueo (nervio)'], ['PUNCION_ARTERIAL', 'Punción arterial'], ['ALERGIA', 'Alergia (látex, alcohol)'], ['OTRA', 'Otra']];
  const RECH = [['NINGUNO', '✅ Muestra adecuada'], ['REPETIR', '🔁 Queda por repetir'], ['RECHAZADA', '⛔ Rechazada']];
  const MOTR = ['Hemolizada', 'Coagulada', 'Insuficiente', 'Mal rotulada', 'Lipémica', 'Paciente sin ayuno', 'Otra'];
  const txt = (L, k) => (L.find(x => x[0] === k) || [k, k])[1];

  function css() {
    if (document.getElementById('tmCss')) return;
    const s = document.createElement('style'); s.id = 'tmCss';
    s.textContent = '.tm-fondo{position:fixed;inset:0;background:#05221ccc;z-index:9000;overflow:auto;padding:12px}.tm-caja{max-width:760px;margin:0 auto;background:var(--fondo,#f4f8f7);border-radius:20px;padding:12px}' +
      '.tm-hero{background:linear-gradient(135deg,#5b2d91,#6a3fb0 55%,#8e5bd6);color:#fff;border-radius:16px;padding:14px 16px;display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:10px}.tm-hero h2{margin:0;font-size:20px}.tm-hero p{margin:2px 0 0;opacity:.92;font-size:13.5px}.tm-hero .tm-x{margin-left:auto;background:#ffffff22;color:#fff;border:1px solid #ffffff66;border-radius:12px;padding:8px 14px;font-weight:700;cursor:pointer}' +
      '.tm-sec{background:#fff;border:1px solid #e1e9e6;border-radius:14px;padding:12px 14px;margin-bottom:10px}.tm-sec h3{margin:0 0 8px;font-size:16px;color:#3d1f6b}.tm-sec.mal{border:2px solid #c0392b}' +
      '.tm-ch{display:flex;gap:6px;flex-wrap:wrap}.tm-ch button{border:1.5px solid #c9d8d4;background:#fff;border-radius:20px;padding:9px 13px;font-weight:700;font-size:14px;cursor:pointer;color:#1d3a33}.tm-ch button.on{background:#6a3fb0;color:#fff;border-color:#6a3fb0}' +
      '.tm-ok{display:flex;gap:10px;align-items:flex-start;padding:9px 10px;margin:4px 0;border-radius:10px;background:#f7f5fc;border:1.5px solid #ddd2f0;text-transform:none;font-weight:600;font-size:14.5px;color:#1d3a33;cursor:pointer}.tm-ok input{width:22px;height:22px;flex:none;margin:0}' +
      '.tm-sec label.tm-l{display:block;font-size:12.5px;font-weight:700;color:#445b55;margin:8px 0 3px;text-transform:none}.tm-sec input[type=text],.tm-sec input[type=time],.tm-sec input[type=date],.tm-sec input[type=number],.tm-sec textarea{width:100%;box-sizing:border-box;font-size:15px;padding:9px 10px}' +
      '.tm-num{display:flex;align-items:center;gap:8px}.tm-num button{width:44px;height:44px;border-radius:12px;border:1.5px solid #c9d8d4;background:#fff;font-size:22px;font-weight:900;cursor:pointer}.tm-num b{font-size:24px;min-width:34px;text-align:center}' +
      '.tm-rec{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px}.tm-rec div{display:flex;align-items:center;gap:6px;border:1.5px solid #e1e9e6;border-radius:12px;padding:5px 6px;font-size:13px;font-weight:700}.tm-rec i{width:14px;height:14px;border-radius:4px;display:inline-block;flex:none}.tm-rec span{flex:1}.tm-rec button{width:32px;height:32px;border-radius:9px;border:1.5px solid #c9d8d4;background:#fff;font-weight:900;cursor:pointer}.tm-rec b{min-width:16px;text-align:center}' +
      '.tm-av{background:#fff4e5;border:1.5px solid #f0b56b;color:#8a4b00;border-radius:10px;padding:8px 10px;font-size:13.5px;margin:6px 0}.tm-mal{background:#fdecea;border:1.5px solid #e8a39b;color:#a3261c;border-radius:10px;padding:8px 10px;font-size:13.5px;margin:6px 0}' +
      '.tm-pie{position:sticky;bottom:0;background:var(--fondo,#f4f8f7);padding:10px 0 4px;display:flex;gap:8px;flex-wrap:wrap;align-items:center}.tm-pie .btn{font-size:16px;padding:12px 18px}' +
      '.tm-box{margin-top:10px;border:2px solid #ddd2f0;border-radius:14px;padding:8px 12px;background:#fbf9ff}.tm-nota{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:13.5px;padding:4px 0;border-top:1px dashed #e4dbf3}.tm-nota:first-of-type{border-top:0}.tm-nota.an{opacity:.55;text-decoration:line-through}' +
      '.tm-t{overflow-x:auto}.tm-t table{width:100%;border-collapse:collapse}.tm-t td,.tm-t th{padding:6px 7px;border-bottom:1px solid #e6eeeb;text-align:left;font-size:13px}.tm-t th{font-size:12px;color:#456;background:#f6faf9}.tm-t .n{text-align:right}' +
      '.tm-k{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;margin-bottom:10px}.tm-k div{background:#fff;border:1px solid #e1e9e6;border-radius:12px;padding:9px 11px}.tm-k b{display:block;font-size:21px;color:#18322c}.tm-k span{font-size:12px;color:#5b6f6a;font-weight:600}' +
      '.tm-dl{display:grid;grid-template-columns:minmax(120px,38%) 1fr;gap:4px 10px;font-size:14px}.tm-dl dt{color:#5b6f6a;font-weight:700}.tm-dl dd{margin:0}' +
      '@media(max-width:640px){.tm-fondo{padding:0}.tm-caja{border-radius:0;padding:8px;min-height:100%}.tm-ch button{flex:1 1 auto}}';
    document.head.appendChild(s);
  }
  function ventana(id) { css(); let d = document.getElementById(id); if (d) d.remove(); d = document.createElement('div'); d.id = id; d.className = 'tm-fondo'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); document.body.appendChild(d); return d; }
  const chipsH = (k, L, sel, multi) => '<div class="tm-ch" data-ch="' + k + '"' + (multi ? ' data-multi="1"' : '') + '>' + L.map(x => '<button type="button" data-v="' + x[0] + '" class="' + ((multi ? (sel || []).includes(x[0]) : sel === x[0]) ? 'on' : '') + '">' + e(x[1]) + '</button>').join('') + '</div>';
  const okH = (k, t, on) => '<label class="tm-ok"><input type="checkbox" data-ok="' + k + '"' + (on ? ' checked' : '') + '><span>' + t + '</span></label>';

  /* ═════════ Estado del día (lo último que se pintó) ═════════ */
  const DIA = { fecha: null, data: null, box: null, recargar: null };
  const notasDe = doc => ((DIA.data && DIA.data.notas) || []).filter(n => n.documento === doc);
  const activa = doc => notasDe(doc).some(n => n.estado === 'ACTIVA');

  /* ═════════ Gancho en el día del laboratorio ═════════ */
  async function pintarDia(box, fecha, recargar) {
    if (!box || !box.isConnected || !box.querySelector('[data-locbox]')) return;
    let D; try { D = await rpc('tm_dia', { p_fecha: fecha }); } catch (x) { console.warn('tm_dia', x.message); return; } /* sin SQL v432 o sin permiso: no pinta nada */
    if (!box.isConnected) return; css();
    Object.assign(DIA, { fecha, data: D, box, recargar });
    const tomar = D.puede_tomar && !enVista();
    if (D.puede_informe && !box.querySelector('[data-tminf]')) { const b = document.createElement('div'); b.style.cssText = 'display:flex;justify-content:flex-end;margin:0 0 8px'; b.innerHTML = '<button type="button" class="btn sec peq" data-tminf>📊 Informe de toma de muestras</button>'; box.prepend(b); b.querySelector('button').onclick = () => window.tmInforme(); }
    const com = {}; (D.comandas || []).forEach(c => com[c.documento] = c);
    box.querySelectorAll('[data-locbox]').forEach(caja => {
      const doc = caja.dataset.locbox, card = caja.closest('.card') || caja.parentNode; const viejo = card.querySelector('[data-tmbox]'); if (viejo) viejo.remove();
      const N = notasDe(doc), ant = (D.antecedentes || []).find(a => a.documento === doc), ord = (D.ordenes || []).find(o => o.documento === doc), dev = !!(ord && ord.devuelta);
      const pac = (com[doc] && com[doc].paciente) || '';
      const div = document.createElement('div'); div.className = 'tm-box'; div.setAttribute('data-tmbox', doc);
      div.innerHTML = '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:space-between"><b style="color:#5b2d91">🩸 Nota de toma de muestra</b>' +
        (tomar ? '<button type="button" class="btn peq" data-tmn style="background:#6a3fb0' + (dev ? ';opacity:.45" disabled title="Orden devuelta a recepción: espere la corrección"' : '"') + '>' + (N.some(n => n.estado === 'ACTIVA') ? '＋ Otra nota (repetición)' : '🩸 Hacer la nota') + '</button>' : '') + '</div>' +
        (ant ? '<div class="tm-av">⚠️ <b>Toma difícil la vez pasada</b> (' + fe(ant.fecha) + '): ' + ant.punciones + ' punción(es)' + ((ant.complicaciones || []).filter(c => c !== 'NINGUNA').length ? ' · ' + ant.complicaciones.filter(c => c !== 'NINGUNA').map(c => txt(COMP, c)).join(', ') : '') + (ant.brazo && ant.brazo !== 'NO_APLICA' ? ' · brazo ' + txt(BRAZO, ant.brazo).toLowerCase() : '') + (ant.sitio ? ' · ' + txt(SITIO, ant.sitio).toLowerCase() : '') + (ant.observaciones ? ' · «' + e(ant.observaciones) + '»' : '') + '</div>' : '') +
        (N.length ? N.map(n => { const c = (n.complicaciones || []).filter(x => x !== 'NINGUNA'); return '<div class="tm-nota' + (n.estado === 'ANULADA' ? ' an' : '') + '"><span style="flex:1;min-width:200px">' + (n.estado === 'ANULADA' ? 'Anulada · ' : '') + '<b>' + hh(n.hora_toma) + '</b> · ' + e(pn(n.tomo_nombre)) + ' · ' + (n.tipos || []).map(t => txt(TIPOS, t).replace(/^\S+\s/, '')).join(', ') + (n.punciones ? ' · ' + n.punciones + (n.punciones === 1 ? ' punción' : ' punciones') : '') + ' · ' + (c.length ? '<b style="color:#a3261c">' + c.map(x => txt(COMP, x)).join(', ') + '</b>' : 'sin complicaciones') + (n.rechazo !== 'NINGUNO' ? ' · <b style="color:#a3261c">' + txt(RECH, n.rechazo).replace(/^\S+\s/, '') + '</b>' : '') + (n.evento_id ? ' · ⚠️ reportado a Seguridad del paciente' : '') + '</span><button type="button" class="btn sec peq" data-tmv="' + n.id + '">Ver</button></div>'; }).join('')
          : '<div class="muted" style="font-size:13px;margin-top:4px">' + (tomar ? 'Al sangrar o recibir la muestra: verifique la orden, identifique al paciente y deje la nota.' : 'Todavía no hay nota.') + '</div>') +
        '<div style="margin-top:4px"><button type="button" class="btn sec peq" data-tmh style="padding:3px 10px;font-size:12.5px">🗂 Historial de tomas del paciente</button></div>';
      caja.parentNode.insertBefore(div, caja);
      const bn = div.querySelector('[data-tmn]'); if (bn) bn.onclick = () => window.tmNota({ fecha, documento: doc, paciente: pac || (card.querySelector('b') ? card.querySelector('b').textContent.replace(/^\d+\.\s*/, '') : '') });
      div.querySelectorAll('[data-tmv]').forEach(b => b.onclick = () => window.tmVer(+b.dataset.tmv));
      div.querySelector('[data-tmh]').onclick = () => window.tmHistorial(doc, pac);
    });
    /* Recordatorio al firmar la toma de muestra sin nota (no toca el botón: lo intercepta antes, en captura) */
    if (!box.__tmCap) {
      box.__tmCap = 1;
      box.addEventListener('click', ev => {
        const b = ev.target.closest && ev.target.closest('[data-ldmu]'); if (!b || b.__tmOk || b.disabled || !DIA.data || !DIA.data.puede_tomar || enVista()) return;
        const card = b.closest('.card'), lb = card && card.querySelector('[data-locbox]'), doc = lb && lb.dataset.locbox; if (!doc || activa(doc)) return;
        ev.stopPropagation(); ev.preventDefault();
        const pac = ((DIA.data.comandas || []).find(c => c.documento === doc) || {}).paciente || '';
        const D = ventana('tmRec'); D.style.display = 'grid'; D.style.placeItems = 'center';
        D.innerHTML = '<div class="tm-caja" style="max-width:460px;border-radius:18px"><h3 style="margin:4px 0 6px;color:#5b2d91">🩸 Falta la nota de toma de muestra</h3><p style="margin:0 0 10px">' + e(pac) + ' · C.C. ' + e(doc) + '</p><p class="muted" style="margin:0 0 12px">Antes de firmar, deje la nota: orden verificada, identificación, punciones y cómo salió todo.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-a style="background:#6a3fb0">🩸 Hacer la nota ahora</button>' + (TM_EXIGIR ? '' : '<button class="btn sec" data-b>Firmar sin nota</button>') + '<button class="btn sec" data-c>Cancelar</button></div></div>';
        D.querySelector('[data-a]').onclick = () => { D.remove(); window.tmNota({ fecha: DIA.fecha, documento: doc, paciente: pac }); };
        D.querySelector('[data-c]').onclick = () => D.remove();
        const sb2 = D.querySelector('[data-b]'); if (sb2) sb2.onclick = () => { D.remove(); b.__tmOk = true; b.click(); setTimeout(() => { b.__tmOk = false; }, 0); };
      }, true);
    }
  }
  function enganchar() {
    if (typeof window.locLab !== 'function') return false; if (window.locLab.__tm) return true;
    const o = window.locLab;
    window.locLab = async function (box, fecha, recargar) { let r; try { r = await o.apply(this, arguments); } catch (x) { console.warn('locLab', x); } try { await pintarDia(box, fecha, recargar); } catch (x) { console.warn('tomamuestra', x); } return r; };
    window.locLab.__tm = 1; return true;
  }
  if (!enganchar()) { let n = 0; const t = setInterval(() => { if (enganchar() || ++n > 120) clearInterval(t); }, 500); }
  const repintar = () => { if (DIA.box && DIA.box.isConnected) pintarDia(DIA.box, DIA.fecha, DIA.recargar); };

  /* ═════════ Formulario ═════════ */
  window.tmNota = async function (o) {
    o = o || {}; if (enVista()) return T('Está mirando la pantalla de otra persona: no se registra nada.');
    if (!o.documento) return T('Falta el paciente.');
    const fecha = o.fecha || hoy(), ord = ((DIA.fecha === fecha && DIA.data && DIA.data.ordenes) || []).find(x => x.documento === o.documento) || {};
    if (ord.devuelta) return T('La orden está devuelta a recepción: espere la corrección antes de tomar la muestra.', 6000);
    let P = {}; try { const r = await sb.from('pacientes').select('nombre,documento,tipo_doc,sexo,fecha_nac').eq('documento', o.documento).maybeSingle(); P = (r && r.data) || {}; } catch (x) { }
    const edad = P.fecha_nac ? Math.floor((Date.now() - new Date(P.fecha_nac + 'T12:00').getTime()) / 31557600000) : null, mujer = P.sexo === 'M', hombre = P.sexo === 'H';
    const ex = (ord.examenes || o.examenes || []).filter(Boolean), vih = ex.some(x => /\b(VIH|HIV)\b/i.test(x)), nombre = P.nombre || o.paciente || '';
    const F = { uid: uid(), fecha, documento: o.documento, paciente: nombre, atencion_ids: ord.atencion_ids || [], examenes: ex,
      orden_origen: ord.origen || 'SIN_REGISTRO', orden_quien: '', orden_verificada: false, examenes_coinciden: false,
      id_nombre: false, id_documento: false, id_verbal: false, id_quien: edad != null && edad < 18 ? 'ACOMPANANTE' : 'PACIENTE', acompanante: '',
      consentimiento: vih ? 'ESCRITO' : 'NO_APLICA', ayuno: 'NO_REQUIERE', ayuno_horas: '', medicamentos: '', ultima_dosis: '', embarazo: hombre || (edad != null && (edad < 10 || edad > 55)) ? 'NO_APLICA' : '', fum: '', otras_condiciones: '',
      hora: ahoraHM(), tipos: ['VENOSA'], brazo: '', sitio: '', sitio_otro: '', punciones: 1, torniquete: 'MENOS_1', muestras: {},
      complicaciones: ['NINGUNA'], conducta: '', reportar_evento: true, evento_dano: 'NO', indicaciones: false, sale_bien: true, rotulado: false, rechazo: 'NINGUNO', rechazo_motivo: '', observaciones: '' };
    const D = ventana('tmForm');
    const pinta = () => {
      const pun = F.tipos.includes('VENOSA') || F.tipos.includes('CAPILAR'), comp = !F.complicaciones.includes('NINGUNA');
      D.innerHTML = '<div class="tm-caja"><div class="tm-hero"><div style="font-size:32px">🩸</div><div><h2>Nota de toma de muestra</h2><p><b>' + e(nombre) + '</b> · ' + e(P.tipo_doc || 'CC') + ' ' + e(o.documento) + (edad != null ? ' · ' + edad + ' años' : '') + (mujer ? ' · Femenino' : hombre ? ' · Masculino' : '') + ' · comanda del ' + fe(fecha) + '</p></div><button class="tm-x" data-x>✕ Cerrar</button></div>' +
        /* 1 · Orden */
        '<div class="tm-sec" data-s="orden"><h3>1 · 📄 Orden médica</h3>' + chipsH('orden_origen', ORIG, F.orden_origen) +
        (F.orden_origen === 'MEDICO' || F.orden_origen === 'AFUERA' ? '<label class="tm-l">¿Quién la ordena? (médico o entidad)</label><input type="text" data-f="orden_quien" maxlength="160" value="' + e(F.orden_quien) + '" placeholder="Ej.: Dr. Juan Pablo Cárdenas · o · Nueva EPS, Dr. …">' : F.orden_origen === 'PROPIA' ? '<div class="tm-av">Sin orden médica: el paciente pide los exámenes por su cuenta. Confírmele la lista en voz alta.</div>' : '<div class="tm-av">Recepción no registró de dónde viene la orden: pregúntele al paciente y escoja arriba.</div>') +
        '<label class="tm-l">Exámenes facturados</label><div style="font-size:14.5px;font-weight:700">' + (ex.length ? ex.map(e).join(' · ') : '<span style="color:#a3261c">No encontré exámenes: revise la comanda</span>') + '</div>' + (ord.estado === 'VERIFICADA' ? '<div style="color:#0f6f5c;font-size:13px;margin-top:4px">✅ Ya se confirmaron con el paciente en el control de la orden.</div>' : '') +
        okH('orden_verificada', F.orden_origen === 'PROPIA' ? 'Le leí la lista al paciente y confirma que son los exámenes que pidió' : 'Tengo la orden a la vista y la revisé (paciente, fecha, firma del médico)', F.orden_verificada) +
        okH('examenes_coinciden', 'Los exámenes facturados coinciden con la orden', F.examenes_coinciden) +
        '<div class="muted" style="font-size:12.5px">Si no coinciden, no tome la muestra: cierre esta ventana y use «↩️ Devolver a recepción».</div></div>' +
        /* 2 · Identificación */
        '<div class="tm-sec" data-s="id"><h3>2 · 🪪 Identificación (dos identificadores)</h3><p class="muted" style="margin:0 0 4px;font-size:13px">Pregunte abierto: «¿Cómo se llama y cuál es su número de documento?». No pregunte «¿Usted es…?».</p>' +
        okH('id_nombre', 'Nombre completo confirmado: <b>' + e(nombre) + '</b>', F.id_nombre) + okH('id_documento', 'Documento confirmado: <b>' + e(o.documento) + '</b>', F.id_documento) + okH('id_verbal', 'Lo dijo en voz alta ' + (F.id_quien === 'ACOMPANANTE' ? 'el acompañante' : 'el paciente') + ' y coincide con la comanda', F.id_verbal) +
        '<label class="tm-l">¿Quién confirmó la identidad?</label>' + chipsH('id_quien', [['PACIENTE', 'El paciente'], ['ACOMPANANTE', 'Acompañante (menor o no puede hablar)']], F.id_quien) +
        (F.id_quien === 'ACOMPANANTE' ? '<label class="tm-l">Nombre y parentesco del acompañante</label><input type="text" data-f="acompanante" maxlength="160" value="' + e(F.acompanante) + '" placeholder="Ej.: María López, mamá">' : '') + '</div>' +
        /* 3 · Consentimiento */
        '<div class="tm-sec" data-s="cons"><h3>3 · ✍️ Consentimiento</h3>' + chipsH('consentimiento', [['NO_APLICA', 'No aplica'], ['VERBAL', 'Verbal'], ['ESCRITO', 'Escrito firmado']], F.consentimiento) + (vih ? '<div class="tm-mal">La prueba de VIH necesita consentimiento informado <b>escrito</b> y asesoría antes de la toma.</div>' : '') + '</div>' +
        /* 4 · Preanalítica */
        '<div class="tm-sec" data-s="pre"><h3>4 · 🍽 Antes de la toma</h3><label class="tm-l">Ayuno</label>' + chipsH('ayuno', [['NO_REQUIERE', 'No lo requiere'], ['SI', 'Sí cumple'], ['NO', 'No cumple']], F.ayuno) +
        (F.ayuno !== 'NO_REQUIERE' ? '<label class="tm-l">Horas de ayuno</label><input type="number" inputmode="decimal" min="0" max="48" step="0.5" data-f="ayuno_horas" value="' + e(F.ayuno_horas) + '" placeholder="Ej.: 10">' : '') +
        '<label class="tm-l">Medicamentos que toma (si aplica)</label><input type="text" data-f="medicamentos" maxlength="400" value="' + e(F.medicamentos) + '" placeholder="Ej.: metformina, warfarina, levotiroxina…">' +
        (F.medicamentos ? '<label class="tm-l">Última dosis</label><input type="text" data-f="ultima_dosis" maxlength="120" value="' + e(F.ultima_dosis) + '" placeholder="Ej.: hoy 6:00 a. m.">' : '') +
        (!hombre ? '<label class="tm-l">¿Embarazo?</label>' + chipsH('embarazo', [['NO_APLICA', 'No aplica'], ['NO', 'No'], ['SI', 'Sí'], ['NO_SABE', 'No sabe']], F.embarazo) + (F.embarazo && F.embarazo !== 'NO_APLICA' ? '<label class="tm-l">Fecha de la última menstruación (FUM)</label><input type="date" data-f="fum" max="' + hoy() + '" value="' + e(F.fum) + '">' : '') : '') +
        '<label class="tm-l">Otras condiciones (ejercicio, alcohol, enfermedad reciente…)</label><input type="text" data-f="otras_condiciones" maxlength="400" value="' + e(F.otras_condiciones) + '"></div>' +
        /* 5 · Toma */
        '<div class="tm-sec" data-s="toma"><h3>5 · 🩸 La toma</h3><label class="tm-l">Hora de la toma (hoy)</label><input type="time" data-f="hora" value="' + e(F.hora) + '" style="max-width:160px"><div class="muted" style="font-size:12px">La hora en que se guarda la nota la pone el sistema y no se cambia.</div>' +
        '<label class="tm-l">Tipo de toma (puede marcar varias)</label>' + chipsH('tipos', TIPOS, F.tipos, true) +
        (pun ? '<label class="tm-l">Brazo</label>' + chipsH('brazo', BRAZO, F.brazo) + '<label class="tm-l">Sitio de la punción</label>' + chipsH('sitio', SITIO, F.sitio) + (F.sitio === 'OTRO' ? '<input type="text" data-f="sitio_otro" maxlength="80" value="' + e(F.sitio_otro) + '" placeholder="¿Cuál?" style="margin-top:6px">' : '') +
          '<label class="tm-l">Número de punciones (cada vez que entró la aguja)</label><div class="tm-num"><button type="button" data-pun="-1" aria-label="Menos">−</button><b>' + F.punciones + '</b><button type="button" data-pun="1" aria-label="Más">＋</button></div>' + (F.punciones > 2 ? '<div class="tm-mal">Más de 2 punciones: la norma recomienda que después de 2 intentos fallidos tome otra persona. Explíquelo en observaciones.</div>' : '') +
          '<label class="tm-l">Torniquete</label>' + chipsH('torniquete', TORN, F.torniquete) + (F.torniquete === 'MAS_1' ? '<div class="tm-av">Más de 1 minuto puede alterar potasio, proteínas y hematocrito: avísele a la bacterióloga.</div>' : '') : '') +
        '<label class="tm-l">Tubos y recipientes obtenidos</label><div class="tm-rec">' + REC.map(r => '<div style="' + (F.muestras[r[0]] ? 'border-color:' + r[2] + ';background:' + r[2] + '14' : '') + '"><i style="background:' + r[2] + '"></i><span>' + r[1] + '</span><button type="button" data-mu="' + r[0] + '" data-d="-1" aria-label="Quitar ' + r[1] + '">−</button><b>' + (F.muestras[r[0]] || 0) + '</b><button type="button" data-mu="' + r[0] + '" data-d="1" aria-label="Agregar ' + r[1] + '">＋</button></div>').join('') + '</div></div>' +
        /* 6 · Después */
        '<div class="tm-sec" data-s="comp"><h3>6 · ⚕️ ¿Cómo salió?</h3><label class="tm-l">Complicaciones</label>' + chipsH('complicaciones', COMP, F.complicaciones, true) +
        (comp ? '<label class="tm-l">Conducta: ¿qué se hizo?</label><textarea data-f="conducta" rows="2" maxlength="600" placeholder="Ej.: compresión 5 min y hielo; paciente acostado con piernas elevadas, se recupera en 10 min">' + e(F.conducta) + '</textarea>' +
          '<div class="tm-av" style="margin-top:8px">' + okH('reportar_evento', '<b>Reportar a Seguridad del paciente</b> (Calidad lo analiza; reportar no es culpar)', F.reportar_evento) + (F.reportar_evento ? chipsH('evento_dano', [['NO', 'Sin daño: incidente'], ['SI', 'Hubo daño: evento adverso']], F.evento_dano) : '') + '</div>' : '') +
        okH('indicaciones', 'Le di las recomendaciones: presionar 3 a 5 minutos sin doblar el brazo, no cargar peso, avisar si hay morado grande o dolor', F.indicaciones) + okH('sale_bien', 'El paciente sale en buenas condiciones', F.sale_bien) + '</div>' +
        /* 7 · Rotulado y muestra */
        '<div class="tm-sec" data-s="rot"><h3>7 · 🏷 Rotulado y estado de la muestra</h3>' + okH('rotulado', '<b>Rotulé los tubos frente al paciente</b> y verifiqué con él el nombre en la etiqueta', F.rotulado) +
        '<label class="tm-l">Estado de la muestra</label>' + chipsH('rechazo', RECH, F.rechazo) + (F.rechazo !== 'NINGUNO' ? '<label class="tm-l">Motivo</label>' + chipsH('rechazo_motivo', MOTR.map(m => [m, m]), MOTR.includes(F.rechazo_motivo) ? F.rechazo_motivo : (F.rechazo_motivo ? 'Otra' : '')) + (F.rechazo_motivo && !MOTR.slice(0, -1).includes(F.rechazo_motivo) ? '<input type="text" data-f="rechazo_motivo" maxlength="300" value="' + e(F.rechazo_motivo === 'Otra' ? '' : F.rechazo_motivo) + '" placeholder="¿Cuál?" style="margin-top:6px">' : '') : '') + '</div>' +
        '<div class="tm-sec"><h3>8 · 📝 Observaciones</h3><textarea data-f="observaciones" rows="3" maxlength="1000" placeholder="Venas difíciles, paciente ansioso, se tomó en el otro brazo…">' + e(F.observaciones) + '</textarea></div>' +
        '<div id="tmErr"></div><div class="tm-pie"><button class="btn" data-g style="background:#6a3fb0">💾 Guardar la nota</button><button class="btn sec" data-x>Cancelar</button><span class="muted" style="font-size:12.5px">Toma: <b>' + e((typeof YO !== 'undefined' && YO && YO.nombre) || '') + '</b> · fecha y hora reales al guardar</span></div></div>';
      enlazar();
    };
    const leer = () => { D.querySelectorAll('[data-f]').forEach(i => { F[i.dataset.f] = i.value; }); D.querySelectorAll('[data-ok]').forEach(c => { F[c.dataset.ok] = c.checked; }); };
    function enlazar() {
      D.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { leer(); if ((F.id_nombre || F.orden_verificada) && !confirm('¿Cerrar sin guardar la nota?')) return; D.remove(); });
      D.querySelectorAll('[data-ch]').forEach(g => g.querySelectorAll('button').forEach(b => b.onclick = () => { leer(); const k = g.dataset.ch, v = b.dataset.v;
        if (g.dataset.multi) { let L = F[k].slice(); if (k === 'complicaciones' && v === 'NINGUNA') L = ['NINGUNA']; else { L = L.includes(v) ? L.filter(x => x !== v) : L.concat(v); if (k === 'complicaciones') L = L.filter(x => x !== 'NINGUNA'); if (!L.length) L = k === 'complicaciones' ? ['NINGUNA'] : []; } F[k] = L; }
        else F[k] = k === 'rechazo_motivo' && v === 'Otra' ? 'Otra' : v;
        if (k === 'rechazo' && v === 'NINGUNO') F.rechazo_motivo = '';
        const y = D.scrollTop; pinta(); D.scrollTop = y; }));
      D.querySelectorAll('[data-ok]').forEach(c => c.onchange = () => { leer(); if (c.dataset.ok === 'reportar_evento' || c.dataset.ok === 'id_verbal') { const y = D.scrollTop; pinta(); D.scrollTop = y; } });
      D.querySelectorAll('input[data-f="medicamentos"]').forEach(i => i.onchange = () => { leer(); const y = D.scrollTop; pinta(); D.scrollTop = y; });
      D.querySelectorAll('[data-pun]').forEach(b => b.onclick = () => { leer(); F.punciones = Math.max(1, Math.min(6, F.punciones + +b.dataset.pun)); const y = D.scrollTop; pinta(); D.scrollTop = y; });
      D.querySelectorAll('[data-mu]').forEach(b => b.onclick = () => { leer(); const k = b.dataset.mu; F.muestras[k] = Math.max(0, Math.min(10, (F.muestras[k] || 0) + +b.dataset.d)); if (!F.muestras[k]) delete F.muestras[k]; const y = D.scrollTop; pinta(); D.scrollTop = y; });
      D.querySelector('[data-g]').onclick = guardar;
    }
    function validar() {
      const M = [], pun = F.tipos.includes('VENOSA') || F.tipos.includes('CAPILAR'), comp = !F.complicaciones.includes('NINGUNA');
      if (!F.orden_verificada) M.push(['orden', 'Verifique la orden.']);
      if (!F.examenes_coinciden) M.push(['orden', 'Confirme que los exámenes coinciden con la orden (si no, devuélvala a recepción).']);
      if (F.orden_origen === 'SIN_REGISTRO') M.push(['orden', 'Escoja de dónde viene la orden.']);
      if ((F.orden_origen === 'MEDICO' || F.orden_origen === 'AFUERA') && F.orden_quien.trim().length < 3) M.push(['orden', 'Escriba quién ordena los exámenes.']);
      if (!ex.length) M.push(['orden', 'No hay exámenes en la comanda.']);
      if (!F.id_nombre || !F.id_documento) M.push(['id', 'Confirme los dos identificadores: nombre y documento.']);
      if (!F.id_verbal) M.push(['id', 'Falta la confirmación verbal de la identidad.']);
      if (F.id_quien === 'ACOMPANANTE' && F.acompanante.trim().length < 3) M.push(['id', 'Escriba el nombre y parentesco del acompañante.']);
      if (vih && F.consentimiento !== 'ESCRITO') M.push(['cons', 'VIH: consentimiento escrito.']);
      if (F.embarazo === '') M.push(['pre', 'Responda si hay embarazo (o «No aplica»).']);
      if (!/^\d{2}:\d{2}$/.test(F.hora)) M.push(['toma', 'Escriba la hora de la toma.']); else if (F.hora > ahoraHM()) M.push(['toma', 'La hora de la toma no puede ser futura.']);
      if (!F.tipos.length) M.push(['toma', 'Escoja el tipo de toma.']);
      if (pun && (!F.brazo || !F.sitio)) M.push(['toma', 'Escoja el brazo y el sitio de la punción.']);
      if (pun && F.sitio === 'OTRO' && F.sitio_otro.trim().length < 3) M.push(['toma', 'Escriba el sitio de la punción.']);
      if (pun && F.punciones > 2 && F.observaciones.trim().length < 5) M.push(['toma', 'Con más de 2 punciones explique en observaciones qué pasó.']);
      if (!Object.keys(F.muestras).length && F.rechazo === 'NINGUNO') M.push(['toma', 'Marque los tubos o recipientes obtenidos.']);
      if (comp && F.conducta.trim().length < 5) M.push(['comp', 'Escriba la conducta ante la complicación.']);
      if (!F.rotulado) M.push(['rot', 'Confirme que rotuló frente al paciente.']);
      if (F.rechazo !== 'NINGUNO' && (!F.rechazo_motivo || F.rechazo_motivo === 'Otra')) M.push(['rot', 'Escriba el motivo del rechazo o la repetición.']);
      return M;
    }
    async function guardar() {
      leer(); D.querySelectorAll('.tm-sec.mal').forEach(s => s.classList.remove('mal'));
      const M = validar(); if (M.length) { $err('<div class="tm-mal"><b>Falta:</b><br>' + M.map(m => '• ' + e(m[1])).join('<br>') + '</div>'); M.forEach(m => { const s = D.querySelector('[data-s="' + m[0] + '"]'); if (s) s.classList.add('mal'); }); const s = D.querySelector('[data-s="' + M[0][0] + '"]'); if (s) s.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      const b = D.querySelector('[data-g]'); b.disabled = true; b.textContent = 'Guardando…';
      const pun = F.tipos.includes('VENOSA') || F.tipos.includes('CAPILAR'), comp = !F.complicaciones.includes('NINGUNA');
      const p = Object.assign({}, F, { hora_toma: hoy() + 'T' + F.hora + ':00-05:00', punciones: pun ? F.punciones : 0, brazo: pun ? F.brazo : 'NO_APLICA', sitio: pun ? F.sitio : 'NO_APLICA', torniquete: F.tipos.includes('VENOSA') ? F.torniquete : 'NO_APLICA',
        muestras: Object.entries(F.muestras).map(([t, n]) => ({ t, n })), embarazo: F.embarazo || 'NO_APLICA', fum: F.fum || null, ayuno_horas: F.ayuno === 'NO_REQUIERE' ? null : (F.ayuno_horas || null),
        reportar_evento: comp && F.reportar_evento, rechazo_motivo: F.rechazo === 'NINGUNO' ? '' : F.rechazo_motivo });
      delete p.hora;
      try { const r = await rpc('tm_registrar', { p }); D.remove();
        T('🩸 Nota de toma de muestra guardada' + (r && r.evento_id ? ' · enviada a Seguridad del paciente' : ''), 5000);
        ((r && r.avisos) || []).forEach((a, i) => setTimeout(() => T('⚠️ ' + a, 8000), 1800 * (i + 1)));
        repintar();
      } catch (x) { b.disabled = false; b.textContent = '💾 Guardar la nota'; $err('<div class="tm-mal">No se guardó: ' + e(x.message) + '</div>'); }
    }
    const $err = h => { const z = D.querySelector('#tmErr'); if (z) { z.innerHTML = h; z.scrollIntoView({ block: 'center' }); } };
    pinta();
  };

  /* ═════════ Ver una nota ═════════ */
  function detalleH(n) {
    const c = (n.complicaciones || []).filter(x => x !== 'NINGUNA'), fila = (k, v) => v ? '<dt>' + k + '</dt><dd>' + v + '</dd>' : '';
    return '<dl class="tm-dl">' + fila('Paciente', e(n.paciente || '') + ' · ' + e(n.documento)) + fila('Comanda', fe(n.fecha)) +
      fila('Orden', e(txt(ORIG, n.orden_origen)) + (n.orden_quien ? ' · ' + e(n.orden_quien) : '') + ' · ✅ verificada') + fila('Exámenes', (n.examenes || []).map(e).join(' · ')) +
      fila('Identificación', '✅ nombre · ✅ documento · ✅ verbal (' + (n.id_quien === 'ACOMPANANTE' ? 'acompañante: ' + e(n.acompanante || '') : 'paciente') + ')') + fila('Consentimiento', e(txt([['NO_APLICA', 'No aplica'], ['VERBAL', 'Verbal'], ['ESCRITO', 'Escrito firmado']], n.consentimiento))) +
      fila('Ayuno', e(txt([['NO_REQUIERE', 'No lo requiere'], ['SI', 'Cumple'], ['NO', 'NO cumple']], n.ayuno)) + (n.ayuno_horas != null ? ' · ' + n.ayuno_horas + ' h' : '')) + fila('Medicamentos', e(n.medicamentos || '') + (n.ultima_dosis ? ' · última dosis: ' + e(n.ultima_dosis) : '')) +
      fila('Embarazo', n.embarazo && n.embarazo !== 'NO_APLICA' ? e(txt([['NO', 'No'], ['SI', 'Sí'], ['NO_SABE', 'No sabe']], n.embarazo)) + (n.fum ? ' · FUM ' + fe(n.fum) : '') : '') + fila('Otras condiciones', e(n.otras_condiciones || '')) +
      fila('Hora de la toma', fh(n.hora_toma)) + fila('Tipo', (n.tipos || []).map(t => e(txt(TIPOS, t))).join(', ')) +
      fila('Sitio', n.punciones ? e(txt(BRAZO, n.brazo)) + ' · ' + e(txt(SITIO, n.sitio)) + (n.sitio_otro ? ' (' + e(n.sitio_otro) + ')' : '') : '') + fila('Punciones', n.punciones ? String(n.punciones) : '') + fila('Torniquete', n.torniquete && n.torniquete !== 'NO_APLICA' ? e(txt(TORN, n.torniquete)) : '') +
      fila('Tubos / recipientes', (n.muestras || []).map(m => m.n + ' ' + e(txt(REC, m.t))).join(' · ') || '—') +
      fila('Complicaciones', c.length ? '<b style="color:#a3261c">' + c.map(x => e(txt(COMP, x))).join(', ') + '</b>' : 'Ninguna') + fila('Conducta', e(n.conducta || '')) + fila('Seguridad del paciente', n.evento_id ? '⚠️ Reportado (n.º ' + n.evento_id + ')' : '') +
      fila('Recomendaciones', n.indicaciones ? '✅ Se dieron' : 'No registradas') + fila('Al salir', n.sale_bien ? '✅ En buenas condiciones' : '⚠️ No sale en buenas condiciones') +
      fila('Rotulado', '✅ Frente al paciente') + fila('Muestra', e(txt(RECH, n.rechazo)) + (n.rechazo_motivo ? ' · ' + e(n.rechazo_motivo) : '')) + fila('Observaciones', e(n.observaciones || '')) +
      fila('Tomó', e(n.tomo_nombre || '')) + fila('Registrada', fh(n.registrado_en)) + (n.estado === 'ANULADA' ? fila('<span style="color:#a3261c">ANULADA</span>', fh(n.anulada_en) + ' · ' + e(n.anulada_por || '') + ' · ' + e(n.anulada_motivo || '')) : '') + '</dl>';
  }
  window.tmVer = async function (id) {
    let n; try { n = await rpc('tm_ver', { p_id: id }); } catch (x) { return T('No se pudo abrir: ' + x.message, 6000); }
    const D = ventana('tmVer'), yoAuth = notasDe(n.documento).find(z => z.id === n.id), ger = typeof YO !== 'undefined' && YO && YO.rol === 'GERENCIA';
    const puedeAn = n.estado === 'ACTIVA' && !enVista() && (ger || (yoAuth && yoAuth.mia && Date.now() - new Date(n.registrado_en).getTime() < 864e5));
    D.innerHTML = '<div class="tm-caja"><div class="tm-hero"><div style="font-size:32px">🩸</div><div><h2>Nota de toma de muestra' + (n.estado === 'ANULADA' ? ' · ANULADA' : '') + '</h2><p>' + e(n.paciente || '') + ' · ' + fh(n.hora_toma) + '</p></div><button class="tm-x" data-x>✕ Cerrar</button></div><div class="tm-sec" id="tmDet">' + detalleH(n) + '</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sec" data-i>🖨️ Imprimir</button><button class="btn sec" data-h>🗂 Historial del paciente</button>' + (puedeAn ? '<button class="btn" data-an style="background:#c0392b">Anular (con motivo)</button>' : '') + '</div><p class="muted" style="font-size:12.5px">Las notas no se editan ni se borran: si hay un error, se anula con motivo y se hace una nueva.</p></div>';
    D.querySelector('[data-x]').onclick = () => D.remove();
    D.querySelector('[data-h]').onclick = () => { D.remove(); window.tmHistorial(n.documento, n.paciente); };
    D.querySelector('[data-i]').onclick = () => { const w = window.open('', '_blank'); if (!w) return; w.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Nota de toma de muestra</title><style>body{font-family:system-ui,Arial;max-width:760px;margin:20px auto;color:#18322c;font-size:13px}h1{font-size:18px;color:#5b2d91;margin:0}dl{display:grid;grid-template-columns:200px 1fr;gap:4px 10px}dt{font-weight:700;color:#456}dd{margin:0}.f{margin-top:40px;border-top:1px solid #333;width:260px;padding-top:4px}</style></head><body><h1>AMI SALUD I.P.S. S.A.S. · Nota de toma de muestra de laboratorio</h1><p>NIT 901.164.275-0 · Habilitación 1704202639-01</p>' + detalleH(n) + '<div class="f">' + e(n.tomo_nombre || '') + '</div><script>window.onload=()=>window.print()<\/script></body></html>'); w.document.close(); };
    const an = D.querySelector('[data-an]'); if (an) an.onclick = async () => { const m = prompt('Motivo de la anulación (queda registrado):'); if (!m || m.trim().length < 5) return T('Escriba un motivo de al menos 5 letras.'); try { await rpc('tm_anular', { p_id: n.id, p_motivo: m.trim() }); D.remove(); T('Nota anulada. Si hace falta, haga una nueva.', 5000); repintar(); } catch (x) { T('No se anuló: ' + x.message, 6000); } };
  };

  /* ═════════ Historial del paciente ═════════ */
  window.tmHistorial = async function (doc, nombre) {
    let L; try { L = await rpc('tm_paciente', { p_doc: doc }); } catch (x) { return T('No se pudo leer el historial: ' + x.message, 6000); }
    const D = ventana('tmHis'), A = (L || []).filter(n => n.estado === 'ACTIVA'), dif = A.filter(n => n.punciones > 1 || (n.complicaciones || []).some(c => c !== 'NINGUNA'));
    D.innerHTML = '<div class="tm-caja"><div class="tm-hero"><div style="font-size:32px">🗂</div><div><h2>Tomas de muestra</h2><p>' + e(nombre || '') + ' · C.C. ' + e(doc) + ' · ' + A.length + ' nota(s)' + (dif.length ? ' · ' + dif.length + ' difícil(es)' : '') + '</p></div><button class="tm-x" data-x>✕ Cerrar</button></div>' +
      (L && L.length ? '<div class="tm-sec tm-t"><table><tr><th>Toma</th><th>Tipo</th><th>Sitio</th><th class="n">Punc.</th><th>Complicaciones</th><th>Muestra</th><th>Tomó</th><th></th></tr>' + L.map(n => { const c = (n.complicaciones || []).filter(x => x !== 'NINGUNA'); return '<tr style="' + (n.estado === 'ANULADA' ? 'opacity:.5;text-decoration:line-through' : '') + '"><td>' + fh(n.hora_toma) + '</td><td>' + (n.tipos || []).map(t => e(txt(TIPOS, t).replace(/^\S+\s/, ''))).join(', ') + '</td><td>' + (n.punciones ? e(txt(BRAZO, n.brazo)) + ' · ' + e(txt(SITIO, n.sitio)) : '—') + '</td><td class="n">' + (n.punciones || '—') + '</td><td>' + (c.length ? '<b style="color:#a3261c">' + c.map(x => e(txt(COMP, x))).join(', ') + '</b>' : 'Ninguna') + '</td><td>' + e(txt(RECH, n.rechazo).replace(/^\S+\s/, '')) + '</td><td>' + e(pn(n.tomo_nombre)) + '</td><td><button class="btn sec peq" data-v="' + n.id + '">Ver</button></td></tr>'; }).join('') + '</table></div>' : '<div class="tm-sec"><p class="muted" style="margin:0">Este paciente todavía no tiene notas de toma de muestra.</p></div>') + '</div>';
    D.querySelector('[data-x]').onclick = () => D.remove();
    D.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { D.remove(); window.tmVer(+b.dataset.v); });
  };

  /* ═════════ Informe para gerencia y calidad ═════════ */
  window.tmInforme = async function () {
    const D = ventana('tmInf'), h = hoy(), ini = h.slice(0, 8) + '01'; let des = ini, has = h;
    const carga = async () => {
      D.innerHTML = '<div class="tm-caja"><div class="tm-hero"><div style="font-size:32px">📊</div><div><h2>Informe de toma de muestras</h2><p>Para gerencia y calidad: punciones, complicaciones, rechazos y adherencia a la nota.</p></div><button class="tm-x" data-x>✕ Cerrar</button></div>' +
        '<div class="tm-sec" style="display:flex;gap:8px;flex-wrap:wrap;align-items:end"><label style="text-transform:none">Desde<br><input type="date" id="tmD" value="' + des + '"></label><label style="text-transform:none">Hasta<br><input type="date" id="tmH" value="' + has + '" max="' + h + '"></label><button class="btn" id="tmGo">Ver</button></div><div id="tmCu"><p class="muted">Calculando…</p></div></div>';
      D.querySelector('[data-x]').onclick = () => D.remove();
      D.querySelector('#tmGo').onclick = () => { des = D.querySelector('#tmD').value || ini; has = D.querySelector('#tmH').value || h; carga(); };
      let R; try { R = await rpc('tm_informe', { p_desde: des, p_hasta: has }); } catch (x) { D.querySelector('#tmCu').innerHTML = '<div class="tm-mal">No se pudo: ' + e(x.message) + '</div>'; return; }
      const k = (t, v, s) => '<div><span>' + t + '</span><b>' + (v == null ? '—' : v) + '</b>' + (s ? '<span>' + s + '</span>' : '') + '</div>', pc = v => v == null ? '—' : String(v).replace('.', ',') + ' %', cob = R.cobertura || {};
      D.querySelector('#tmCu').innerHTML = '<div class="tm-k">' + k('Tomas registradas', R.total, R.pacientes + ' pacientes') + k('Punciones promedio', R.prom_punciones == null ? '—' : String(R.prom_punciones).replace('.', ','), pc(R.pct_una_puncion) + ' al primer intento') + k('Más de 2 punciones', pc(R.pct_mas2)) + k('Con complicación', pc(R.pct_complicaciones), R.eventos_reportados + ' reportadas a Seg. paciente') + k('Rechazadas / por repetir', pc(R.pct_rechazo)) + k('Torniquete > 1 min', pc(R.pct_torniquete_largo)) + k('Sin el ayuno pedido', R.sin_ayuno) +
        k('Comandas con nota', cob.comandas_firmadas != null ? cob.con_nota + ' de ' + cob.comandas_firmadas : '—', cob.comandas_firmadas ? pc(Math.round(1000 * cob.con_nota / cob.comandas_firmadas) / 10) + ' de las muestras firmadas' : '') + k('Notas anuladas', R.anuladas) + '</div>' +
        '<div class="tm-sec tm-t"><h3>Por funcionario</h3><table><tr><th>Funcionario</th><th class="n">Tomas</th><th class="n">Punc. prom.</th><th class="n">&gt; 2 punc.</th><th class="n">Complic.</th><th class="n">%</th><th class="n">Rechazos</th></tr>' + (R.por_funcionario || []).map(f => '<tr><td>' + e(f.nombre) + '</td><td class="n">' + f.n + '</td><td class="n">' + (f.prom == null ? '—' : String(f.prom).replace('.', ',')) + '</td><td class="n">' + f.mas2 + '</td><td class="n">' + f.compl + '</td><td class="n">' + pc(f.pct) + '</td><td class="n">' + f.rech + '</td></tr>').join('') + '</table></div>' +
        '<div class="tm-sec tm-t"><h3>Complicaciones</h3>' + ((R.por_complicacion || []).length ? '<table>' + R.por_complicacion.map(c => '<tr><td>' + e(txt(COMP, c.c)) + '</td><td class="n">' + c.n + '</td></tr>').join('') + '</table>' : '<p class="muted" style="margin:0">Ninguna en el periodo.</p>') + '</div>' +
        '<div class="tm-sec tm-t"><h3>Muestras rechazadas o por repetir</h3>' + ((R.rechazos || []).length ? '<table>' + R.rechazos.map(r => '<tr><td>' + e(txt(RECH, r.rechazo).replace(/^\S+\s/, '')) + '</td><td>' + e(r.motivo) + '</td><td class="n">' + r.n + '</td></tr>').join('') + '</table>' : '<p class="muted" style="margin:0">Ninguna en el periodo.</p>') + '</div>' +
        '<div class="tm-sec tm-t"><h3>Por día</h3><table><tr><th>Día</th><th class="n">Tomas</th><th class="n">Punc. prom.</th><th class="n">Complic.</th><th class="n">Rechazos</th></tr>' + (R.por_dia || []).map(d => '<tr><td>' + fe(d.fecha) + '</td><td class="n">' + d.n + '</td><td class="n">' + (d.prom == null ? '—' : String(d.prom).replace('.', ',')) + '</td><td class="n">' + d.compl + '</td><td class="n">' + d.rech + '</td></tr>').join('') + '</table></div>';
    };
    carga();
  };
})();
