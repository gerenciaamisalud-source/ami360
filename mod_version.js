/* AMI SALUD 360 Nube · AVISO DE VERSIÓN NUEVA (v140 · 15 dic 2026)
   Cada 2 minutos mira si hay una mejora publicada. Si la persona está en sus cuadros y sin usar el equipo, se actualiza sola;
   si está trabajando, solo muestra un botón: nunca recarga mientras se escribe, se atiende o se digita. */
(function () {
  if (new URLSearchParams(location.search).get('pantalla')) return;
  let mia = null, uso = Date.now(); const leer = async () => { try { return ((await (await fetch('sw.js?x=' + Date.now(), { cache: 'no-store' })).text()).match(/ami360-v(\d+)/) || [])[1] || null; } catch (e) { return null; } };
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(t => addEventListener(t, () => uso = Date.now(), { passive: true, capture: true }));
  const libre = () => { const c = document.getElementById('t-cuadros'), a = document.activeElement; return !!(typeof YO !== 'undefined' && YO) && c && !c.classList.contains('oculto') && c.querySelector('.cz-m') && !document.body.classList.contains('fuera-cuadros') && !document.querySelector('[role=dialog]') && !(window.czVista && window.czVista()) && !(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) && Date.now() - uso > 90000; };
  function aviso() { if (document.getElementById('verNva')) return; const d = document.createElement('div'); d.id = 'verNva'; d.setAttribute('role', 'status'); d.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);top:8px;z-index:94;background:#1c5d93;color:#fff;border-radius:30px;padding:8px 10px 8px 18px;display:flex;gap:12px;align-items:center;box-shadow:0 8px 28px #0005;font-size:14.5px;max-width:94vw'; d.innerHTML = '<span>🔄 <b>Hay una mejora nueva.</b> Termine lo que está haciendo y actualice.</span><button type="button" style="background:#fff;color:#1c5d93;border:0;border-radius:20px;padding:8px 14px;font-weight:800;cursor:pointer">Actualizar</button>'; d.querySelector('button').onclick = () => location.reload(); document.body.appendChild(d); }
  async function mirar() { const v = await leer(); if (!v) return; if (!mia) { mia = v; return; } if (v === mia) return; if (libre()) return location.reload(); aviso(); }
  window.verMirar = mirar; mirar(); setInterval(mirar, 120000); document.addEventListener('visibilitychange', () => { if (!document.hidden) mirar(); });
})();
