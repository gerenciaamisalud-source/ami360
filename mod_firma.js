/* AMI SALUD 360 Nube · FIRMA DEL PROFESIONAL (v129 · 15 dic 2026)
   La firma se sube en foto o se dibuja una sola vez. Al «Guardar y firmar», la base la estampa en la historia junto con la cédula y el registro.
   Solo el propio profesional o gerencia pueden guardarla o cambiarla. Base: firmas_prof, rpc hc_prof y firma_guardar. */
(function () {
  /* Quita el fondo del papel, recorta y deja la tinta en PNG transparente */
  function limpiar(src, foto) {
    const W = Math.min(1400, src.width), H = Math.round(src.height * W / src.width), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true });
    if (foto) { x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); } x.drawImage(src, 0, 0, W, H); const im = x.getImageData(0, 0, W, H), d = im.data, n = W * H; let a0 = W, b0 = H, a1 = -1, b1 = -1;
    if (foto) { /* fondo local: promedio por zonas, así aguanta sombras */
      const B = Math.max(16, Math.round(W / 24)), gx = Math.ceil(W / B), gy = Math.ceil(H / B), g = new Float32Array(gx * gy), L = new Uint8Array(n);
      for (let i = 0; i < n; i++) L[i] = (d[i * 4] * 3 + d[i * 4 + 1] * 6 + d[i * 4 + 2]) / 10;
      for (let v = 0; v < gy; v++) for (let u = 0; u < gx; u++) { const h = new Uint32Array(256); let t = 0; for (let y = v * B; y < Math.min(H, (v + 1) * B); y += 2) for (let z = u * B; z < Math.min(W, (u + 1) * B); z += 2) { h[L[y * W + z]]++; t++; } let s = 0, k = 255; while (k > 0 && (s += h[k]) < t * .3) k--; g[v * gx + u] = k; }
      const med = [...g].sort((p, q) => p - q)[Math.floor(g.length * .6)];
      for (let y = 0; y < H; y++) for (let z = 0; z < W; z++) { const i = y * W + z, f = Math.max(med * .55, g[Math.floor(y / B) * gx + Math.floor(z / B)]), dif = (f - L[i]) / f, al = Math.max(0, Math.min(1, (dif - .16) / .22)); d[i * 4 + 3] = al * 255; if (al > 0) for (let q = 0; q < 3; q++) d[i * 4 + q] *= .75; }
    }
    const fil = new Uint32Array(H), col = new Uint32Array(W); for (let y = 0; y < H; y++) for (let z = 0; z < W; z++) if (d[(y * W + z) * 4 + 3] > 110) { fil[y]++; col[z]++; }
    const mf = foto ? 2 : 1; for (let y = 0; y < H; y++) if (fil[y] >= mf) { if (y < b0) b0 = y; b1 = y; } for (let z = 0; z < W; z++) if (col[z] >= mf) { if (z < a0) a0 = z; a1 = z; } if (a1 - a0 < 12 || b1 < b0) return null;
    x.putImageData(im, 0, 0); const m = 8; a0 = Math.max(0, a0 - m); b0 = Math.max(0, b0 - m); const w = Math.min(W, a1 + m) - a0, h = Math.min(H, b1 + m) - b0; let e = Math.min(1, 560 / w, 240 / h);
    for (;;) { const o = document.createElement('canvas'); o.width = Math.max(1, Math.round(w * e)); o.height = Math.max(1, Math.round(h * e)); const p = o.getContext('2d'); p.imageSmoothingQuality = 'high'; p.drawImage(c, a0, b0, w, h, 0, 0, o.width, o.height); const r = o.toDataURL('image/png'); if (r.length < 380000 || e < .1) return r; e *= .75; }
  }
  window.firmaLimpiar = limpiar;
  /* v155 · foto o escaneo (imagen o PDF) → tinta limpia, sin el fondo del papel */
  window.firmaLeer = async function (f) {
    let src; if (/pdf$/i.test(f.type) || /\.pdf$/i.test(f.name)) {
      if (!window.pdfjsLib) { await new Promise((ok, mal) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js'; s.onload = ok; s.onerror = () => mal(new Error('No cargó el lector de PDF')); document.head.appendChild(s); }); window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'; }
      const pg = await (await window.pdfjsLib.getDocument({ data: await f.arrayBuffer() }).promise).getPage(1), v = pg.getViewport({ scale: 2 }); src = document.createElement('canvas'); src.width = v.width; src.height = v.height; await pg.render({ canvasContext: src.getContext('2d'), viewport: v }).promise;
    } else src = await createImageBitmap(f);
    return limpiar(src, true);
  };
  /* Firma a la izquierda y sello al lado, en una sola imagen: así sale en todo lo que firma */
  window.firmaUnir = async function (firma, sello) {
    if (!sello) return firma; const car = s => new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = s; }), [a, b] = await Promise.all([car(firma), car(sello)]);
    const H = 230, ea = Math.min(440 / a.width, H / a.height), eb = Math.min(380 / b.width, H / b.height), wa = a.width * ea, wb = b.width * eb; let e = 1;
    for (;;) { const c = document.createElement('canvas'); c.width = Math.round((wa + wb + 26) * e); c.height = Math.round(H * e); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.scale(e, e); x.drawImage(a, 0, (H - a.height * ea) / 2, wa, a.height * ea); x.drawImage(b, wa + 26, (H - b.height * eb) / 2, wb, b.height * eb); const r = c.toDataURL('image/png'); if (r.length < 380000 || e < .2) return r; e *= .8; }
  };
  /* Firma con sello = imagen ancha; se lee del encabezado del PNG para darle más espacio al imprimir */
  window.firmaAncha = s => { try { const b = atob(String(s).split(',')[1].slice(0, 44)), n = o => b.charCodeAt(o) * 16777216 + b.charCodeAt(o + 1) * 65536 + b.charCodeAt(o + 2) * 256 + b.charCodeAt(o + 3); return n(16) > 560 || n(20) === 230; } catch (x) { return false; } };
  /* Abre la ventana; devuelve la firma guardada, o null si cerró sin guardar */
  window.firmaVentana = async function (id, nombre, lab) {
    const mia = lab === 'mia', r = mia ? await sb.rpc('mi_firma') : await sb.rpc(lab ? 'lab_prof' : 'hc_prof', { p_id: id }); if (r.error) { toast('No pude abrir la firma: ' + r.error.message, 6000); return null; } const P = r.data || {}; if (mia) id = P.id;
    return new Promise(fin => {
      const D = document.createElement('div'); D.style.cssText = 'position:fixed;inset:0;background:#05221ccc;z-index:90;display:grid;place-items:center;padding:14px';
      D.innerHTML = '<div class="card" role="dialog" aria-modal="true" aria-label="Firma del profesional" style="max-width:580px;width:100%;margin:0;max-height:92vh;overflow:auto"><h3 style="margin:0 0 4px;color:var(--v)">✍️ Firma de ' + esc(nombre || P.nombre || '') + '</h3><p class="muted" style="margin:0 0 10px">Se guarda una sola vez. ' + (mia ? 'Queda puesta en las actas, certificados y hojas que usted firme.' : lab ? 'Queda puesta en los resultados de laboratorio cuando la bacterióloga los firme.' : 'Queda puesta en la historia, la fórmula y las órdenes cuando el profesional las firme.') + '</p>' +
        '<div data-v style="min-height:130px;border:1px solid var(--b);border-radius:14px;background:#fff;display:grid;place-items:center;padding:8px"></div><canvas data-c width="1040" height="380" style="display:none;width:100%;border:2px dashed #0f6f5c;border-radius:14px;background:#fff;touch-action:none"></canvas>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><label class="btn sec" style="cursor:pointer;margin:0;text-transform:none">📷 Subir foto de la firma<input type="file" accept="image/*,application/pdf" data-f style="display:none"></label><label class="btn sec" style="cursor:pointer;margin:0;text-transform:none">🔵 Agregar sello (opcional)<input type="file" accept="image/*,application/pdf" data-s style="display:none"></label><button class="btn sec" data-d>🖊 Dibujarla aquí</button></div><p class="muted" style="font-size:13px;margin:8px 0 0">Para la foto: firme con lapicero oscuro en una hoja blanca y tómela de cerca, sin otros textos. El sello se sube aparte y queda al lado de la firma.</p><div data-m></div><div style="display:flex;gap:8px;margin-top:12px"><button class="btn" data-g disabled>Guardar firma</button><button class="btn sec" data-x>Cerrar</button></div></div>';
      document.body.appendChild(D); const q = s => D.querySelector(s), cv = q('[data-c]'), x = cv.getContext('2d'); let img = null, sello = null, dib = false, pinta = false, trazos = 0;
      const ver = s => { q('[data-v]').innerHTML = s ? '<img alt="Firma" src="' + s + '" style="max-width:100%;max-height:170px">' : '<span class="muted">Todavía no hay firma guardada.</span>'; }; ver(P.firma);
      const mal = t => q('[data-m]').innerHTML = t ? '<div class="aviso mal" style="margin-top:8px">' + t + '</div>' : '', cerrar = v => { window.removeEventListener('pointerup', sube); D.remove(); fin(v); }, sube = () => pinta = false;
      const modo = on => { dib = on; cv.style.display = on ? 'block' : 'none'; q('[data-v]').style.display = on ? 'none' : 'grid'; mal(''); };
      q('[data-f]').onchange = async ev => { const f = ev.target.files[0]; ev.target.value = ''; if (!f) return; modo(false); try { const b = await window.firmaLeer(f); img = b; } catch (e) { img = null; } if (!img) { q('[data-g]').disabled = true; return mal('No pude leer la firma en esa foto. Tómela más de cerca y con buena luz.'); } ver(await window.firmaUnir(img, sello)); q('[data-g]').disabled = false; };
      q('[data-s]').onchange = async ev => { const f = ev.target.files[0]; ev.target.value = ''; if (!f) return; mal(''); let s = null; try { s = await window.firmaLeer(f); } catch (e) {} if (!s) return mal('No pude leer el sello en esa foto. Tómela más de cerca y con buena luz.'); sello = s; if (!dib && !img) return mal('Sello listo. Ahora suba la firma o dibújela.'); if (!dib) ver(await window.firmaUnir(img, sello)); toast('✔ El sello quedará al lado de la firma'); };
      q('[data-d]').onclick = () => { modo(true); x.clearRect(0, 0, cv.width, cv.height); trazos = 0; x.lineWidth = 5; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#0b2f8a'; q('[data-g]').disabled = false; };
      const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
      cv.onpointerdown = e => { e.preventDefault(); pinta = true; trazos++; x.beginPath(); x.moveTo(...pos(e)); }; cv.onpointermove = e => { if (!pinta) return; x.lineTo(...pos(e)); x.stroke(); }; window.addEventListener('pointerup', sube);
      q('[data-x]').onclick = () => cerrar(null);
      q('[data-g]').onclick = async () => { let s = dib ? (trazos ? limpiar(cv, false) : null) : img; if (s) s = await window.firmaUnir(s, sello); if (!s) return mal('Firme dentro del recuadro.'); q('[data-g]').disabled = true; const { error } = await sb.rpc(mia ? 'mi_firma_guardar' : lab ? 'lab_prof_guardar' : 'firma_guardar', { p_id: id, p_firma: s }).then(x => x, e => ({ error: e })); if (error) { q('[data-g]').disabled = false; return mal('No se guardó: ' + esc(error.message)); } toast('✔ Firma guardada'); cerrar(s); };
    });
  };
  /* Cualquier trabajador: su propia firma */
  window.firmaMia = () => window.CZ_VISTA ? toast('Solo la propia persona guarda su firma.') : window.firmaVentana(null, '', 'mia');
})();
