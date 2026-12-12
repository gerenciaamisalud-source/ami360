/* AMI SALUD 360 Nube · MODO SIN INTERNET · v70 · 12 dic 2026
   Si se cae el internet con la plataforma abierta, lo que se registre en recepción (atenciones, datos del paciente) y los pagos TTP
   se guarda EN ESTE EQUIPO y se sube solo cuando vuelve la conexión. Una franja arriba avisa cuántos registros hay guardados.
   Límites: la plataforma debe estar ya abierta (para entrar se necesita internet); las listas y fichas no se actualizan sin conexión;
   los pagos TTP guardados sin internet no imprimen recibo hasta que suban (entregue recibo manual). */
(function () {
  const CLAVE = 'ami360_cola_sin_internet';
  const TABLAS = ['atenciones', 'pacientes', 'bitacora'];
  const RPCS = ['ttp_registrar_pago'];
  const esRed = e => !!e && /failed to fetch|networkerror|load failed|network request failed|fetch failed|err_internet|timeout/i.test(String(e.message || e));
  const leer = () => { try { return JSON.parse(localStorage.getItem(CLAVE) || '[]'); } catch (e) { return []; } };
  const guardar = L => { try { localStorage.setItem(CLAVE, JSON.stringify(L)); } catch (e) {} pintar(); };
  let subiendo = false;

  const espera = setInterval(() => {
    if (typeof sb === 'undefined' || !sb || sb.__offline) return;
    clearInterval(espera); sb.__offline = 1;
    const fromBase = sb.from.bind(sb), rpcBase = sb.rpc.bind(sb);

    function encolar(item) {
      const L = leer();
      if (item.kind === 'rpc') { const k = JSON.stringify(item.args); if (L.some(x => x.kind === 'rpc' && x.fn === item.fn && JSON.stringify(x.args) === k && Date.now() - x.t < 30 * 60e3)) return false; }
      L.push(Object.assign({ id: Date.now() + '-' + Math.random().toString(36).slice(2, 7), t: Date.now(), usuario: (typeof YO !== 'undefined' && YO) ? YO.nombre : '' }, item));
      guardar(L); return true;
    }
    const falso = r => ({ then: (ok, mal) => Promise.resolve(r).then(ok, mal), select() { return this; }, single() { return this; }, maybeSingle() { return this; } });

    sb.from = function (tabla) {
      const q = fromBase(tabla);
      if (TABLAS.indexOf(tabla) < 0) return q;
      ['insert', 'upsert'].forEach(op => {
        const orig = q[op].bind(q);
        q[op] = function (filas, opts) {
          const item = { kind: op, tabla, filas, opts: opts || null };
          if (!navigator.onLine) { encolar(item); avisoGuardado(tabla); return falso({ data: null, error: null, sinInternet: true }); }
          const b = orig(filas, opts); const thenOrig = b.then.bind(b);
          b.then = (ok, mal) => thenOrig(r => { if (r && r.error && esRed(r.error)) { encolar(item); avisoGuardado(tabla); return { data: null, error: null, sinInternet: true }; } return r; }).then(ok, mal);
          return b;
        };
      });
      return q;
    };
    sb.rpc = function (fn, args, opts) {
      if (RPCS.indexOf(fn) < 0) return rpcBase(fn, args, opts);
      const msj = '📴 SIN INTERNET: el pago quedó GUARDADO en este equipo y se registra solo cuando vuelva la conexión. Entregue un recibo manual. No lo vuelva a registrar.';
      const item = { kind: 'rpc', fn, args: args || {} };
      if (!navigator.onLine) { const nuevo = encolar(item); return falso({ data: null, error: { message: nuevo ? msj : '📴 Ese pago ya está guardado sin internet; se registra solo al volver la conexión.' } }); }
      const b = rpcBase(fn, args, opts); const thenOrig = b.then.bind(b);
      b.then = (ok, mal) => thenOrig(r => { if (r && r.error && esRed(r.error)) { encolar(item); return { data: null, error: { message: msj } }; } return r; }).then(ok, mal);
      return b;
    };

    async function subir() {
      if (subiendo || !navigator.onLine) return; let L = leer(); if (!L.length) return;
      subiendo = true; pintar(); let ok = 0;
      for (const it of L.slice()) {
        if (it.error && it.intentos >= 3) continue;
        let r;
        try {
          if (it.kind === 'rpc') r = await rpcBase(it.fn, it.args);
          else r = await fromBase(it.tabla)[it.kind](it.filas, it.opts || undefined);
        } catch (e) { r = { error: e }; }
        L = leer();
        const i = L.findIndex(x => x.id === it.id); if (i < 0) continue;
        if (r && r.error) {
          if (esRed(r.error)) break;
          L[i].error = String(r.error.message || r.error).slice(0, 200); L[i].intentos = (L[i].intentos || 0) + 1;
        } else { L.splice(i, 1); ok++; }
        guardar(L);
      }
      subiendo = false; pintar();
      if (ok && typeof toast === 'function') toast('✅ Volvió el internet: se subieron ' + ok + ' registro(s) guardados en este equipo.', 6000);
    }
    window.addEventListener('online', () => setTimeout(subir, 1500));
    window.addEventListener('offline', pintar);
    setInterval(subir, 60e3);
    window.ami360ColaSubir = subir;
    setTimeout(subir, 4000);
  }, 300);

  function avisoGuardado(tabla) { if (tabla === 'atenciones' && typeof toast === 'function') toast('📴 Sin internet: la atención quedó guardada en este equipo y se sube sola al volver la conexión.', 7000); }

  function pintar() {
    const L = leer(); let f = document.getElementById('offBar');
    if (navigator.onLine && !L.length) { if (f) f.remove(); return; }
    if (!f) { f = document.createElement('div'); f.id = 'offBar'; f.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:99999;padding:7px 12px;font:600 13.5px system-ui,sans-serif;text-align:center;box-shadow:0 2px 8px #0003'; document.body.appendChild(f); }
    const errs = L.filter(x => x.error).length;
    f.style.background = navigator.onLine ? (errs ? '#fdecea' : '#e8f8f0') : '#fff4e5'; f.style.color = navigator.onLine ? (errs ? '#c0392b' : '#0f6f5c') : '#8a4b00';
    f.innerHTML = (navigator.onLine ? (subiendo ? '⏳ Subiendo registros guardados…' : '🌐 Hay conexión.') : '📴 SIN INTERNET. Puede seguir registrando atenciones y pagos TTP: se guardan en este equipo.') +
      (L.length ? ' <b>' + L.length + ' registro(s) guardados</b>' + (errs ? ' (' + errs + ' con problema)' : '') + ' <button id="offVer" style="margin-left:6px;border:1px solid currentColor;background:transparent;color:inherit;border-radius:8px;padding:2px 8px;cursor:pointer">Ver</button>' + (navigator.onLine ? ' <button id="offSub" style="border:1px solid currentColor;background:transparent;color:inherit;border-radius:8px;padding:2px 8px;cursor:pointer">Subir ahora</button>' : '') : '');
    const v = document.getElementById('offVer'); if (v) v.onclick = ver;
    const s = document.getElementById('offSub'); if (s) s.onclick = () => window.ami360ColaSubir && window.ami360ColaSubir();
  }

  function ver() {
    const L = leer(); const ger = typeof YO !== 'undefined' && YO && YO.rol === 'GERENCIA';
    const nom = it => it.kind === 'rpc' ? 'Pago TTP · doc ' + (it.args.p_doc || '') + ' · $' + Number(it.args.p_valor || 0).toLocaleString('es-CO') : (it.tabla === 'atenciones' ? 'Atención · ' + ((Array.isArray(it.filas) ? it.filas[0] : it.filas) || {}).paciente : it.tabla);
    const w = document.createElement('div'); w.style.cssText = 'position:fixed;inset:12% 6% auto 6%;z-index:100000;background:#fff;border-radius:14px;padding:16px;max-height:70vh;overflow:auto;box-shadow:0 10px 40px #0006;font:14px system-ui,sans-serif';
    w.innerHTML = '<h3 style="margin:0 0 8px;color:#0f6f5c">Registros guardados en este equipo</h3>' + (L.length ? L.map(it => '<div style="border-bottom:1px solid #eee;padding:6px 0"><b>' + String(nom(it)).replace(/[<>&]/g, '') + '</b><br><small>' + new Date(it.t).toLocaleString('es-CO') + ' · ' + String(it.usuario || '').replace(/[<>&]/g, '') + (it.error ? '<br><span style="color:#c0392b">Problema: ' + String(it.error).replace(/[<>&]/g, '') + '</span>' : '') + '</small>' + (ger && it.error ? ' <button data-offdel="' + it.id + '">Descartar</button>' : '') + '</div>').join('') : '<p>No hay registros pendientes.</p>') +
      '<p style="font-size:12px;color:#6b7f7a">Si un registro tiene problema (por ejemplo, ya existía), gerencia lo revisa y lo descarta. No cierre ni borre los datos del navegador mientras haya registros guardados.</p><button id="offCerrar">Cerrar</button>';
    document.body.appendChild(w);
    w.querySelector('#offCerrar').onclick = () => w.remove();
    w.querySelectorAll('[data-offdel]').forEach(b => b.onclick = () => { if (!confirm('¿Descartar este registro guardado? No se subirá.')) return; guardar(leer().filter(x => x.id !== b.dataset.offdel)); w.remove(); ver(); });
  }

  window.addEventListener('load', () => setTimeout(pintar, 1000));
})();
