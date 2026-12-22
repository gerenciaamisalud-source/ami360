import { createClient } from 'npm:@supabase/supabase-js@2';
// AMI SALUD 360 · Armado del RDA de Consulta Externa (IHCE · MinSalud Colombia)
// Guía: https://vulcano.ihcecol.gov.co/  (IG minsalud.fhir.co.rda v1.0.3, FHIR R4)
// Módulo puro: sin Deno/Node APIs (solo TextEncoder/btoa), para poder probarlo fuera de Supabase.

// deno-lint-ignore-file no-explicit-any
type J = Record<string, any>;

const RDA = 'https://fhir.minsalud.gov.co/rda';
const SD = `${RDA}/StructureDefinition/`;
const CS = `${RDA}/CodeSystem/`;
const NS = `${RDA}/NamingSystem/`;

export const PERFILES = {
  bundle: SD + 'BundleAmbulatoryRDA',
  composition: SD + 'CompositionAmbulatoryRDA',
  patient: SD + 'PatientRDA',
  practitioner: SD + 'PractitionerRDA',
  organization: SD + 'CareDeliveryOrganizationRDA',
  encounter: SD + 'EncounterAmbulatoryRDA',
  condition: SD + 'ConditionRDA',
  medicationRequest: SD + 'MedicationRequestRDA',
  allergy: SD + 'AllergyIntoleranceRDA',
  docref: SD + 'DocumentReferenceEPIRDA',
};

// ---------- Configuración del prestador (valores del REPS / RUT) ----------
export interface Prestador {
  nombre: string;            // razón social
  nit: string;               // sin dígito de verificación
  nitDesde: string;          // AAAA-MM-DD: fecha de expedición del NIT (Organization.identifier.period.start 1..1)
  codHabilitacion: string;   // 10 dígitos REPS, sin sede
  habilitacionDesde: string; // AAAA-MM-DD: fecha de inscripción en el REPS
  direccion: string;
  municipioDane: string;     // 5 dígitos DIVIPOLA
  municipio: string;
  deptoDane: string;         // 2 dígitos
  depto: string;
  naturaleza?: 'PRIV' | 'PUB' | 'ESE' | 'MIX';
}

export const PRESTADOR_AMI: Omit<Prestador, 'nitDesde' | 'habilitacionDesde'> = {
  nombre: 'AMI-SALUD I.P.S S.A.S',
  nit: '901164275',
  codHabilitacion: '1704202639',
  direccion: 'Carrera 4 # 6-23',
  municipioDane: '17042', municipio: 'ANSERMA',
  deptoDane: '17', depto: 'CALDAS',
  naturaleza: 'PRIV',
};

// ---------- Tablas de equivalencia ----------
const TIPOS_DOC = ['CN', 'RC', 'TI', 'CC', 'PA', 'CD', 'CE', 'SC', 'PE', 'PT', 'PPT', 'AS', 'MS', 'SI'];

// DIVIPOLA de los municipios que ofrece el 360 (mod_paciente.js). VERIFICAR contra el CodeSystem DIVIPOLA.
const DIVIPOLA: Record<string, [string, string]> = {
  'anserma': ['17042', 'ANSERMA'], 'risaralda': ['17616', 'RISARALDA'], 'san jose': ['17665', 'SAN JOSÉ'],
  'belalcazar': ['17088', 'BELALCÁZAR'], 'viterbo': ['17877', 'VITERBO'], 'riosucio': ['17614', 'RIOSUCIO'],
  'supia': ['17777', 'SUPÍA'], 'neira': ['17486', 'NEIRA'], 'filadelfia': ['17272', 'FILADELFIA'],
  'manizales': ['17001', 'MANIZALES'], 'guatica': ['66318', 'GUÁTICA'], 'quinchia': ['66594', 'QUINCHÍA'],
  'belen de umbria': ['66088', 'BELÉN DE UMBRÍA'], 'mistrato': ['66456', 'MISTRATÓ'], 'apia': ['66045', 'APÍA'],
  'la virginia': ['66400', 'LA VIRGINIA'], 'pereira': ['66001', 'PEREIRA'],
};

const PAISES: Record<string, string> = { '170': 'Colombia', '862': 'Venezuela', '218': 'Ecuador', '604': 'Perú', '840': 'Estados Unidos', '724': 'España' };

// Vía de administración (360 → CodeSystem VAD)
const VAD: Record<string, [string, string]> = {
  oral: ['048', 'ORAL'], topica: ['061', 'TOPICA'], oftalmica: ['047', 'OFTALMICA'], otica: ['001', 'AURICULAR (OTICA)'],
  nasal: ['045', 'NASAL'], inhalada: ['055', 'INHALATORIA'], vaginal: ['067', 'VAGINAL'], rectal: ['054', 'RECTAL'],
  sublingual: ['060', 'SUBLINGUAL'], intramuscular: ['030', 'INTRAMUSCULAR'], intravenosa: ['042', 'INTRAVENOSA'],
  subcutanea: ['058', 'SUBCUTANEA'], transdermica: ['062', 'TRANSDERMICA'],
};

const CAUSA_EXT: Record<string, string> = {
  '21': 'ACCIDENTE DE TRABAJO', '22': 'ACCIDENTE EN EL HOGAR', '23': 'ACCIDENTE DE TRANSITO DE ORIGEN COMUN', '24': 'ACCIDENTE DE TRANSITO DE ORIGEN LABORAL',
  '25': 'ACCIDENTE EN EL ENTORNO EDUCATIVO', '26': 'OTRO TIPO DE ACCIDENTE', '27': 'EVENTO CATASTROFICO DE ORIGEN NATURAL', '28': 'LESION POR AGRESION',
  '29': 'LESION AUTO INFLIGIDA', '30': 'SOSPECHA DE VIOLENCIA FISICA', '31': 'SOSPECHA DE VIOLENCIA PSICOLOGICA', '32': 'SOSPECHA DE VIOLENCIA SEXUAL',
  '33': 'SOSPECHA DE NEGLIGENCIA Y ABANDONO', '37': 'EVENTO ADVERSO EN SALUD', '38': 'ENFERMEDAD GENERAL', '39': 'ENFERMEDAD LABORAL',
  '40': 'PROMOCION Y MANTENIMIENTO DE LA SALUD - INTERVENCIONES INDIVIDUALES', '42': 'ATENCION DE POBLACION MATERNO PERINATAL', '44': 'OTROS EVENTOS CATASTROFICOS',
};
const FINALIDAD: Record<string, string> = {
  '11': 'VALORACION INTEGRAL PARA LA PROMOCION Y MANTENIMIENTO', '12': 'DETECCION TEMPRANA DE ENFERMEDAD GENERAL', '13': 'DETECCION TEMPRANA DE ENFERMEDAD LABORAL',
  '14': 'PROTECCION ESPECIFICA', '15': 'DIAGNOSTICO', '16': 'TRATAMIENTO', '17': 'REHABILITACION', '18': 'PALIACION',
  '19': 'PLANIFICACION FAMILIAR Y ANTICONCEPCION', '43': 'MODIFICACION DE LA ESTETICA CORPORAL FINES ESTETICOS', '44': 'OTRA',
};
const TIPO_DX: Record<string, string> = { '01': 'Impresión Diagnóstica', '02': 'Confirmado Nuevo', '03': 'Confirmado Repetido' };

