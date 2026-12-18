/* AMI SALUD 360 Nube · DICTADO (v200, 18 dic 2026)
   El micrófono de Chrome escribe «1» cuando se dice «un» o «una». Aquí se devuelve a letras cuando es artículo («un dolor», «una lesión»)
   y se deja en número cuando es una cantidad clínica (dosis, medidas, tiempos, escalas, estadios, signos vitales, fechas). */
(function () {
  const L = 'a-záéíóúüñ', sin = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const UNIDAD = /^(mg|mcg|g|gr|gramos?|miligramos?|microgramos?|kg|kilos?|ml|cc|cm|mm|m|mts?|metros?|centimetros?|milimetros?|centimetros|litros?|lt|l|ui|u|unidad(es)?|mmol|meq|ampollas?|tabletas?|capsulas?|pastillas?|comprimidos?|gotas?|cucharad(a|ita)s?|cucharadas?|sobres?|aplicacion(es)?|inhalacion(es)?|puff|parches?|frascos?|cajas?|tubos?|dosis|vez|veces|dias?|semanas?|mes|meses|anos?|horas?|h|hrs?|minutos?|min|segundos?|seg|latidos?|lpm|rpm|por|al|cada|de|del|y|o|a|en|punto|coma|con|mas|menos|sobre|entre|hasta|grados?|porciento|cruz|cruces|cigarrillos?|paquetes?|porcion(es)?|hijos?|hija|parto|aborto|cesarea|gestacion|embarazo|decimo|primer[oa]?)$/;
  const ANTES = /^(tipo|tipos|grado|estadio|estadios|nivel|fase|clase|categoria|numero|nro|escala|puntaje|puntuacion|glasgow|eva|apgar|asa|killip|nyha|child|birads|rads|gleason|gesta|g|p|c|v|paridad|gravida|para|partos?|abortos?|cesareas?|hijos?|vivos?|mortinatos?|diabetes|herpes|vih|hb|t|l|s|control|cita|dosis|ta|fc|fr|temperatura|saturacion|peso|talla|tension|punto|coma|creatinina|hemoglobina|glicemia|glucosa|tsh|t3|t4|vitamina|b|d|covid|factor|articulo|pieza|diente|dedo|nervio|par|segmento)$/;
  const MASC = /^(problema|sintoma|trauma|edema|eczema|eccema|hematoma|coma|sistema|drama|enfisema|eritema|esquema|tema|clima|dia|mapa|diagrama|.*grama|.*(c|n|t|l|m|b|p)oma|.*dema|asma|examen|.*men|planeta|poeta|delta|pijama|aneurisma|estigma|prisma|reuma|plasma|antigeno)$/;
  const FEMX = /^(tos|fiebre|piel|mano|sangre|mujer|base|noche|clase|leche|muerte|parte|serie|radiografia|imagen|orden|red|sed|sal|senal|vez|luz|cruz|nariz|cicatriz|matriz|raiz|llave|nieve|nube|fase|frase|torre|fuente|corriente|creciente|mente|gente|suerte|especie|superficie|caries|diabetes|herida|crisis|dosis|tesis|.*(cion|sion|xion|gion|tion|dad|tad|tud|itis|osis|iasis|ez|eza|umbre|algia))$/;
  const MX = /^(corazon|pulmon|dolor|mielitis)$/;
  const fem = p => { const w = sin(p); if (MASC.test(w) || MX.test(w)) return false; if (FEMX.test(w)) return true; return /a$/.test(w); };
  const AGUA = /^(agua|area|alma|aguila|arma|asa|aula|habla|hambre|acta|ala|ancla)$/;
  window.dicNum = function (t) {
    return String(t || '').replace(new RegExp('(^|[^\\d.,:/+\\-' + L + '])1\\s+(?=([' + L + ']+))', 'gi'), (m, pre, sig, pos, todo) => {
      const s = sin(sig); if (UNIDAD.test(s)) return m;
      const ant = (todo.slice(0, pos + pre.length).match(new RegExp('([' + L + '\\d]+)\\s*$', 'i')) || [])[1]; if (ant && (/\d/.test(ant) || ANTES.test(sin(ant)))) return m;
      const u = AGUA.test(s) ? 'un' : fem(sig) ? 'una' : 'un', ini = /[.!?]\s*$/.test(todo.slice(0, pos + pre.length));
      return pre + (ini ? u[0].toUpperCase() + u.slice(1) : u) + ' ';
    });
  };
  /* Corrige lo recién dictado mirando las palabras que ya estaban antes */
  window.dicSigue = function (antes, nuevo) {
    const c = String(antes || '').replace(/\s+$/, '').slice(-24), n = String(nuevo || '').trim(); if (!c) return window.dicNum(n);
    const r = window.dicNum(c + ' ' + n); return r.slice(0, c.length + 1) === c + ' ' ? r.slice(c.length + 1) : window.dicNum(n);
  };
})();
