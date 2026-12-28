/* AMI SALUD 360 Nube · v331 (28 dic 2026) · Gerencia → Calidad
   Al tocar «Calidad» desde gerencia se abre la misma pantalla organizada que usaba la jefe de Calidad. */
(function () {
  let n = 0;
  const t = setInterval(() => {
    if (++n > 60) return clearInterval(t);
    if (typeof window.irA !== 'function' || typeof window.czVerCalidad !== 'function' || window.irA.__calger) return;
    const o = window.irA;
    window.irA = function (d) {
      if (d === 'calidad' && typeof YO !== 'undefined' && YO && YO.rol === 'GERENCIA' && !window.CZ_VISTA) { window.czVerCalidad(); return; }
      return o.apply(this, arguments);
    };
    window.irA.__calger = 1; clearInterval(t);
  }, 500);
})();