// Especialidad → [CUPS primera vez, CUPS control, RETHUS código, RETHUS display]
const ESPECIALIDAD: [RegExp, string, string, string, string][] = [
  [/psico/i, '890208', '890308', 'P11', 'Psicología'],
  [/otorrino/i, '890282', '890382', 'Q08', 'Otorrinolaringología'],
  [/urolog/i, '890202', '890302', 'Q09', 'Urología'],
  [/dermat/i, '890202', '890302', 'M03', 'Dermatología'],
  [/gineco/i, '890202', '890302', 'Q04', 'Ginecología y Obstetricia'],
  [/general|medicina$|^medic/i, '890201', '890301', 'P07', 'Medicina'],
];
const CUPS_TXT: Record<string, string> = {
  '890201': 'CONSULTA DE PRIMERA VEZ POR MEDICINA GENERAL', '890301': 'CONSULTA DE CONTROL O DE SEGUIMIENTO POR MEDICINA GENERAL',
  '890202': 'CONSULTA DE PRIMERA VEZ POR OTRAS ESPECIALIDADES MEDICAS', '890302': 'CONSULTA DE CONTROL O DE SEGUIMIENTO POR OTRAS ESPECIALIDADES MEDICAS',
  '890208': 'CONSULTA DE PRIMERA VEZ POR PSICOLOGIA', '890308': 'CONSULTA DE CONTROL O DE SEGUIMIENTO POR PSICOLOGIA',
  '890282': 'CONSULTA DE PRIMERA VEZ POR ESPECIALISTA EN OTORRINOLARINGOLOGIA', '890382': 'CONSULTA DE CONTROL O DE SEGUIMIENTO POR ESPECIALISTA EN OTORRINOLARINGOLOGIA',
};

