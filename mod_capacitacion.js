/* mod_capacitacion.js · Modo capacitación (solo mirar) · v52 · 12 dic 2026
   Mientras gerencia lo tenga encendido, el personal (no gerencia) puede entrar, hacer los cursos y llenar su ficha,
   pero no puede guardar, cambiar ni borrar nada en los módulos. */
(function(){
  let ACTIVO = false, esGer = false, HAB = [], yoHab = false;
  const PERMITIDAS = /^(guardar_mi_perfil|mi_perfil|curso_aprobar|mis_cursos|pase_|fijar_mi_cumple|cumpleanos_mes|mi_|mis_|planilla_registrar|registrarme_funcionario|enlazar_personal)/;
  const ESCRIBE = /(registrar|guardar|crear|agendar|marcar|fijar|anular|editar|eliminar|borrar|aprobar|actualizar|cambiar|asignar|cerrar|enviar|cargar|confirmar|cancelar|reprogramar|liquidar|pagar|agregar|quitar|reiniciar|^ger_|_mov_|aplicar|decidir|responder|gestionar)/;
  let ultAv = 0; const aviso = () => { if (Date.now() - ultAv < 3000) return; ultAv = Date.now(); try { toast('🎓 Modo capacitación: por ahora solo puede mirar y hacer los cursos. No se guardó nada.'); } catch (e) { alert('Modo capacitación: no se guardó nada.'); } };
  const bloqueado = () => ACTIVO && !esGer && !yoHab; /* v59: gerencia puede habilitar personas para guardar */
  const falso = () => { aviso(); const r = Promise.resolve({ data: null, error: { message: 'Modo capacitación: solo lectura' } }); return new Proxy(r, { get: (t, k) => k in t ? (typeof t[k] === 'function' ? t[k].bind(t) : t[k]) : () => falso() }); };

  const fromOrig = sb.from.bind(sb);
  sb.from = function(tabla){
    const q = fromOrig(tabla);
    ['insert', 'update', 'upsert', 'delete'].forEach(m => { const o = q[m] && q[m].bind(q); if (o) q[m] = function(){ if (bloqueado() && tabla !== 'mis_notas') return falso(); return o.apply(q, arguments); }; });
    return q;
  };
  const rpcOrig = sb.rpc.bind(sb);
  sb.rpc = function(fn){ if (bloqueado() && !PERMITIDAS.test(fn) && ESCRIBE.test(fn)) return falso(); return rpcOrig.apply(sb, arguments); };
  const invOrig = sb.functions && sb.functions.invoke && sb.functions.invoke.bind(sb.functions);
  if (invOrig) sb.functions.invoke = function(){ if (bloqueado()) return falso(); return invOrig.apply(sb.functions, arguments); };

  function franja(){
    let b = document.getElementById('capBan');
    if (!bloqueado()) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'capBan'; b.style.cssText = 'position:sticky;top:0;z-index:50;background:linear-gradient(90deg,#9a5b00,#c47a12);color:#fff;font-weight:800;text-align:center;padding:8px 12px;font-size:14px';
      b.textContent = '🎓 MODO CAPACITACIÓN · Haga los cursos y llene su ficha. Por ahora no se guarda nada en los módulos: siga trabajando en el 360 y en Manager.';
      const main = document.querySelector('main'); (main || document.body).prepend(b); }
  }
  async function leer(){
    try { if (!YO || !YO.id) return false; } catch (e) { return false; }
    esGer = YO.rol === 'GERENCIA' || !!window.CZ_VISTA; /* v81: en «Ver como» sigue siendo gerencia */
    const { data } = await fromOrig('meta').select('valor').eq('clave', 'capacitacion').maybeSingle();
    ACTIVO = !!(data && data.valor && data.valor.activo); HAB = (data && data.valor && Array.isArray(data.valor.habilitados)) ? data.valor.habilitados.map(Number) : []; yoHab = HAB.indexOf(Number(YO.id)) >= 0;
    franja(); return true;
  }
  /* Gerencia: interruptor en Mi espacio */
  async function interruptor(){
    if (!esGer) return;
    const hero = document.querySelector('#t-mi .mi-hero'); if (!hero) return;
    let c = document.getElementById('capGer');
    if (!c) { c = document.createElement('div'); c.id = 'capGer'; c.className = 'card'; c.style.marginBottom = '14px'; hero.insertAdjacentElement('afterend', c); }
    c.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><div><h3 style="margin:0;color:var(--v)">🎓 Modo capacitación ' + (ACTIVO ? '<span style="color:#9a5b00">· ENCENDIDO</span>' : '<span style="color:#0f6f5c">· APAGADO</span>') + '</h3><p class="muted" style="margin:4px 0 0">' + (ACTIVO ? 'El personal solo puede mirar, hacer los cursos y llenar su ficha. No puede guardar nada en los módulos.' : 'El personal ya puede trabajar y guardar en los módulos que tiene asignados.') + '</p></div><button class="btn ' + (ACTIVO ? '' : 'sec') + '" id="capTog">' + (ACTIVO ? 'Apagar (empezar a trabajar)' : 'Encender') + '</button></div>';
    c.querySelector('#capTog').onclick = async () => {
      if (ACTIVO && !confirm('¿Apagar el modo capacitación? Desde ese momento el personal podrá guardar y cambiar datos en la plataforma.')) return;
      const nuevo = !ACTIVO;
      const { error } = await fromOrig('meta').upsert({ clave: 'capacitacion', valor: { activo: nuevo, habilitados: HAB, cambio: new Date().toISOString(), por: YO.nombre } }, { onConflict: 'clave' });
      if (error) return toast('No se cambió: ' + error.message);
      ACTIVO = nuevo; interruptor(); toast(nuevo ? '🎓 Modo capacitación encendido.' : '✓ Modo capacitación apagado. El personal ya puede trabajar.');
    };
    if (!ACTIVO) return;
    const { data: P } = await fromOrig('personal').select('id,nombre,rol').eq('activo', true).order('nombre');
    const L = (P || []).filter(x => x.rol !== 'GERENCIA' && x.rol !== 'PENDIENTE');
    const box = document.createElement('div'); box.style.marginTop = '10px';
    box.innerHTML = '<b style="font-size:13.5px">Personas que ya pueden guardar (después de hacer su curso):</b><div style="display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:6px">' +
      L.map(x => '<label style="display:flex;gap:6px;align-items:center;font-size:13.5px;font-weight:600"><input type="checkbox" data-hab="' + x.id + '"' + (HAB.indexOf(Number(x.id)) >= 0 ? ' checked' : '') + '>' + String(x.nombre).replace(/[<>&]/g, '') + '</label>').join('') + '</div>';
    c.appendChild(box);
    box.querySelectorAll('[data-hab]').forEach(ch => ch.onchange = async () => {
      const id = Number(ch.dataset.hab); const nuevoH = ch.checked ? HAB.concat([id]).filter((v, i, a) => a.indexOf(v) === i) : HAB.filter(v => v !== id);
      const { error } = await fromOrig('meta').upsert({ clave: 'capacitacion', valor: { activo: ACTIVO, habilitados: nuevoH, cambio: new Date().toISOString(), por: YO.nombre } }, { onConflict: 'clave' });
      if (error) { ch.checked = !ch.checked; return toast('No se cambió: ' + error.message); }
      HAB = nuevoH; toast(ch.checked ? '✓ Habilitada para guardar' : 'Vuelve a solo mirar');
    });
  }
  const origMi = window.cargarMi;
  if (typeof origMi === 'function') window.cargarMi = async function(){ const r = await origMi.apply(this, arguments); await leer(); interruptor(); return r; };
  const t = setInterval(async () => { if (await leer()) { clearInterval(t); interruptor(); setInterval(leer, 120000); } }, 700);
})();
