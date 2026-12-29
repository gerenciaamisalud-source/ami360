<?php
/* Code Snippets (farmaciaamisalud.com) · «Distribuciones Tatamá» (v356 · 29 dic 2026)
   Crea el shortcode [tatama_registro]. Uso: en WordPress cree la página «Distribuciones Tatamá» con enlace permanente /tatama/
   y ponga solo el shortcode [tatama_registro]. El formulario vive en GitHub Pages (tatama.html) y se ajusta solo de alto. */
add_shortcode('tatama_registro', function () {
  $src = 'https://gerenciaamisalud-source.github.io/ami360/tatama.html';
  return '<iframe id="tatamaReg" src="' . esc_url($src) . '" title="Distribuciones Tatamá · registro de droguerías" style="width:100%;min-height:1400px;border:0;display:block" loading="lazy"></iframe>'
    . '<script>window.addEventListener("message",function(e){if(e.origin!=="https://gerenciaamisalud-source.github.io")return;var f=document.getElementById("tatamaReg");if(!f||!e.data)return;'
    . 'if(e.data.amiTatAlto)f.style.height=(e.data.amiTatAlto+20)+"px";if(e.data.amiTatArriba)f.scrollIntoView({behavior:"smooth"});});</script>';
});
