/* mod_acceso.js · Verificación en dos pasos obligatoria + entrar sin celular con autorización de gerencia · v49 · 12 dic 2026 */
(function(){
  const AND = 'https://play.google.com/store/apps/details?id=com.google.android.apps.authenticator2';
  const IOS = 'https://apps.apple.com/app/google-authenticator/id388497605';
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const css = document.createElement('style');
  css.textContent = `.ac-fondo{position:fixed;inset:0;background:#05221cd9;backdrop-filter:blur(4px);z-index:9500;display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto}
  .ac-caja{background:#fff;border-radius:22px;max-width:520px;width:100%;padding:22px;box-shadow:0 30px 80px #0007;text-align:center}
  .ac-caja h3{margin:6px 0;color:var(--v)}.ac-tiendas{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin:12px 0}
  .ac-tiendas a{display:flex;align-items:center;gap:8px;background:#111;color:#fff;border-radius:12px;padding:10px 14px;text-decoration:none;font-weight:800}
  .ac-tiendas a small{display:block;font-weight:600;font-size:11px;opacity:.8}
  .ac-sep{margin:14px 0 8px;color:var(--g);font-size:13px}
  .ac-ban{position:fixed;left:50%;transform:translateX(-50%);top:10px;z-index:9400;background:#9a5b00;color:#fff;border-radius:14px;padding:10px 14px;box-shadow:0 10px 30px #0005;font-weight:700;cursor:pointer;max-width:92vw}`;
  document.head.appendChild(css);
  const pantalla = !!new URLSearchParams(location.search).get('pantalla');
  let MFA_OK = null, PASE_OK = false;

  async function tieneMfa(){ try { const f = await sb.auth.mfa.listFactors(); return !!(f.data && (f.data.totp || []).some(x => x.status === 'verified')); } catch (e) { return true; } }
  async function paseVigente(){ try { const { data } = await sb.rpc('pase_vigente'); return !!data; } catch (e) { return false; } }

  /* ---- Pedir autorización a gerencia (sirve en el código de entrada y si aún no tiene la app) ---- */
  function pedirPase(motivo){
    return new Promise(res => {
      const d = document.createElement('div'); d.className = 'ac-fondo'; d.style.zIndex = 10001;
      d.innerHTML = '<div class="ac-caja"><div style="font-size:40px">📵</div><h3>Entrar con autorización de gerencia</h3><p class="muted">Solo para casos urgentes. A gerencia le llega un aviso por WhatsApp con un código. Cuando gerencia lo autorice, esta pantalla entra sola, o escriba el código de 6 dígitos que gerencia le dicte. Vale solo por hoy.</p>' +
        '<div id="acEst" class="aviso" style="margin:8px 0">Enviando la solicitud…</div><input id="acCod" inputmode="numeric" maxlength="6" placeholder="Código de gerencia" style="font-size:24px;text-align:center;letter-spacing:6px"><div id="acMsg"></div>' +
        '<div style="display:flex;gap:8px;margin-top:10px"><button class="btn sec" id="acNo" style="flex:1">Cancelar</button><button class="btn" id="acOk" style="flex:1">Entrar con el código</button></div></div>';
      document.body.appendChild(d);
      let id = null, t = null; const fin = v => { clearInterval(t); d.remove(); res(v); };
      d.querySelector('#acNo').onclick = () => fin(false);
      sb.rpc('pase_pedir', { p_motivo: motivo }).then(({ data, error }) => {
        if (error) { d.querySelector('#acEst').innerHTML = '⚠ ' + E(error.message); return; }
        id = data; d.querySelector('#acEst').innerHTML = '⏳ Solicitud enviada. Esperando que gerencia autorice…';
        t = setInterval(async () => { const r = await sb.rpc('pase_estado', { p_id: id }); if (r.data === 'APROBADO') { PASE_OK = true; fin(true); } else if (r.data === 'RECHAZADO') { d.querySelector('#acEst').innerHTML = '❌ Gerencia no autorizó la entrada.'; clearInterval(t); } }, 4000);
      });
      d.querySelector('#acOk').onclick = async () => { const c = d.querySelector('#acCod').value.replace(/\D/g, ''); if (c.length !== 6) return;
        const { data, error } = await sb.rpc('pase_codigo', { p_codigo: c });
        if (error) d.querySelector('#acMsg').innerHTML = '<div class="aviso mal">' + E(error.message) + '</div>';
        else if (data) { PASE_OK = true; fin(true); } else d.querySelector('#acMsg').innerHTML = '<div class="aviso mal">Código incorrecto o todavía no autorizado.</div>'; };
    });
  }

  /* ---- Código de entrada: agrega «No tengo el celular» ---- */
  const origCod = window.pedirCodigoMFA;
  if (typeof origCod === 'function') window.pedirCodigoMFA = async function(){
    if (await paseVigente()) { PASE_OK = true; return true; }
    let alterno; const p2 = new Promise(r => alterno = r);
    const p1 = origCod.apply(this, arguments);
    setTimeout(() => { const box = document.getElementById('mfaMsg'); if (!box) return;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sec peq'; b.style.cssText = 'width:100%;margin-top:10px'; b.textContent = '📵 No tengo el celular: pedir autorización a gerencia';
      b.onclick = async () => { const ok = await pedirPase('No tiene a mano el celular con el autenticador'); if (ok) { const o = box.closest('div[style*="position:fixed"]'); if (o) o.remove(); alterno(true); } };
      box.parentElement.appendChild(b); }, 60);
    return Promise.race([p1, p2]);
  };

  /* ---- Verificación obligatoria: si no la tiene activa, solo puede usar «Mi espacio» y «Seguridad» ---- */
  function avisoObligatorio(){
    if (document.getElementById('acObl')) return;
    const d = document.createElement('div'); d.id = 'acObl'; d.className = 'ac-fondo';
    d.innerHTML = '<div class="ac-caja"><div style="font-size:42px">🔐</div><h3>Active la verificación en dos pasos</h3>' +
      '<p>Por seguridad de la información de los pacientes, <b>todo el personal</b> debe entrar con su clave y un código de 6 dígitos de su celular.</p>' +
      '<p class="muted" style="margin:0">1. Descargue <b>Google Authenticator</b> (gratis):</p>' +
      '<div class="ac-tiendas"><a href="' + AND + '" target="_blank" rel="noopener">▶<span><small>Android</small>Google Play</span></a><a href="' + IOS + '" target="_blank" rel="noopener"><span style="font-size:20px"></span><span><small>iPhone</small>App Store</span></a></div>' +
      '<p class="muted" style="margin:0 0 12px">2. Toque «Activar ahora», escanee el código con la app y escriba los 6 dígitos.</p>' +
      '<button class="btn" id="acAct" style="width:100%">Activar ahora</button><button class="btn sec" id="acPase" style="width:100%;margin-top:10px">📵 No puedo instalarla: pedir autorización a gerencia por hoy</button></div>';
    document.body.appendChild(d);
    d.querySelector('#acAct').onclick = () => { d.remove(); irOriginal('seguridad'); };
    d.querySelector('#acPase').onclick = async () => { const ok = await pedirPase('El celular no le deja instalar el autenticador'); if (ok) { PASE_OK = true; d.remove(); location.reload(); } };
  }
  const irOriginal = window.irA;
  async function permitido(t){
    if (pantalla || PASE_OK || t === 'seguridad' || t === 'mi') return true;
    if (MFA_OK !== true) MFA_OK = await tieneMfa();
    if (MFA_OK) return true;
    if (await paseVigente()) { PASE_OK = true; return true; }
    return false;
  }
  if (typeof irOriginal === 'function') window.irA = async function(t){
    if (await permitido(t)) return irOriginal.apply(this, arguments);
    avisoObligatorio();
  };

  /* ---- Gerencia: solicitudes de entrada sin celular + quién tiene la verificación ---- */
  let ultimoAviso = 0;
  async function vigilarGerencia(){
    try { if (!YO || YO.rol !== 'GERENCIA') return; } catch (e) { return; }
    const { data } = await sb.rpc('ger_pases'); const pend = (data || []).filter(x => x.estado === 'PENDIENTE');
    let ban = document.getElementById('acBan');
    if (pend.length) { if (!ban) { ban = document.createElement('div'); ban.id = 'acBan'; ban.className = 'ac-ban'; document.body.appendChild(ban); ban.onclick = () => panelGerencia(true); }
      ban.textContent = '🔐 ' + pend.length + ' solicitud(es) para entrar sin celular · toque para autorizar';
      if (pend[0].id !== ultimoAviso) { ultimoAviso = pend[0].id; try { navigator.vibrate && navigator.vibrate(200); } catch (e) {} }
    } else if (ban) ban.remove();
    const card = document.getElementById('acGer'); if (card && !card.dataset.abierto) pintarCard(card, data || []);
  }
  function pintarCard(card, L){
    const pend = L.filter(x => x.estado === 'PENDIENTE');
    card.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><h3 style="margin:0;color:var(--v)">🔐 Accesos y verificación en dos pasos</h3><span><button class="btn sec peq" id="acMfaVer">Quién la tiene activa</button></span></div>' +
      (pend.length ? pend.map(x => '<div class="aviso" style="margin-top:8px;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><div style="flex:1;min-width:200px"><b>' + E(x.nombre) + '</b> pide entrar sin celular<br><small class="muted">' + E(x.motivo || '') + ' · ' + new Date(x.creado).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' }) + ' · código <b>' + E(x.codigo || '') + '</b></small></div><button class="btn peq" data-ac-si="' + x.id + '">Autorizar hoy</button><button class="btn sec peq" data-ac-no="' + x.id + '">No</button></div>').join('') : '<p class="muted" style="margin:6px 0 0">No hay solicitudes para entrar sin celular.</p>') +
      L.filter(x => x.estado === 'APROBADO').slice(0, 5).map(x => '<div class="muted" style="font-size:13px;margin-top:4px">✓ ' + E(x.nombre) + ' autorizado(a) hoy · código <b>' + E(x.codigo) + '</b></div>').join('') + '<div id="acMfaL"></div>';
    card.querySelectorAll('[data-ac-si]').forEach(b => b.onclick = async () => { const { data, error } = await sb.rpc('ger_pase_decidir', { p_id: +b.dataset.acSi, p_aprobar: true });
      if (error) return toast('No se autorizó: ' + error.message); alert('Autorizado por hoy. La pantalla de la persona entra sola en unos segundos. Si hace falta, díctele este código: ' + data); vigilarGerencia(); });
    card.querySelectorAll('[data-ac-no]').forEach(b => b.onclick = async () => { await sb.rpc('ger_pase_decidir', { p_id: +b.dataset.acNo, p_aprobar: false }); vigilarGerencia(); });
    card.querySelector('#acMfaVer').onclick = async () => { const box = card.querySelector('#acMfaL'); if (box.innerHTML) { box.innerHTML = ''; delete card.dataset.abierto; return; } card.dataset.abierto = '1';
      const { data, error } = await sb.rpc('ger_estado_mfa'); if (error) { box.innerHTML = '<p class="muted">' + E(error.message) + '</p>'; return; }
      box.innerHTML = '<table class="pf-lista" style="margin-top:8px">' + (data || []).map(x => '<tr><td>' + E(x.nombre) + '<br><small class="muted">' + E((x.rol || '').replace(/_/g, ' ')) + '</small></td><td>' + (x.activo_mfa ? '<span style="color:#0f6f5c;font-weight:800">✓ Activa</span>' : '<span style="color:#c0392b;font-weight:800">Sin activar</span>') + '</td><td>' + (x.activo_mfa ? '<button class="btn sec peq" data-ac-rei="' + x.personal_id + '">Reiniciar (cambió de celular)</button> ' : '') + (x.rol === 'GERENCIA' ? '' : '<button class="btn sec peq" data-ac-cla="' + x.personal_id + '" data-nom="' + E(x.nombre) + '">🔑 Olvidó la clave</button>') + '</td></tr>').join('') + '</table>';
      box.querySelectorAll('[data-ac-cla]').forEach(b => b.onclick = async () => { if (!confirm('¿' + b.dataset.nom + ' olvidó la clave?\n\nLa clave actual y el autenticador dejan de servir. Sus datos no se pierden. Hágalo con la persona al lado, para que ponga la nueva de una vez.')) return;
        const { error } = await sb.rpc('ger_reiniciar_clave', { p_personal_id: +b.dataset.acCla }); if (error) return toast('No se reinició: ' + error.message, 7000); alert(b.dataset.nom + ' ya puede poner clave nueva:\n\n1. En la entrada, tocar «Primera vez: activar mi clave».\n2. Escribir su mismo correo y la clave nueva dos veces.\n3. Escanear otra vez el código con el autenticador.'); });
      box.querySelectorAll('[data-ac-rei]').forEach(b => b.onclick = async () => { if (!confirm('¿Reiniciar la verificación de esta persona? Tendrá que volver a escanear el código con su celular nuevo.')) return;
        const { error } = await sb.rpc('ger_reiniciar_mfa', { p_personal_id: +b.dataset.acRei }); toast(error ? 'No se reinició: ' + error.message : '✓ Reiniciada. La persona la vuelve a activar al entrar.'); delete card.dataset.abierto; box.innerHTML = ''; card.querySelector('#acMfaVer').click(); }); };
  }
  async function panelGerencia(ir){
    try { if (!YO || YO.rol !== 'GERENCIA') return; } catch (e) { return; }
    if (ir) await irOriginal('mi');
    const hero = document.querySelector('#t-mi .mi-hero'); if (!hero) return;
    let card = document.getElementById('acGer');
    if (!card) { card = document.createElement('div'); card.id = 'acGer'; card.className = 'card'; card.style.marginBottom = '14px'; (document.getElementById('pfGer') || hero).insertAdjacentElement('afterend', card); }
    vigilarGerencia(); if (ir) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  const origMi = window.cargarMi;
  if (typeof origMi === 'function') window.cargarMi = async function(){ const r = await origMi.apply(this, arguments); setTimeout(() => panelGerencia(false), 400); return r; };

  /* ---- Arranque: cuando ya hay sesión ---- */
  const t = setInterval(async () => { try { if (!YO || !YO.id) return; } catch (e) { return; } clearInterval(t);
    if (pantalla) return;
    MFA_OK = await tieneMfa(); if (!MFA_OK) PASE_OK = await paseVigente();
    if (!MFA_OK && !PASE_OK) {
      const visible = [...document.querySelectorAll('main > section:not(.oculto)')].map(s => s.id.replace('t-', ''))[0];
      if (visible && visible !== 'mi' && visible !== 'seguridad') irOriginal('mi');
      setTimeout(() => { if (!document.getElementById('pfFondo')) avisoObligatorio(); else { const w = setInterval(() => { if (!document.getElementById('pfFondo')) { clearInterval(w); avisoObligatorio(); } }, 1000); } }, 1500);
    }
    if (YO.rol === 'GERENCIA') { vigilarGerencia(); setInterval(vigilarGerencia, 20000); }
  }, 700);
})();