// ---------- Utilidades ----------
const sinTildes = (s: string) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const limpio = (s: any) => (s == null ? '' : String(s)).replace(/\s+/g, ' ').trim();
const esc = (s: any) => limpio(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const div = (html: string) => ({ status: 'generated', div: `<div xmlns="http://www.w3.org/1999/xhtml">${html}</div>` });
const ref = (id: string) => ({ reference: '#' + id });
const NIL = { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/list-empty-reason', code: 'nilknown', display: 'Nil Known' }] };
const vacioTxt = (s: string) => !limpio(s) || /^(niega|no refiere|no|ninguno|ninguna|n\/a|na|sin dato|no aplica|negativo|-+)\.?$/i.test(limpio(s));

/** Fecha/hora ISO → dateTime FHIR en hora de Colombia (-05:00), con segundos. */
export function fechaCO(v: string | Date): string {
  const d = v instanceof Date ? v : new Date(v);
  if (isNaN(d.getTime())) throw new Error('Fecha inválida: ' + v);
  const co = new Date(d.getTime() - 5 * 3600 * 1000);
  return co.toISOString().slice(0, 19) + '-05:00';
}
function citaInicio(cita: J | null): string | null {
  if (!cita?.fecha) return null;
  const h = limpio(cita.hora || '').match(/^(\d{1,2}):(\d{2})/);
  const hh = h ? h[1].padStart(2, '0') + ':' + h[2] : '00:00';
  return `${cita.fecha}T${hh}:00-05:00`;
}

/** Separa un nombre completo "NOMBRE1 NOMBRE2 APELLIDO1 APELLIDO2" (heurística para el profesional). */
export function partirNombre(n: string): { given: string[]; ap1: string; ap2?: string } {
  const t = limpio(n).replace(/^(dr|dra|doctor|doctora|psic|lic)\.?\s+/i, '').split(' ').filter(Boolean);
  if (t.length >= 4) return { given: t.slice(0, t.length - 2), ap1: t[t.length - 2], ap2: t[t.length - 1] };
  if (t.length === 3) return { given: [t[0]], ap1: t[1], ap2: t[2] };
  if (t.length === 2) return { given: [t[0]], ap1: t[1] };
  return { given: t, ap1: t[0] || '' };
}

function municipioDe(m: string): [string, string] | null {
  const s = limpio(m);
  const cod = s.match(/^\d{5}$/);
  if (cod) return [s, s];
  const clave = sinTildes(s.split(',')[0]);
  return DIVIPOLA[clave] || null;
}

function especialidadDe(esp: string) {
  for (const [re, c1, c2, rc, rd] of ESPECIALIDAD) if (re.test(esp || '')) return { c1, c2, rc, rd, conocida: true };
  return { c1: '890202', c2: '890302', rc: 'P07', rd: 'Medicina', conocida: false };
}

function tipoDx(estado: string): string {
  const s = sinTildes(estado);
  if (/repetid/.test(s)) return '03';
  if (/confirm/.test(s)) return '02';
  return '01';
}

function parseDuracion(t: string): { n: number; u: 'd' | 'wk' | 'mo' | 'h'; mt: [string, string] } | null {
  const m = sinTildes(t).match(/(\d+(?:[.,]\d+)?)\s*(dia|semana|mes|hora)/);
  if (!m) return null;
  const n = parseFloat(m[1].replace(',', '.'));
  if (m[2] === 'dia') return { n, u: 'd', mt: ['3', 'Día'] };
  if (m[2] === 'semana') return { n, u: 'wk', mt: ['4', 'Semanas'] };
  if (m[2] === 'mes') return { n, u: 'mo', mt: ['5', 'Mes'] };
  return { n, u: 'h', mt: ['2', 'Horas'] };
}
function parseFrecuencia(t: string): J | null {
  const s = sinTildes(t);
  let m = s.match(/cada\s+(\d+)\s*hora/); if (m) return { frequency: 1, period: +m[1], periodUnit: 'h' };
  m = s.match(/(\d+)\s*veces?\s*al\s*dia/); if (m) return { frequency: +m[1], period: 1, periodUnit: 'd' };
  if (/cada\s+(noche|manana|dia)|una vez al dia|diari/.test(s)) return { frequency: 1, period: 1, periodUnit: 'd' };
  m = s.match(/cada\s+(\d+)\s*dia/); if (m) return { frequency: 1, period: +m[1], periodUnit: 'd' };
  return null;
}

// ---------- PDF mínimo (epicrisis/resumen de la atención) ----------
function pdfTexto(s: string): string {
  let o = '';
  for (const ch of s) {
    const c = ch.codePointAt(0)!;
    if (ch === '(' || ch === ')' || ch === '\\') o += '\\' + ch;
    else if (c < 32) o += ' ';
    else if (c < 127) o += ch;
    else if (c < 256) o += '\\' + c.toString(8).padStart(3, '0'); // WinAnsi ≈ Latin-1 para tildes y ñ
    else o += '?';
  }
  return o;
}
function partirLineas(texto: string, ancho = 92): string[] {
  const out: string[] = [];
  for (const par of texto.split('\n')) {
    let l = '';
    for (let w of par.split(' ')) {
      while (w.length > ancho) { if (l) { out.push(l); l = ''; } out.push(w.slice(0, ancho)); w = w.slice(ancho); }
      if ((l + ' ' + w).trim().length > ancho) { if (l) out.push(l); l = w; } else l = (l + ' ' + w).trim();
    }
    out.push(l);
  }
  return out;
}
export function generarPdf(lineas: string[]): Uint8Array {
  const porPag = 58, pags: string[][] = [];
  for (let i = 0; i < lineas.length; i += porPag) pags.push(lineas.slice(i, i + porPag));
  if (!pags.length) pags.push(['']);
  const objs: string[] = [];
  const nPag = pags.length, fontId = 3 + nPag * 2;
  objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  const kids = pags.map((_, i) => `${3 + i * 2} 0 R`).join(' ');
  objs[2] = `<< /Type /Pages /Kids [${kids}] /Count ${nPag} >>`;
  pags.forEach((ls, i) => {
    const cuerpo = 'BT /F1 9 Tf 12 TL 50 800 Td ' + ls.map((l) => `(${pdfTexto(l)}) '`).join(' ') + ' ET';
    objs[3 + i * 2] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${4 + i * 2} 0 R >>`;
    objs[4 + i * 2] = `<< /Length ${cuerpo.length} >>\nstream\n${cuerpo}\nendstream`;
  });
  objs[fontId] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  let pdf = '%PDF-1.4\n';
  const off: number[] = [];
  for (let i = 1; i < objs.length; i++) { off[i] = pdf.length; pdf += `${i} 0 obj\n${objs[i]}\nendobj\n`; }
  const xref = pdf.length;
  pdf += `xref\n0 ${objs.length}\n0000000000 65535 f \n` + off.slice(1).map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  pdf += `trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  const b = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) b[i] = pdf.charCodeAt(i) & 0xff; // todo el contenido ya es ASCII
  return b;
}
function b64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

// ---------- Entrada ----------
export interface Entrada {
  historia: J;        // fila ami360.historias
  paciente: J | null; // fila ami360.pacientes
  profesional: J | null; // fila ami360.personal
  cita: J | null;     // fila ami360.citas
  prestador: Prestador;
  opciones?: { medsSinDci?: 'OMITIR' | 'INCLUIR'; ahora?: Date };
}
export interface Resultado { bundle: J | null; faltan: string[]; advertencias: string[] }

/** Valida y arma el Bundle RDA Consulta. Si `faltan` no está vacío, bundle = null. */
export function armarRdaConsulta(e: Entrada): Resultado {
  const faltan: string[] = [], adv: string[] = [];
  const h = e.historia || {}, p = e.paciente || {}, pr = e.profesional || {}, org = e.prestador;
  const c: J = (typeof h.contenido === 'string' ? JSON.parse(h.contenido) : h.contenido) || {};
  const ahora = e.opciones?.ahora || new Date();

  // --- Validación de datos obligatorios ---
  if (!e.paciente) faltan.push('paciente: no existe en ami360.pacientes con documento ' + (h.documento || '?'));
  const tipoDoc = limpio(p.tipo_doc).toUpperCase();
  if (!tipoDoc) faltan.push('paciente.tipo_doc'); else if (!TIPOS_DOC.includes(tipoDoc)) faltan.push(`paciente.tipo_doc '${tipoDoc}' no está en ColombianPersonIdentifier`);
  const doc = limpio(p.documento || h.documento).replace(/[.\s]/g, '');
  if (!doc) faltan.push('paciente.documento');
  if (!limpio(p.apellido1)) faltan.push('paciente.apellido1');
  if (!limpio(p.nombre1)) faltan.push('paciente.nombre1');
  const sexo = limpio(p.sexo).toUpperCase().charAt(0);
  if (!sexo) faltan.push('paciente.sexo'); else if (!'MFHI'.includes(sexo)) faltan.push(`paciente.sexo '${p.sexo}' no reconocido (H/M/I)`);
  if (!/^\d{4}-\d{2}-\d{2}/.test(limpio(p.fecha_nac))) faltan.push('paciente.fecha_nac (AAAA-MM-DD)');
  const cedProf = limpio(h.profesional_cedula).replace(/[.\s]/g, '');
  if (!cedProf) faltan.push('historias.profesional_cedula (cédula del profesional)');
  const nomProf = limpio(pr.nombre || h.profesional);
  if (!nomProf) faltan.push('nombre del profesional');
  if (!limpio(h.registro_profesional || pr.registro_profesional)) faltan.push('registro profesional (RETHUS) del profesional');
  if (!h.firmada_en) faltan.push('historias.firmada_en');
  const dxs: J[] = (Array.isArray(c.diagnosticos) ? c.diagnosticos : []).filter((d: J) => /^[A-Z]\d{2,3}[A-Z0-9]?$/i.test(limpio(d.cie10).replace('.', '')));
  if (!dxs.length) faltan.push('contenido.diagnosticos: al menos un diagnóstico CIE-10 (sección de diagnósticos es 1..*)');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(org.nitDesde || '')) faltan.push('config IHCE_ORG_NIT_DESDE (fecha del NIT, AAAA-MM-DD)');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(org.habilitacionDesde || '')) faltan.push('config IHCE_ORG_REPS_DESDE (fecha de inscripción REPS, AAAA-MM-DD)');
  if (faltan.length) return { bundle: null, faltan, advertencias: adv };

  // --- IDs locales (Manual de operaciones IHCE §5.3) ---
  const idPac = `${tipoDoc}-${doc}`;
  const idProf = `CC-${cedProf}`;
  const idOrg = org.codHabilitacion;
  const idEnc = 'Encounter-0', idComp = 'Composition-0', idDoc = 'DocumentReference-0';
  const fin = fechaCO(h.firmada_en);
  let ini = citaInicio(e.cita) || fechaCO(h.creado || h.firmada_en);
  if (new Date(ini) > new Date(fin)) ini = fechaCO(h.creado || h.firmada_en);
  if (new Date(ini) > new Date(fin)) ini = fin;

  // --- Patient ---
  const mun = municipioDe(p.municipio || '');
  if (!mun) adv.push(`municipio del paciente '${p.municipio || ''}' sin código DIVIPOLA; se envía solo el texto`);
  const pais = limpio(p.pais_origen) || '170';
  // OJO: el 360 guarda la zona con códigos RIPS (01 = Rural, 02 = Urbana); el IHCE usa 01 = Urbana, 02 = Rural.
  const z = limpio(p.zona);
  const zona = z === '01' || /rural/i.test(z) ? ['02', 'Rural'] : z === '02' || /urban/i.test(z) ? ['01', 'Urbana'] : null;
  if (!zona) adv.push('paciente.zona vacía: se envía Urbana por defecto');
  const etnia = limpio(p.etnia) || '99';
  if (!p.etnia) adv.push('paciente.etnia no existe en el 360: se envía 99 (Ninguna de las anteriores)');
  const disc = limpio(p.discapacidad) || '08';
  if (!p.discapacidad) adv.push('paciente.discapacidad no existe en el 360: se envía 08 (Sin discapacidad)');
  const ap1 = limpio(p.apellido1).toUpperCase(), ap2 = limpio(p.apellido2).toUpperCase();
  // En el 360: M = Mujer, H = Hombre, I = Indeterminado (mod_paciente.js)
  const sexoMap: Record<string, [string, string, string]> = { H: ['male', '01', 'Hombre'], M: ['female', '02', 'Mujer'], F: ['female', '02', 'Mujer'], I: ['other', '03', 'Indeterminado o Intersexual'] };
  const sx = sexoMap[sexo];
  const familyExt: J[] = [{ url: SD + 'ExtensionFathersFamilyName', valueString: ap1 }];
  if (ap2) familyExt.push({ url: SD + 'ExtensionMothersFamilyName', valueString: ap2 });
  const patient: J = {
    resourceType: 'Patient', id: idPac, meta: { profile: [PERFILES.patient] },
    extension: [
      { url: SD + 'ExtensionBiologicalGender', valueCoding: { system: CS + 'ColombianGenderGroup', code: sx[1], display: sx[2] } },
      { url: SD + 'ExtensionPatientNationality', valueCoding: { system: CS + 'ISO31661', code: pais, display: PAISES[pais] || pais } },
      { url: SD + 'ExtensionPatientEthnicity', valueCoding: { system: CS + 'ColombianEthnicGroup', code: etnia } },
      { url: SD + 'ExtensionPatientDisability', valueCoding: { system: CS + 'ColombianDisabilityClassification', code: disc } },
    ],
    identifier: [{
      use: 'official',
      type: { coding: [
        { system: 'http://terminology.hl7.org/CodeSystem/v2-0203', code: 'PN', display: 'Person number' },
        { system: CS + 'ColombianPersonIdentifier', code: tipoDoc },
      ] },
      system: NS + 'RNEC', value: doc,
    }],
    active: true,
    name: [{
      use: 'official',
      family: [ap1, ap2].filter(Boolean).join(' '),
      _family: { extension: familyExt },
      given: [limpio(p.nombre1), limpio(p.nombre2)].filter(Boolean).map((x) => x.toUpperCase()),
    }],
    gender: sx[0],
    birthDate: limpio(p.fecha_nac).slice(0, 10),
    address: [{
      extension: [{ url: SD + 'ExtensionResidenceZone', valueCoding: { system: CS + 'ColombianResidenceZone', code: (zona || ['01', 'Urbana'])[0], display: (zona || ['01', 'Urbana'])[1] } }],
      use: 'home', type: 'physical',
      ...(limpio(p.direccion) ? { line: [limpio(p.direccion)] } : {}),
      city: mun ? mun[1] : (limpio(p.municipio).split(',')[0] || 'SIN DATO'),
      ...(mun ? { _city: { extension: [{ url: SD + 'ExtensionDivipolaMunicipality', valueCoding: { system: CS + 'DIVIPOLA', code: mun[0] } }] } } : {}),
      country: 'Colombia',
      _country: { extension: [{ url: SD + 'ExtensionCountryCode', valueCoding: { system: CS + 'ISO31661', code: '170', display: 'Colombia' } }] },
    }],
  };
  // ethnicity code display
  const ETN: Record<string, string> = { '1': 'Indigena', '2': 'ROM (Gitano)', '3': 'Raizal (Archipielago San Andrés y Providencia)', '4': 'Palenquero de San Basilio', '5': 'Negro(a) o mulato(a) o afrocolombiano(a) o afrodescendiente', '6': 'Otras etnias', '99': 'Ninguna de las anteriores' };
  const DIS: Record<string, string> = { '01': 'Discapacidad física', '02': 'Discapacidad visual', '03': 'Discapacidad auditiva', '04': 'Discapacidad intelectual', '05': 'Discapacidad sicosocial', '06': 'Sordoceguera', '07': 'Discapacidad múltiple', '08': 'Sin discapacidad' };
  if (ETN[etnia]) patient.extension[2].valueCoding.display = ETN[etnia];
  if (DIS[disc]) patient.extension[3].valueCoding.display = DIS[disc];
  patient.text = div(`${esc(tipoDoc)} ${esc(doc)} · ${esc([p.nombre1, p.nombre2, ap1, ap2].filter(Boolean).join(' '))}`);

  // --- Practitioner ---
  const esp = especialidadDe(h.especialidad || pr.especialidad || '');
  if (!esp.conocida) adv.push(`especialidad '${h.especialidad || ''}' sin equivalencia RETHUS/CUPS propia: se usa ${esp.rd}/890202`);
  const np = partirNombre(nomProf);
  const pExt: J[] = [{ url: SD + 'ExtensionFathersFamilyName', valueString: np.ap1.toUpperCase() }];
  if (np.ap2) pExt.push({ url: SD + 'ExtensionMothersFamilyName', valueString: np.ap2.toUpperCase() });
  const practitioner: J = {
    resourceType: 'Practitioner', id: idProf, meta: { profile: [PERFILES.practitioner] },
    text: div(`${esc(nomProf)} · ${esc(esp.rd)}`),
    identifier: [{
      id: 'NationalPersonIdentifier-0', use: 'official',
      type: { coding: [
        { system: 'http://terminology.hl7.org/CodeSystem/v2-0203', code: 'PN', display: 'Person number' },
        { system: CS + 'ColombianPersonIdentifier', code: 'CC' },
      ] },
      system: NS + 'RNEC', value: cedProf,
    }],
    active: true,
    name: [{ use: 'official', family: [np.ap1, np.ap2].filter(Boolean).join(' ').toUpperCase(), _family: { extension: pExt }, given: np.given.map((g) => g.toUpperCase()) }],
    qualification: [{
      identifier: [{ use: 'official', system: NS + 'RETHUS', value: limpio(h.registro_profesional || pr.registro_profesional) }],
      code: { coding: [{ system: CS + 'RETHUSqualification', code: esp.rc, display: esp.rd }] },
    }],
  };
  adv.push('nombre del profesional partido automáticamente en nombres/apellidos: ' + JSON.stringify(np));

  // --- Organization (IPS) ---
  const organization: J = {
    resourceType: 'Organization', id: idOrg, meta: { profile: [PERFILES.organization] },
    text: div(`${esc(org.nombre)} · NIT ${esc(org.nit)} · REPS ${esc(org.codHabilitacion)}`),
    identifier: [
      { use: 'official', type: { coding: [
          { system: CS + 'ColombianOrganizationIdentifiers', code: 'NIT', display: 'Número de Identificación Tributaria' },
          { system: 'http://terminology.hl7.org/CodeSystem/v2-0203', code: 'TAX' }] },
        system: NS + 'DIAN', value: org.nit, period: { start: org.nitDesde }, assigner: { display: 'DIAN' } },
      { use: 'official', type: { coding: [
          { system: CS + 'ColombianOrganizationIdentifiers', code: 'CodigoPrestador', display: 'Código de habilitación de prestador de servicios de salud' },
          { system: 'http://terminology.hl7.org/CodeSystem/v2-0203', code: 'PRN' }] },
        system: NS + 'REPS', value: org.codHabilitacion, period: { start: org.habilitacionDesde } },
    ],
    active: true,
    type: [
      { coding: [{ system: CS + 'ColombianProviderClass', code: 'IPS' }] },
      { coding: [{ system: CS + 'ColombianLegalNatureType', code: org.naturaleza || 'PRIV' }] },
    ],
    name: org.nombre,
    address: [{
      use: 'work', type: 'physical', text: `${org.direccion}, ${org.municipio}, ${org.depto}`, line: [org.direccion],
      city: org.municipio, _city: { extension: [{ url: SD + 'ExtensionDivipolaMunicipality', valueCoding: { system: CS + 'DIVIPOLA', code: org.municipioDane } }] },
      state: org.depto, _state: { extension: [{ url: SD + 'ExtensionDivipolaDepartment', valueCoding: { system: CS + 'DIVIPOLA', code: org.deptoDane } }] },
      country: 'CO',
    }],
  };

  // --- Condition (diagnósticos) ---
  let principal = dxs.findIndex((d) => /principal/i.test(d.tipo || ''));
  if (principal < 0) { principal = 0; adv.push('ningún diagnóstico marcado como principal: se toma el primero'); }
  const orden = [dxs[principal], ...dxs.filter((_, i) => i !== principal)];
  const conditions: J[] = orden.map((d, i) => {
    const cod = limpio(d.cie10).replace('.', '').toUpperCase();
    const imp = tipoDx(d.estado || '') === '01';
    return {
      resourceType: 'Condition', id: `Condition-${i}`, meta: { profile: [PERFILES.condition] },
      text: div(`${esc(cod)} ${esc(d.descripcion)} (${i === 0 ? 'principal' : 'relacionado'})`),
      clinicalStatus: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/condition-clinical', code: 'active', display: 'Active' }] },
      ...(imp ? {} : { verificationStatus: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/condition-ver-status', code: 'confirmed', display: 'Confirmed' }] } }),
      code: { coding: [{ system: 'http://hl7.org/fhir/sid/icd-10', code: cod, display: limpio(d.descripcion) || undefined }], text: limpio(d.descripcion) || cod },
      subject: ref(idPac),
    };
  });
  if (conditions.length > 4) adv.push(`hay ${conditions.length} diagnósticos; el Encounter solo admite 4 (1 principal + 3 relacionados); todos van en la sección de diagnósticos`);

  // --- Encounter ---
  const rips = c.rips || {};
  const primeraVez = !/control/i.test(rips.tipo || '');
  const cups = limpio(rips.cups) || (primeraVez ? esp.c1 : esp.c2);
  const causa = limpio(rips.causa) || '38';
  if (!rips.causa) adv.push('contenido.rips.causa vacío: se envía 38 (ENFERMEDAD GENERAL)');
  const finalidad = limpio(rips.finalidad) || '15';
  if (!rips.finalidad) adv.push('contenido.rips.finalidad vacía: se usa 15 (DIAGNOSTICO) en las fórmulas');
  const encounter: J = {
    resourceType: 'Encounter', id: idEnc, meta: { profile: [PERFILES.encounter] },
    text: div(`Consulta ${esc(h.especialidad)} · ${esc(ini)} a ${esc(fin)}`),
    identifier: [{ id: 'EncounterIdentifier', use: 'usual', system: NS + 'Encounters', value: `${org.codHabilitacion}-HC-${h.id}` }],
    status: 'finished',
    class: { system: 'http://terminology.hl7.org/CodeSystem/v3-ActCode', code: 'AMB', display: 'ambulatory' },
    type: [
      { coding: [{ system: CS + 'ColombianTechModality', code: '01', display: 'Intramural' }] },
      { coding: [{ system: CS + 'GrupoServicios', code: '01', display: 'Consulta externa' }] },
      { coding: [{ system: CS + 'EntornoAtencion', code: '05', display: 'Institucional' }] },
    ],
    serviceType: { coding: [{ system: CS + 'CUPS', code: cups, display: CUPS_TXT[cups] }] },
    subject: ref(idPac),
    participant: [{
      type: [{ coding: [{ system: 'http://terminology.hl7.org/CodeSystem/v3-ParticipationType', code: 'ATND', display: 'attender' }] }],
      individual: ref(idProf),
    }],
    period: { start: ini, end: fin },
    reasonCode: [{ coding: [{ system: CS + 'RIPSCausaExternaVersion2', code: causa, display: CAUSA_EXT[causa] }] }],
    diagnosis: conditions.slice(0, 4).map((cd, i) => {
      const d = orden[i];
      const dx: J = {
        condition: ref(cd.id),
        use: { coding: [i === 0
          ? { system: CS + 'ColombianDiagnosisRole', code: '8319008', display: 'diagnóstico primario' }
          : { system: CS + 'ColombianDiagnosisRole', code: '398192003', display: 'comorbilidades' }] },
        rank: i + 1,
      };
      if (i === 0) { const t = tipoDx(d.estado || ''); dx.extension = [{ url: SD + 'ExtensionDiagnosisType', valueCoding: { system: CS + 'RIPSTipoDiagnosticoPrincipalVersion2', code: t, display: TIPO_DX[t] } }]; }
      return dx;
    }),
    serviceProvider: ref(idOrg),
  };
  if (!CUPS_TXT[cups]) delete encounter.serviceType.coding[0].display;

  // --- MedicationRequest (fórmula) ---
  const formula: J[] = Array.isArray(c.formula) ? c.formula : [];
  const meds: J[] = [], medsTexto: string[] = [];
  formula.forEach((f) => {
    const nombre = limpio(f.medicamento);
    if (!nombre) return;
    const linea = [nombre, f.dosis, f.via, f.frecuencia, f.duracion, f.cantidad ? 'Cant: ' + f.cantidad : '', f.posologia].map(limpio).filter(Boolean).join(' · ');
    medsTexto.push(linea);
    const dci = limpio(f.dci || f.codigo_dci);
    const via = VAD[sinTildes(f.via || '')];
    const dur = parseDuracion(f.duracion || '');
    if (!dci && e.opciones?.medsSinDci !== 'INCLUIR') { adv.push(`medicamento '${nombre}' sin código DCI (MipresINN): no se envía como MedicationRequest, queda en el texto de la sección`); return; }
    if (!via) adv.push(`vía '${f.via}' de '${nombre}' sin código VAD`);
    if (!dur) adv.push(`duración '${f.duracion}' de '${nombre}' no interpretable`);
    const rep: J = { ...(parseFrecuencia(f.frecuencia || '') || {}) };
    if (dur) { rep.duration = dur.n; rep.durationUnit = dur.u; }
    const mr: J = {
      resourceType: 'MedicationRequest', id: `MedicationRequest-${meds.length}`, meta: { profile: [PERFILES.medicationRequest] },
      text: div(esc(linea)),
      status: 'active', intent: 'order',
      category: [{ coding: [{ system: CS + 'ColombianHealthTechnologyCategory', code: '02', display: 'Medicamento con registro sanitario' }] }],
      reportedBoolean: false,
      medicationCodeableConcept: { coding: dci ? [{ system: CS + 'MipresINN', code: dci }] : [], text: nombre },
      subject: ref(idPac), encounter: ref(idEnc), authoredOn: fin, requester: ref(idProf),
      reasonCode: [{ coding: [{ system: CS + 'RIPSFinalidadConsultaVersion2', code: finalidad, display: FINALIDAD[finalidad] }] }],
      // groupIdentifier: system POR CONFIRMAR con MinSalud (la guía lo exige pero no fija el NamingSystem)
      groupIdentifier: { system: `urn:ami360:formula:${org.codHabilitacion}`, value: `HC-${h.id}` },
      dosageInstruction: [{
        text: limpio(f.posologia) || linea,
        timing: { repeat: rep, ...(dur ? { code: { coding: [{ system: CS + 'MedicationTime', code: dur.mt[0], display: dur.mt[1] }] } } : {}) },
        ...(via ? { route: { coding: [{ system: CS + 'VAD', code: via[0], display: via[1] }] } } : {}),
      }],
      ...(limpio(f.cantidad) && !isNaN(parseFloat(f.cantidad)) ? { dispenseRequest: { extension: [{ url: SD + 'ExtensionMedicationDispenseQuantity', valueQuantity: { value: parseFloat(f.cantidad) } }] } } : {}),
    };
    if (!dci) delete mr.medicationCodeableConcept.coding;
    meds.push(mr);
  });

  // --- AllergyIntolerance ---
  const alerg = limpio(c.antecedentes?.alergicos);
  const allergies: J[] = [];
  if (!vacioTxt(alerg)) {
    const tipo = /alimento|comida|mariscos|leche|huevo|mani/i.test(alerg) ? ['02', 'Alimento'] : /picadura|abeja|insecto/i.test(alerg) ? ['05', 'Picadura de insectos'] : /cina|ina\b|farmac|medic|aine|sulfa|penicil|amoxi|dipirona|ibupro|aspirin|asa\b/i.test(alerg) ? ['01', 'Medicamento'] : ['06', 'Otra'];
    allergies.push({
      resourceType: 'AllergyIntolerance', id: 'AllergyIntolerance-0', meta: { profile: [PERFILES.allergy] },
      text: div(esc(alerg)),
      clinicalStatus: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/allergyintolerance-clinical', code: 'active', display: 'Active' }] },
      verificationStatus: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/allergyintolerance-verification', code: 'confirmed', display: 'Confirmed' }] },
      code: { coding: [{ system: CS + 'TipoAlergia', code: tipo[0], display: tipo[1] }], text: alerg },
      patient: ref(idPac), encounter: ref(idEnc),
    });
  }

  // --- DocumentReference (PDF de soporte; sección obligatoria 1..1) ---
  const L: string[] = [];
  const add = (t: string, v: any) => { const s = limpio(v); if (s) L.push(...partirLineas(`${t}: ${s}`)); };
  L.push(org.nombre + ' · NIT ' + org.nit + ' · Cód. habilitación ' + org.codHabilitacion, 'RESUMEN DE LA ATENCIÓN - CONSULTA EXTERNA (soporte RDA)', '');
  add('Paciente', `${tipoDoc} ${doc} · ${[p.nombre1, p.nombre2, ap1, ap2].filter(Boolean).join(' ')} · Nac. ${patient.birthDate} · Sexo ${sx[2]}`);
  add('Atención', `${h.especialidad || ''} · ${ini} a ${fin} · Historia ${h.id}`);
  add('Profesional', `${nomProf} · CC ${cedProf} · Registro ${limpio(h.registro_profesional || pr.registro_profesional)}`);
  L.push('');
  add('Motivo de consulta', c.motivo); add('Análisis', c.analisis); add('Plan', c.plan); add('Control', c.control); add('Incapacidad', c.incapacidad);
  orden.forEach((d, i) => add(i === 0 ? 'Diagnóstico principal' : 'Diagnóstico relacionado', `${limpio(d.cie10).toUpperCase()} ${d.descripcion || ''} (${TIPO_DX[tipoDx(d.estado || '')]})`));
  medsTexto.forEach((m, i) => add(`Fórmula ${i + 1}`, m));
  (Array.isArray(c.ordenes) ? c.ordenes : []).forEach((o: J, i: number) => add(`Orden ${i + 1}`, [o.codigo || o.cups, o.nombre || o.examen || o.descripcion].filter(Boolean).join(' ')));
  L.push('', ...partirLineas(`Firmado electrónicamente el ${fin} · huella SHA-256 ${limpio(h.huella) || 'N/D'}`), );
  const pdf = generarPdf(L);
  const docref: J = {
    resourceType: 'DocumentReference', id: idDoc, meta: { profile: [PERFILES.docref] },
    text: div('Resumen de la atención en PDF'),
    masterIdentifier: { system: NS + 'EPI', value: `${org.codHabilitacion}-HC-${h.id}` },
    status: 'current',
    type: { coding: [
      { system: 'http://loinc.org', code: '18842-5', display: 'Discharge summary' },
      { system: CS + 'ColombianDocumentTypes', code: 'EPI', display: 'Epicrisis' }] },
    category: [{ coding: [{ system: 'http://loinc.org', code: '55108-5', display: 'Clinical presentation Document' }] }],
    subject: ref(idPac),
    date: fin,
    author: [ref(idProf)],
    custodian: { reference: 'Organization/MinSalud' },
    description: 'Epicrisis del encuentro de atención en salud - RDA',
    securityLabel: [{ coding: [{ system: 'http://terminology.hl7.org/CodeSystem/v3-Confidentiality', code: 'R', display: 'restricted' }] }],
    content: [{
      attachment: { data: b64(pdf), title: `Atencion_HC_${h.id}.pdf`, creation: fin },
      format: { system: 'urn:ietf:bcp:13', code: 'application/pdf', display: 'PDF' },
    }],
    context: { encounter: [ref(idEnc)] },
  };

  // --- Composition ---
  const sec = (code: string, display: string, title: string, entries: J[], texto?: string): J => {
    const s: J = { title, code: { coding: [{ system: 'http://loinc.org', code, display }] } };
    if (entries.length) {
      s.text = div(texto ? esc(texto) : entries.map((x) => x.text?.div?.replace(/^<div[^>]*>|<\/div>$/g, '') || '').join('<br/>'));
      s.entry = entries.map((x) => ref(x.id));
    } else {
      s.text = div(texto ? esc(texto) : 'Sin información');
      s.emptyReason = NIL;
    }
    return s;
  };
  const ordenesTxt = (Array.isArray(c.ordenes) ? c.ordenes : []).map((o: J) => [o.codigo || o.cups, o.nombre || o.examen || o.descripcion].map(limpio).filter(Boolean).join(' ')).filter(Boolean);
  if (ordenesTxt.length) adv.push('órdenes de servicio enviadas solo como texto (ServiceRequestRDA aún no implementado)');
  if (limpio(c.incapacidad) && !vacioTxt(c.incapacidad)) adv.push('incapacidad enviada solo como texto (AttendanceAllowanceRDA / SIPE aún no implementado)');
  const composition: J = {
    resourceType: 'Composition', id: idComp, meta: { profile: [PERFILES.composition] },
    text: div(`RDA Consulta · ${esc(h.especialidad)} · ${esc(fin)}`),
    status: 'final',
    type: { coding: [{ system: 'http://loinc.org', code: '51845-6', display: 'Outpatient Consult note' }] },
    subject: ref(idPac),
    encounter: ref(idEnc),
    date: fin,
    author: [ref(idProf)],
    title: 'RDA Consulta',
    confidentiality: 'N',
    attester: [{ mode: 'legal', time: fin, party: ref(idProf) }],
    custodian: ref(idOrg),
    section: [
      // Pagador: AMI SALUD atiende particulares/TTP → pagador privado = el paciente.
      sec('48768-6', 'Payment sources Document', 'Entidad(es) responsable(s) por el plan de beneficios en salud (consulta)', [patient], 'Pago particular (el paciente)'),
      sec('74208-0', 'Demographic information + History of occupation Document', 'Otros datos demográficos', [], limpio(p.ocupacion) ? 'Ocupación (texto, sin código CIUO): ' + limpio(p.ocupacion) : undefined),
      sec('105583-9', 'Worker Sick leave form', 'Datos incapacidad (SIPE – Sistema de Incapacidades y Prestaciones Economicas)', [], vacioTxt(c.incapacidad) ? undefined : 'Incapacidad: ' + limpio(c.incapacidad)),
      sec('10160-0', 'History of Medication use Narrative', 'Historial de medicamentos', meds, medsTexto.length ? medsTexto.join(' | ') : undefined),
      sec('48765-2', 'Allergies and adverse reactions Document', 'Historial de alergias, intolerancias y reacciones adversas', allergies),
      sec('11450-4', 'Problem list - Reported', 'Historial de diagnósticos de problemas de salud', conditions),
      sec('75492-9', 'Risk assessment and screening note', 'Factores de riesgo', []),
      sec('61146-1', 'Orders for services Document', 'Órdenes, prescripciones o solicitudes de servicio', [], ordenesTxt.length ? ordenesTxt.join(' | ') : undefined),
      sec('55107-7', 'Addendum Document', 'Documentos de soporte', [docref], 'Resumen de la atención en PDF'),
    ],
  };

  const bundle: J = {
    resourceType: 'Bundle',
    meta: { profile: [PERFILES.bundle] },
    identifier: { system: NS + 'identifier-RDA', value: `${org.codHabilitacion}-RDA-HC-${h.id}` },
    type: 'document',
    timestamp: fechaCO(ahora),
    entry: [composition, patient, practitioner, organization, encounter, ...conditions, ...meds, ...allergies, docref].map((resource) => ({ resource })),
  };
  return { bundle, faltan: [], advertencias: adv };
}

/** Revisión estructural: Composition primero, IDs únicos, toda referencia '#X' resuelve a un entry. */
export function verificarBundle(b: J): string[] {
  const err: string[] = [];
  if (b?.resourceType !== 'Bundle' || b.type !== 'document') err.push('Bundle.type debe ser document');
  if (b?.entry?.[0]?.resource?.resourceType !== 'Composition') err.push('entry[0] debe ser Composition');
  if ((b?.entry || []).filter((e: J) => e.resource?.resourceType === 'Composition').length !== 1) err.push('debe haber exactamente 1 Composition');
  const ids = new Set<string>();
  for (const e of b?.entry || []) { const id = e.resource?.id; if (!id) err.push('recurso sin id'); else if (ids.has(id)) err.push('id repetido ' + id); else ids.add(id); }
  const walk = (o: any, path: string) => {
    if (Array.isArray(o)) o.forEach((x, i) => walk(x, `${path}[${i}]`));
    else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) {
      if (k === 'reference' && typeof v === 'string' && v.startsWith('#') && !ids.has(v.slice(1))) err.push(`referencia sin resolver ${v} en ${path}`);
      walk(v, path + '.' + k);
    }
  };
  walk(b, 'Bundle');
  const comp = b?.entry?.[0]?.resource;
  for (const s of comp?.section || []) {
    if (s.entry?.length && s.emptyReason) err.push('sección con entry y emptyReason: ' + s.title);
    if (!s.entry?.length && !s.emptyReason) err.push('sección vacía sin emptyReason: ' + s.title);
  }
  if ((comp?.section || []).length !== 9) err.push('se esperaban 9 secciones');
  return err;
}

const env = (k: string) => Deno.env.get(k) ?? '';
const MAX_INTENTOS = 5;
const MAX_RESP = 20000; // caracteres guardados de la respuesta

const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {
  db: { schema: 'ami360' },
  auth: { persistSession: false, autoRefreshToken: false },
});

// ---------- Token OAuth2 (client_credentials, Microsoft Entra ID) con caché ----------
let tokenCache: { token: string; vence: number } | null = null;
async function token(forzar = false): Promise<string> {
  if (!forzar && tokenCache && Date.now() < tokenCache.vence - 60_000) return tokenCache.token;
  const r = await fetch(`https://login.microsoftonline.com/${encodeURIComponent(env('IHCE_TENANT_ID'))}/oauth2/v2.0/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: env('IHCE_CLIENT_ID'),
      client_secret: env('IHCE_CLIENT_SECRET'),
      scope: env('IHCE_SCOPE'),
    }),
  });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error(`Token IHCE falló (HTTP ${r.status}): ${j.error_description || j.error || 'sin detalle'}`);
  tokenCache = { token: j.access_token, vence: Date.now() + (Number(j.expires_in) || 3599) * 1000 };
  return tokenCache.token;
}

async function postRda(bundle: unknown): Promise<{ http: number; cuerpo: any; location: string | null }> {
  const url = env('IHCE_BASE_URL').replace(/\/+$/, '') + '/Composition/' + (env('IHCE_OPERACION') || '$enviar-rda-consulta');
  const enviar = async (tk: string) => {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 90_000);
    try {
      return await fetch(url, {
        method: 'POST',
        signal: ctl.signal,
        headers: {
          Authorization: `Bearer ${tk}`,
          'Ocp-Apim-Subscription-Key': env('IHCE_SUBSCRIPTION_KEY'),
          'Content-Type': 'application/fhir+json',
          Accept: 'application/fhir+json',
        },
        body: JSON.stringify(bundle),
      });
    } finally { clearTimeout(t); }
  };
  let r = await enviar(await token());
  if (r.status === 401) r = await enviar(await token(true)); // token vencido/revocado: renovar una vez
  const txt = await r.text();
  let cuerpo: any;
  try { cuerpo = JSON.parse(txt); } catch { cuerpo = { texto: txt }; }
  return { http: r.status, cuerpo, location: r.headers.get('location') || r.headers.get('content-location') };
}

function idComposition(cuerpo: any, location: string | null): string | null {
  if (!cuerpo || typeof cuerpo !== 'object') return null;
  if (cuerpo.resourceType === 'Composition' && cuerpo.id) return cuerpo.id;
  if (cuerpo.resourceType === 'Bundle') {
    const c = (cuerpo.entry || []).find((e: any) => e.resource?.resourceType === 'Composition')?.resource;
    if (c?.id) return c.id;
    if (cuerpo.id) return cuerpo.id;
    if (cuerpo.identifier?.value) return cuerpo.identifier.value;
  }
  if (cuerpo.resourceType === 'Parameters') {
    const p = (cuerpo.parameter || []).find((x: any) => /composition|id|rda/i.test(x.name || ''));
    if (p) return p.valueString || p.valueId || p.valueIdentifier?.value || p.resource?.id || null;
  }
  const m = location?.match(/Composition\/([^/]+)/);
  return m ? m[1] : null;
}

const recortar = (o: any) => {
  const s = JSON.stringify(o ?? null);
  return s.length <= MAX_RESP ? o : { recortado: true, largo: s.length, texto: s.slice(0, MAX_RESP) };
};

// ---------- Procesar una fila de la cola ----------
async function procesar(envio: any, seco: boolean) {
  const hid = envio.historia_id;
  const guardar = (campos: Record<string, unknown>) =>
    db.from('ihce_envios').update({ ...campos, actualizado: new Date().toISOString() }).eq('id', envio.id);

  // Reclamar la fila (evita doble envío si dos ejecuciones coinciden)
  const { data: tomada } = await db.from('ihce_envios').update({ estado: 'ENVIANDO', actualizado: new Date().toISOString() })
    .eq('id', envio.id).eq('estado', envio.estado).select('id').maybeSingle();
  if (!tomada) return { historia_id: hid, estado: 'OMITIDA (tomada por otro proceso)' };

  try {
    const { data: h, error: eh } = await db.from('historias').select('*').eq('id', hid).maybeSingle();
    if (eh) throw new Error('Leyendo historia: ' + eh.message);
    if (!h || h.estado !== 'FIRMADA') {
      await guardar({ estado: 'FALTAN_DATOS', respuesta: { faltan: [`historia ${hid} no existe o no está FIRMADA (estado: ${h?.estado ?? '—'})`] } });
      return { historia_id: hid, estado: 'FALTAN_DATOS' };
    }
    const [pac, prof, cita] = await Promise.all([
      db.from('pacientes').select('*').eq('documento', h.documento).limit(1).maybeSingle(),
      h.profesional_id ? db.from('personal').select('*').eq('id', h.profesional_id).maybeSingle() : Promise.resolve({ data: null }),
      h.cita_codigo ? db.from('citas').select('*').eq('codigo', h.cita_codigo).limit(1).maybeSingle() : Promise.resolve({ data: null }),
    ]);

    const r = armarRdaConsulta({
      historia: h,
      paciente: (pac as any).data,
      profesional: (prof as any).data,
      cita: (cita as any).data,
      prestador: { ...PRESTADOR_AMI, nitDesde: env('IHCE_ORG_NIT_DESDE'), habilitacionDesde: env('IHCE_ORG_REPS_DESDE') },
      opciones: { medsSinDci: env('IHCE_MEDS_SIN_DCI') === 'INCLUIR' ? 'INCLUIR' : 'OMITIR' },
    });
    if (!r.bundle) {
      await guardar({ estado: 'FALTAN_DATOS', respuesta: { faltan: r.faltan, advertencias: r.advertencias } });
      return { historia_id: hid, estado: 'FALTAN_DATOS', faltan: r.faltan };
    }
    const errores = verificarBundle(r.bundle);
    if (errores.length) {
      await guardar({ estado: 'ERROR', bundle: r.bundle, respuesta: { validacion_local: errores, advertencias: r.advertencias }, intentos: (envio.intentos || 0) + 1 });
      return { historia_id: hid, estado: 'ERROR', errores };
    }
    if (seco) {
      await guardar({ estado: 'SECO', bundle: r.bundle, respuesta: { advertencias: r.advertencias } });
      return { historia_id: hid, estado: 'SECO', advertencias: r.advertencias };
    }

    const res = await postRda(r.bundle);
    const estado = res.http === 200 || res.http === 201 ? 'ENVIADO' : res.http === 409 ? 'DUPLICADO' : 'ERROR';
    await guardar({
      estado, http: res.http, bundle: r.bundle,
      respuesta: recortar({ cuerpo: res.cuerpo, advertencias: r.advertencias }),
      intentos: (envio.intentos || 0) + 1,
      enviado_en: new Date().toISOString(),
      id_composition: idComposition(res.cuerpo, res.location),
    });
    return { historia_id: hid, estado, http: res.http };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await guardar({ estado: 'ERROR', respuesta: { error: msg }, intentos: (envio.intentos || 0) + 1 });
    return { historia_id: hid, estado: 'ERROR', error: msg };
  }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Use POST', { status: 405 });
  if (env('IHCE_CRON_SECRET') && req.headers.get('x-ihce-secret') !== env('IHCE_CRON_SECRET')) return new Response('No autorizado', { status: 401 });
  const body: any = await req.json().catch(() => ({}));
  const seco = env('IHCE_MODO').toUpperCase() === 'SECO';

  if (!seco) {
    const falta = ['IHCE_TENANT_ID', 'IHCE_CLIENT_ID', 'IHCE_CLIENT_SECRET', 'IHCE_SCOPE', 'IHCE_SUBSCRIPTION_KEY', 'IHCE_BASE_URL'].filter((k) => !env(k));
    if (falta.length) return Response.json({ ok: false, error: 'Faltan secretos: ' + falta.join(', ') }, { status: 500 });
  }

  let filas: any[] = [];
  if (body.historia_id) {
    const hid = Number(body.historia_id);
    await db.from('ihce_envios').upsert({ historia_id: hid, estado: 'PENDIENTE' }, { onConflict: 'historia_id', ignoreDuplicates: true });
    const { data } = await db.from('ihce_envios').select('*').eq('historia_id', hid).maybeSingle();
    if (data && ['ENVIADO', 'DUPLICADO'].includes(data.estado) && !body.forzar) return Response.json({ ok: true, resultados: [{ historia_id: hid, estado: data.estado, nota: 'ya enviada' }] });
    if (data) filas = [data];
  } else {
    const estados = body.reintentar_faltantes ? ['PENDIENTE', 'ERROR', 'FALTAN_DATOS', 'SECO'] : ['PENDIENTE', 'ERROR'];
    const { data, error } = await db.from('ihce_envios').select('*').in('estado', estados).lt('intentos', MAX_INTENTOS)
      .order('creado', { ascending: true }).limit(Math.min(Number(body.lote) || 20, 100));
    if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
    filas = data || [];
  }

  const resultados = [];
  for (const f of filas) resultados.push(await procesar(f, seco)); // en serie: el Ministerio limita la tasa
  return Response.json({ ok: true, modo: seco ? 'SECO' : 'REAL', procesadas: resultados.length, resultados });
});
