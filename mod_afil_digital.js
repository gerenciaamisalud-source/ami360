/* AMI SALUD 360 Nube · AFILIACIONES DIGITALES FIRMADAS (TTP – Tarjeta de Tarifa Preferencial) · v63 · 12 dic 2026
   - En «Afiliaciones»: tarjeta con las solicitudes firmadas electrónicamente desde amisaludips.com: datos, plan, documentos, firma y huella.
   - Flujo: ✓ Aprobar y crear tarjeta → 💳 Enviar enlace de pago por WhatsApp → ✅ Confirmar activación (y aviso por WhatsApp).
   - En la ficha de cada núcleo (Usuarios TTP): «📁 Documentos del núcleo» con contrato firmado, cédulas y firma.
   Base: ttp_solicitudes, ttp_documentos, bucket ttp_afiliaciones, ttp_afil_aprobar, ttp_afil_activar. */
(function () {
  const E = s => (typeof esc === 'function' ? esc(s) : String(s == null ? '' : s));
  const $$ = v => (typeof pesos === 'function' ? pesos(v) : '$' + Math.round(+v || 0).toLocaleString('es-CO'));
  const fh = s => s ? new Date(s).toLocaleString('es-CO', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
  const URLB = location.origin + location.pathname.replace(/[^/]*$/, '');
  const EST = { NUEVA: ['Por revisar', '#e87a1e'], CONTACTADA: ['Por revisar', '#1d5fa8'], POR_PAGAR: ['Aprobada · esperando pago', '#6c3483'], AFILIADA: ['Activa ✅', '#0f6f5c'], RECHAZADA: ['No aprobada', '#c0392b'], DUPLICADA: ['Duplicada', '#888'] };
  const editor = () => typeof YO !== 'undefined' && YO && ['GERENCIA', 'ADMINISTRATIVO_TTP'].indexOf(YO.rol) >= 0;
  let FILTRO = 'PEND';

  async function abrirDoc(ruta) { const w = window.open('', '_blank'); const { data, error } = await sb.storage.from('ttp_afiliaciones').createSignedUrl(ruta, 300); if (error) { if (w) w.close(); return toast('No se pudo abrir: ' + error.message); } if (w) w.location = data.signedUrl; else location.href = data.signedUrl; }
  const wa = (cel, txt) => 'https://wa.me/57' + String(cel || '').replace(/\D/g, '').slice(-10) + '?text=' + encodeURIComponent(txt);

  async function pintar() {
    const sec = document.getElementById('t-afiliaciones'); if (!sec) return;
    let c = document.getElementById('adCard'); if (!c) { c = document.createElement('div'); c.id = 'adCard'; c.className = 'card'; sec.prepend(c); }
    c.innerHTML = '<h3 style="margin:0;color:var(--v)">✍️ Afiliaciones digitales firmadas</h3><p class="muted">Cargando…</p>';
    let q = sb.from('ttp_solicitudes').select('*').not('firma', 'is', null).order('creado', { ascending: false }).limit(100);
    if (FILTRO === 'PEND') q = q.in('estado', ['NUEVA', 'CONTACTADA', 'POR_PAGAR']);
    const [{ data: L, error }, { data: D }] = await Promise.all([q, sb.from('ttp_documentos').select('*').not('solicitud_id', 'is', null).order('id').limit(1000)]);
    if (error) { c.innerHTML = '<h3 style="margin:0;color:var(--v)">✍️ Afiliaciones digitales firmadas</h3><p class="muted">' + E(error.message) + '</p>'; return; }
    const docs = {}; (D || []).forEach(d => (docs[d.solicitud_id] = docs[d.solicitud_id] || []).push(d));
    c.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><h3 style="margin:0;color:var(--v)">✍️ Afiliaciones digitales firmadas</h3><span><select id="adF" style="width:auto"><option value="PEND"' + (FILTRO === 'PEND' ? ' selected' : '') + '>Pendientes</option><option value="TODAS"' + (FILTRO === 'TODAS' ? ' selected' : '') + '>Todas</option></select> <a class="btn sec peq" href="' + URLB + 'afiliacion.html" target="_blank" rel="noopener">Ver la página pública</a></span></div>' +
      '<p class="muted" style="font-size:12.5px;margin:6px 0 10px">Solicitudes llenadas y firmadas desde el celular (código por WhatsApp + firma con el dedo). Al aprobar se crea la tarjeta; los documentos quedan guardados en el núcleo.</p>' +
      ((L || []).length ? L.map(s => fila(s, docs[s.id] || [])).join('') : '<p class="muted">No hay solicitudes ' + (FILTRO === 'PEND' ? 'pendientes' : '') + '.</p>');
    document.getElementById('adF').onchange = e => { FILTRO = e.target.value; pintar(); };
    c.querySelectorAll('[data-adoc]').forEach(a => a.onclick = e => { e.preventDefault(); abrirDoc(a.dataset.adoc); });
    c.querySelectorAll('[data-adap]').forEach(b => b.onclick = () => aprobar(L.find(x => x.id === +b.dataset.adap)));
    c.querySelectorAll('[data-adre]').forEach(b => b.onclick = () => rechazar(L.find(x => x.id === +b.dataset.adre)));
    c.querySelectorAll('[data-adac]').forEach(b => b.onclick = () => activar(L.find(x => x.id === +b.dataset.adac)));
    c.querySelectorAll('[data-adcon]').forEach(b => b.onclick = () => constancia(L.find(x => x.id === +b.dataset.adcon), docs[+b.dataset.adcon] || []));
  }
  function fila(s, D) {
    const f = s.firma || {}, e = EST[s.estado] || [s.estado, '#888'], B = s.beneficiarios || [];
    const ids = D.filter(d => d.tipo === 'DOCUMENTO_IDENTIDAD'), firma = D.find(d => d.tipo === 'FIRMA');
    const conDoc = new Set(ids.map(d => d.persona_documento)), faltan = [s.documento].concat(B.map(b => b.documento)).filter(x => !conDoc.has(x)).length;
    const pago = 'Hola ' + s.nombres.split(' ')[0] + ' 👋, le saluda AMI SALUD IPS. ¡Su solicitud de la TTP (Tarjeta de Tarifa Preferencial) fue aprobada! ✅\n\nPara activarla, pague su primera membresía de ' + $$(s.tarifa || 0) + ' aquí: ' + URLB + 'pagar.html (escriba su cédula ' + s.documento + ').\n\nCuando recibamos el pago le confirmamos la activación por este medio (puede tardar hasta 15 días). Cualquier duda, escríbale a nuestra asistente: 311 362 0668.';
    const act = 'Hola ' + s.nombres.split(' ')[0] + ' 🎉, su TTP (Tarjeta de Tarifa Preferencial) de AMI SALUD IPS ya está ACTIVA. Desde hoy usted y su familia pueden usar sus tarifas preferenciales.\n\nVea su cuenta, pagos y citas en amisaludips.com → Acceso → Soy usuario TTP (con su cédula y el código que le llega por WhatsApp).\n\nPara agendar: nuestra asistente 311 362 0668 · 24 horas 606 347 0173 · Clínica 350 344 2907 · 322 906 5743. 💙';
    return '<div class="sol" style="border-left:5px solid ' + e[1] + '"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><div>' +
      '<b>TTP-S-' + String(s.id).padStart(4, '0') + ' · ' + E(s.nombres + ' ' + s.apellidos) + '</b> <span class="muted">' + E(s.tipo_doc + ' ' + s.documento) + ' · 📱 ' + E(s.celular) + '</span><br>' +
      '<span>' + (s.plan === 'P66' ? 'Plan 3 a 6 personas' : 'Plan 1 a 2 personas') + ' · <b>' + $$(s.tarifa || 0) + '</b>/mes · ' + (1 + B.length) + ' persona(s)</span><br>' +
      (B.length ? '<small>' + B.map(b => E(b.nombre) + ' (' + E(b.parentesco || '') + ', ' + E(b.tipo_doc || '') + ' ' + E(b.documento || '') + ')').join(' · ') + '</small><br>' : '') +
      '<small class="muted">EPS: ' + E(s.eps || '—') + ' · ' + E(s.direccion || '') + ' ' + E(s.municipio || '') + (s.correo ? ' · ' + E(s.correo) : '') + '</small><br>' +
      '<small>✍️ Firmó ' + E(f.nombre || '') + ' el ' + fh(f.verificado_en || s.creado) + ' · celular verificado ' + E(f.celular_verificado || '') + ' · contrato ' + E(s.contrato_version || '') + '</small><br>' +
      '<small>📎 ' + (ids.map(d => '<a href="#" data-adoc="' + E(d.ruta) + '">' + E(d.persona_nombre || 'Documento') + '</a>').join(' · ') || 'Sin documentos') + (firma ? ' · <a href="#" data-adoc="' + E(firma.ruta) + '">Firma</a>' : '') + '</small>' +
      (faltan ? '<br><small style="color:#c0392b;font-weight:700">⚠️ Falta el documento de ' + faltan + ' persona(s)</small>' : '') +
      '</div><div style="text-align:right"><span class="est" style="background:' + e[1] + '1a;color:' + e[1] + ';border-radius:999px;padding:2px 9px;font-weight:800;font-size:12px">' + e[0] + '</span><br><small class="muted">' + fh(s.creado) + '</small></div></div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px"><button class="btn sec peq" data-adcon="' + s.id + '">📄 Constancia firmada</button>' +
      (editor() && (s.estado === 'NUEVA' || s.estado === 'CONTACTADA') ? '<button class="btn peq" data-adap="' + s.id + '">✓ Aprobar y crear tarjeta</button><button class="btn sec peq" data-adre="' + s.id + '">No aprobar</button>' : '') +
      (s.estado === 'POR_PAGAR' ? '<a class="btn sec peq" target="_blank" rel="noopener" href="' + wa(s.celular, pago) + '">💳 Enviar enlace de pago por WhatsApp</a>' + (editor() ? '<button class="btn peq" data-adac="' + s.id + '">✅ Ya pagó: confirmar activación</button>' : '') : '') +
      (s.estado === 'AFILIADA' ? '<a class="btn sec peq" target="_blank" rel="noopener" href="' + wa(s.celular, act) + '">📲 Reenviar confirmación de activación</a>' : '') + '</div></div>';
  }
  async function aprobar(s) {
    if (!s || !confirm('¿Aprobar la solicitud de ' + s.nombres + ' y crear su tarjeta TTP?\n\nDespués le envía el enlace de pago por WhatsApp.')) return;
    const { data, error } = await sb.rpc('ttp_afil_aprobar', { p_id: s.id, p_nota: null });
    if (error) return toast('No se pudo aprobar: ' + error.message, 7000);
    toast('✓ Tarjeta creada (' + $$(data.tarifa) + '/mes). Ahora envíele el enlace de pago.', 6000); pintar();
  }
  async function rechazar(s) {
    const nota = prompt('¿Por qué no se aprueba? (se guarda en la solicitud)', ''); if (nota === null) return;
    const { error } = await sb.from('ttp_solicitudes').update({ estado: 'RECHAZADA', notas: nota || 'No aprobada', revisado_por: YO.nombre, revisado_en: new Date().toISOString() }).eq('id', s.id);
    if (error) return toast(error.message); toast('Listo, no aprobada.'); pintar();
  }
  async function activar(s) {
    if (!s || !confirm('¿Confirma que ' + s.nombres + ' ya pagó y su tarjeta queda ACTIVA desde hoy?')) return;
    const { error } = await sb.rpc('ttp_afil_activar', { p_id: s.id });
    if (error) return toast('No se pudo: ' + error.message, 7000);
    toast('✅ Activada. Envíele la confirmación por WhatsApp.', 6000); await pintar();
  }
  async function constancia(s, D) {
    const firma = D.find(d => d.tipo === 'FIRMA'); let fu = '';
    if (firma) { const { data } = await sb.storage.from('ttp_afiliaciones').createSignedUrl(firma.ruta, 600); fu = data ? data.signedUrl : ''; }
    const f = s.firma || {}, B = s.beneficiarios || [], w = window.open('', '_blank'); if (!w) return toast('Permita las ventanas emergentes.');
    w.document.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>Constancia TTP-S-' + s.id + '</title><style>body{font:13px Arial;margin:26px;color:#18322c}h1{font-size:18px;color:#0f6f5c;margin:6px 0}table{width:100%;border-collapse:collapse;margin:8px 0}td,th{border:1px solid #dfe9e6;padding:5px;text-align:left}ol{font-size:11.5px}</style></head><body>' +
      '<img src="' + URLB + 'logo_ami.png" style="height:60px"><h1>Constancia de vinculación firmada electrónicamente · TTP – Tarjeta de Tarifa Preferencial</h1><p>AMI SALUD I.P.S. S.A.S. · NIT 901.164.275-0 · Carrera 4 # 6-23, Anserma, Caldas</p>' +
      '<table><tr><th>Solicitud</th><td>TTP-S-' + String(s.id).padStart(4, '0') + ' · estado: ' + E((EST[s.estado] || [s.estado])[0]) + '</td></tr><tr><th>Titular</th><td>' + E(s.nombres + ' ' + s.apellidos) + ' · ' + E(s.tipo_doc + ' ' + s.documento) + '</td></tr><tr><th>Contacto</th><td>' + E(s.celular) + ' · ' + E(s.correo || '') + ' · ' + E([s.direccion, s.barrio, s.municipio].filter(Boolean).join(', ')) + '</td></tr>' +
      '<tr><th>Plan</th><td>' + (s.plan === 'P66' ? 'Plan 3 a 6 personas' : 'Plan 1 a 2 personas') + ' · ' + $$(s.tarifa || 0) + ' al mes</td></tr><tr><th>Contrato</th><td>' + E(s.contrato_version || '') + ' (contrato_ttp.pdf)</td></tr>' +
      '<tr><th>Firma electrónica</th><td>' + E(f.nombre || '') + ' · ' + fh(f.verificado_en) + ' · celular verificado por código de un solo uso: ' + E(f.celular_verificado || '') + ' · IP ' + E(f.ip || '') + '</td></tr><tr><th>Huella SHA-256</th><td style="word-break:break-all;font-size:11px">' + E(f.huella_sha256 || '') + '</td></tr>' +
      (s.aprobada_en ? '<tr><th>Aprobada</th><td>' + fh(s.aprobada_en) + ' por ' + E(s.revisado_por || '') + '</td></tr>' : '') + (s.activada_en ? '<tr><th>Activada</th><td>' + fh(s.activada_en) + '</td></tr>' : '') + '</table>' +
      (B.length ? '<table><tr><th>Beneficiario</th><th>Documento</th><th>Parentesco</th><th>Nacimiento</th></tr>' + B.map(b => '<tr><td>' + E(b.nombre) + '</td><td>' + E((b.tipo_doc || '') + ' ' + (b.documento || '')) + '</td><td>' + E(b.parentesco || '') + '</td><td>' + E(b.nacimiento || '') + '</td></tr>').join('') + '</table>' : '') +
      '<p><b>Declaraciones aceptadas:</b></p><ol>' + (f.declaraciones || []).map(d => '<li>' + E(d) + '</li>').join('') + '</ol>' +
      (fu ? '<p><b>Firma:</b><br><img src="' + fu + '" style="height:90px;border-bottom:1px solid #999"></p>' : '') + '<p style="color:#6b7f7a;font-size:11px">Generada el ' + new Date().toLocaleString('es-CO') + ' desde AMI SALUD 360.</p><script>setTimeout(print,900)<\/script></body></html>');
    w.document.close();
  }

  /* Documentos del núcleo en la ficha TTP */
  async function docsNucleo(doc) {
    const v = document.getElementById('tpVista'); if (!v || !doc) return;
    const { data: D } = await sb.from('ttp_documentos').select('*').eq('cotizante', String(doc)).order('id');
    const { data: S } = await sb.from('ttp_solicitudes').select('id,firma,contrato_version,estado,creado').eq('documento', String(doc)).not('firma', 'is', null).order('creado', { ascending: false }).limit(3);
    if (!(D || []).length && !(S || []).length) return;
    let c = document.getElementById('adNuc'); if (c) c.remove(); c = document.createElement('div'); c.id = 'adNuc'; c.className = 'card';
    c.innerHTML = '<div class="tp-h"><h3>📁 Documentos del núcleo</h3></div>' +
      (S || []).map(s => '<p style="margin:4px 0">✍️ <b>Contrato firmado</b> (' + E(s.contrato_version || '') + ') el ' + fh((s.firma || {}).verificado_en || s.creado) + ' · <a href="' + URLB + 'contrato_ttp.pdf" target="_blank" rel="noopener">texto del contrato</a> · solicitud TTP-S-' + String(s.id).padStart(4, '0') + '</p>').join('') +
      ((D || []).length ? '<ul style="margin:6px 0 0;padding-left:18px">' + D.map(d => '<li>' + (d.tipo === 'FIRMA' ? '🖊 ' : '🪪 ') + '<a href="#" data-adoc="' + E(d.ruta) + '">' + E(d.nombre_archivo || d.persona_nombre || d.tipo) + '</a> <small class="muted">' + fh(d.creado) + '</small></li>').join('') + '</ul>' : '');
    v.appendChild(c); c.querySelectorAll('[data-adoc]').forEach(a => a.onclick = e => { e.preventDefault(); abrirDoc(a.dataset.adoc); });
  }

  const espera = setInterval(() => {
    let listo = true;
    if (typeof window.irA === 'function' && !window.irA.__ad) { const o = window.irA; window.irA = function (t) { const r = o.apply(this, arguments); if (t === 'afiliaciones') setTimeout(pintar, 300); return r; }; window.irA.__ad = 1; } else if (typeof window.irA !== 'function') listo = false;
    if (typeof window.tpAbrir === 'function' && !window.tpAbrir.__ad) { const o2 = window.tpAbrir; window.tpAbrir = async function (doc) { const r = await o2.apply(this, arguments); try { docsNucleo(doc); } catch (e) {} return r; }; window.tpAbrir.__ad = 1; } else if (typeof window.tpAbrir !== 'function') listo = false;
    if (listo) clearInterval(espera);
  }, 400);
})();
