// AMI SALUD 360 · Edge Function «correo-inst» (v339 · 28 dic 2026) · Correos institucionales @amisaludips.com (solo gerencia)
// Conecta por IMAP (imap.hostinger.com:993 SSL) y SMTP (smtp.hostinger.com:465 SSL) a los buzones de Hostinger.
// Datos vigentes según la documentación de Hostinger (hPanel › Correos › Administrar › Conectar aplicaciones y dispositivos).
//
// CREDENCIALES: SOLO en Supabase › Edge Functions › Secrets, una pareja por buzón (nunca en el repositorio ni en tablas):
//   MAIL_GERENCIA_USER / MAIL_GERENCIA_PASS            → gerencia@amisaludips.com
//   MAIL_FACTURACION_USER / MAIL_FACTURACION_PASS      → facturacion@amisaludips.com
//   MAIL_LABORATORIO_USER / MAIL_LABORATORIO_PASS      → laboratorio@amisaludips.com
//   MAIL_FARMACIA_USER / MAIL_FARMACIA_PASS            → farmacia@amisaludips.com
//   MAIL_ATENCIONALUSUARIO_USER / MAIL_ATENCIONALUSUARIO_PASS → atencionalusuario@amisaludips.com
//   (opcionales) MAIL_IMAP_HOST, MAIL_IMAP_PORT, MAIL_SMTP_HOST, MAIL_SMTP_PORT
// La IA usa el secreto ANTHROPIC_API_KEY que ya tienen las otras funciones (ayuda-ia). Si no está, clasifica por reglas.
//
// QUIÉN PUEDE LLAMARLA:
//   · El 360 con la sesión de un usuario GERENCIA (ami360.es_gerencia()).
//   · El cron cada 10 min (ami360_correo_sync) con el encabezado x-cron-token, que se compara contra el Vault (correo_cron_token).
//   Se publica con «Verify JWT» apagado porque el cron no lleva JWT; la función hace su propia verificación.
//
// ACCIONES (POST JSON { accion, ... }): estado · carpetas · sync · leer · adjunto · marcar · archivar · mover · enviar · enviar_borrador · clasificar
// Las respuestas que prepara Claude quedan en ami360.correo_borradores (BORRADOR) hasta que gerencia las aprueba,
// salvo que gerencia encienda el autoenvío (ami360.correo_config.autoenvio, apagado por defecto).
import { createClient } from 'npm:@supabase/supabase-js@2';
// deno-lint-ignore no-explicit-any
type SupabaseClient = any;
import PostalMime from 'npm:postal-mime@2.4.4';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-token', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const res = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });
const env = (k: string) => Deno.env.get(k) || '';
const DOMINIO = 'amisaludips.com';
export const BUZONES = ['gerencia', 'facturacion', 'laboratorio', 'farmacia', 'atencionalusuario'];
const ETIQUETAS = ['proveedor_factura', 'paciente_pqrs', 'entidad_publica', 'banco', 'publicidad_spam', 'otro'];
const credenciales = (b: string) => { const K = 'MAIL_' + b.toUpperCase(); const u = env(K + '_USER'), p = env(K + '_PASS'); return u && p ? { user: u, pass: p } : null; };

/* =================== Conexión TLS genérica (se puede reemplazar en pruebas) =================== */
export type Conn = { read(p: Uint8Array): Promise<number | null>; write(p: Uint8Array): Promise<number>; close(): void };
export let conectar = async (host: string, port: number): Promise<Conn> => await Deno.connectTls({ hostname: host, port });
export const fijarConector = (f: typeof conectar) => { conectar = f; };
const te = new TextEncoder(), tdl = new TextDecoder('iso-8859-1');
const cat = (a: Uint8Array, b: Uint8Array) => { const c = new Uint8Array(a.length + b.length); c.set(a); c.set(b, a.length); return c; };
const conLimite = <T>(p: Promise<T>, ms: number, que: string) => Promise.race([p, new Promise<T>((_, no) => setTimeout(() => no(new Error('Tiempo agotado: ' + que)), ms))]);

class Lector {
  buf = new Uint8Array(0);
  constructor(public c: Conn) {}
  async mas() { const t = new Uint8Array(65536); const n = await conLimite(this.c.read(t), 45000, 'el servidor no respondió'); if (n === null) throw new Error('El servidor cerró la conexión'); this.buf = cat(this.buf, t.subarray(0, n)); }
  async linea(): Promise<string> {
    for (;;) { for (let i = 0; i + 1 < this.buf.length; i++) if (this.buf[i] === 13 && this.buf[i + 1] === 10) { const l = tdl.decode(this.buf.subarray(0, i)); this.buf = this.buf.slice(i + 2); return l; } await this.mas(); }
  }
  async bytes(n: number): Promise<Uint8Array> { while (this.buf.length < n) await this.mas(); const b = this.buf.slice(0, n); this.buf = this.buf.slice(n); return b; }
  async escribir(s: string | Uint8Array) { const b = typeof s === 'string' ? te.encode(s) : s; let o = 0; while (o < b.length) o += await this.c.write(b.subarray(o)); }
}

/* =================== IMAP mínimo (RFC 3501) =================== */
type Item = { t: string; lits: Uint8Array[] };
const q = (s: string) => '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
// Nombres de carpeta en UTF-7 modificado (RFC 3501 §5.1.3)
export const utf7 = (s: string) => s.replace(/&/g, '&-').replace(/[^\x20-\x7e]+/g, m => { const u = new Uint8Array(m.length * 2); for (let i = 0; i < m.length; i++) { u[i * 2] = m.charCodeAt(i) >> 8; u[i * 2 + 1] = m.charCodeAt(i) & 255; } return '&' + btoa(String.fromCharCode(...u)).replace(/=+$/, '').replace(/\//g, ',') + '-'; });
export const deUtf7 = (s: string) => s.replace(/&([^-]*)-/g, (_, x) => { if (!x) return '&'; const b = atob(x.replace(/,/g, '/')); let o = ''; for (let i = 0; i + 1 < b.length; i += 2) o += String.fromCharCode((b.charCodeAt(i) << 8) | b.charCodeAt(i + 1)); return o; });

export class Imap {
  L!: Lector; n = 0; caps = '';
  async abrir(host: string, port: number, user: string, pass: string) {
    this.L = new Lector(await conLimite(conectar(host, port), 20000, 'conectar a ' + host));
    const g = await this.L.linea(); if (!/^\* (OK|PREAUTH)/i.test(g)) throw new Error('Saludo IMAP inesperado');
    const r = await this.cmd('LOGIN ' + q(user) + ' ' + q(pass)).catch(() => { throw new Error('El buzón no aceptó el usuario o la clave (revise los secretos MAIL_*).'); });
    this.caps = r.fin + ' ' + r.items.map(i => i.t).join(' ');
    if (!/MOVE/i.test(this.caps)) { const c = await this.cmd('CAPABILITY'); this.caps += ' ' + c.items.map(i => i.t).join(' '); }
  }
  async leerRespuesta(tag: string) {
    const items: Item[] = [];
    for (;;) {
      let l = await this.L.linea();
      if (l.startsWith(tag + ' ')) { if (!/^\S+ OK/i.test(l)) throw new Error('IMAP: ' + l.slice(tag.length + 1, 200)); return { items, fin: l }; }
      const it: Item = { t: '', lits: [] };
      for (;;) { const m = l.match(/\{(\d+)\+?\}$/); if (!m) { it.t += l; break; } it.t += l.slice(0, -m[0].length) + '\u0000' + it.lits.length; it.lits.push(await this.L.bytes(+m[1])); l = await this.L.linea(); }
      items.push(it);
    }
  }
  async cmd(c: string) { const tag = 'A' + (++this.n); await this.L.escribir(tag + ' ' + c + '\r\n'); return await this.leerRespuesta(tag); }
  async append(carpeta: string, flags: string, msg: Uint8Array) {
    const tag = 'A' + (++this.n); await this.L.escribir(tag + ' APPEND ' + q(utf7(carpeta)) + ' (' + flags + ') {' + msg.length + '}\r\n');
    for (;;) { const l = await this.L.linea(); if (l.startsWith('+')) break; if (l.startsWith(tag + ' ')) throw new Error('IMAP APPEND: ' + l); }
    await this.L.escribir(msg); await this.L.escribir('\r\n'); return await this.leerRespuesta(tag);
  }
  async carpetas() {
    const r = await this.cmd('LIST "" "*"'), out: { nombre: string; flags: string; uso: string }[] = [];
    for (const it of r.items) {
      const m = it.t.match(/^\* LIST \(([^)]*)\) (?:"[^"]*"|NIL) (.*)$/i); if (!m) continue;
      let n = m[2].trim(); if (/^\u0000\d+$/.test(n)) n = tdl.decode(it.lits[+n.slice(1)]); n = n.replace(/^"|"$/g, '').replace(/\\"/g, '"');
      const nombre = deUtf7(n), f = m[1], low = nombre.toLowerCase();
      const uso = /\\Sent/i.test(f) || /^(inbox[./])?(sent|enviados?|sent items|sent messages)$/.test(low) ? 'enviados' : /\\Archive/i.test(f) || /^(inbox[./])?(archive|archivo|archivados?)$/.test(low) ? 'archivo' : /\\Trash/i.test(f) || /^(inbox[./])?(trash|papelera|deleted items)$/.test(low) ? 'papelera' : /\\Junk/i.test(f) || /^(inbox[./])?(junk|spam|correo no deseado)$/.test(low) ? 'spam' : /\\Drafts/i.test(f) || /^(inbox[./])?(drafts|borradores)$/.test(low) ? 'borradores' : low === 'inbox' ? 'entrada' : '';
      if (!/\\Noselect/i.test(f)) out.push({ nombre, flags: f, uso });
    }
    return out;
  }
  async seleccionar(c: string) {
    const r = await this.cmd('SELECT ' + q(utf7(c))); let uv = 0, ex = 0;
    for (const it of r.items) { const a = it.t.match(/UIDVALIDITY (\d+)/i); if (a) uv = +a[1]; const b = it.t.match(/^\* (\d+) EXISTS/i); if (b) ex = +b[1]; }
    return { uidvalidity: uv, existen: ex };
  }
  async buscar(criterio: string) { const r = await this.cmd('UID SEARCH ' + criterio); const u: number[] = []; for (const it of r.items) { const m = it.t.match(/^\* SEARCH ?(.*)$/i); if (m) m[1].trim().split(/\s+/).filter(Boolean).forEach(x => u.push(+x)); } return u; }
  async traer(uids: string, partes: string) {
    const r = await this.cmd('UID FETCH ' + uids + ' (' + partes + ')');
    return r.items.filter(i => / FETCH \(/i.test(i.t)).map(i => ({
      uid: +((i.t.match(/UID (\d+)/i) || [])[1] || 0), flags: (i.t.match(/FLAGS \(([^)]*)\)/i) || [])[1] || '',
      fecha: (i.t.match(/INTERNALDATE "([^"]+)"/i) || [])[1] || '', tam: +((i.t.match(/RFC822\.SIZE (\d+)/i) || [])[1] || 0), cuerpo: i.lits[0] || null,
    }));
  }
  async marcar(uid: number, flag: string, poner: boolean) { await this.cmd('UID STORE ' + uid + ' ' + (poner ? '+' : '-') + 'FLAGS.SILENT (' + flag + ')'); }
  async mover(uid: number, destino: string) {
    if (/\bMOVE\b/i.test(this.caps)) { await this.cmd('UID MOVE ' + uid + ' ' + q(utf7(destino))); return; }
    await this.cmd('UID COPY ' + uid + ' ' + q(utf7(destino))); await this.marcar(uid, '\\Deleted', true);
    if (/UIDPLUS/i.test(this.caps)) await this.cmd('UID EXPUNGE ' + uid); else await this.cmd('EXPUNGE');
  }
  async crear(c: string) { try { await this.cmd('CREATE ' + q(utf7(c))); } catch (_) { /* ya existe */ } }
  async cerrar() { try { await conLimite(this.cmd('LOGOUT'), 4000, 'logout'); } catch (_) { /* nada */ } try { this.L.c.close(); } catch (_) { /* nada */ } }
}

/* =================== SMTP mínimo (465 SSL, AUTH LOGIN) =================== */
export async function smtpEnviar(host: string, port: number, user: string, pass: string, de: string, para: string[], mensaje: Uint8Array) {
  const L = new Lector(await conLimite(conectar(host, port), 20000, 'conectar a ' + host));
  const resp = async (ok: RegExp, que: string) => { let l = '', todo = ''; do { l = await L.linea(); todo += l + '\n'; } while (/^\d{3}-/.test(l)); if (!ok.test(l)) throw new Error('SMTP (' + que + '): ' + todo.trim().slice(0, 200)); return todo; };
  const env_ = async (s: string, ok: RegExp, que: string) => { await L.escribir(s + '\r\n'); return await resp(ok, que); };
  try {
    await resp(/^220/, 'saludo'); await env_('EHLO ' + DOMINIO, /^250/, 'EHLO');
    await env_('AUTH LOGIN', /^334/, 'AUTH'); await env_(btoa(user), /^334/, 'usuario');
    await env_(btoa(pass), /^235/, 'clave').catch(() => { throw new Error('El servidor de salida no aceptó el usuario o la clave del buzón.'); });
    await env_('MAIL FROM:<' + de + '>', /^250/, 'remitente');
    for (const p of para) await env_('RCPT TO:<' + p + '>', /^25[01]/, 'destinatario ' + p);
    await env_('DATA', /^354/, 'DATA');
    // Punto al inicio de línea se duplica (RFC 5321 §4.5.2)
    const txt = tdl.decode(mensaje).replace(/\r?\n/g, '\r\n').replace(/^\./gm, '..');
    const b = new Uint8Array(txt.length); for (let i = 0; i < txt.length; i++) b[i] = txt.charCodeAt(i) & 255;
    await L.escribir(b); await L.escribir('\r\n.\r\n'); await resp(/^250/, 'envío');
    try { await env_('QUIT', /^221/, 'QUIT'); } catch (_) { /* nada */ }
  } finally { try { L.c.close(); } catch (_) { /* nada */ } }
}

/* =================== Armado del mensaje (MIME) =================== */
const b64u = (s: string) => { const b = te.encode(s); let o = ''; for (let i = 0; i < b.length; i += 0x8000) o += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(o); };
const b64bytes = (b: Uint8Array) => { let o = ''; for (let i = 0; i < b.length; i += 0x8000) o += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(o); };
const lineas76 = (s: string) => s.replace(/.{1,76}/g, '$&\r\n');
const encH = (s: string) => /^[\x20-\x7e]*$/.test(s) ? s : '=?UTF-8?B?' + b64u(s) + '?=';
const dir = (nombre: string, correo: string) => nombre ? encH('"' + nombre.replace(/"/g, '') + '"') + ' <' + correo + '>' : correo;
export const listaCorreos = (s: string) => String(s || '').split(/[,;\s]+/).map(x => x.trim().replace(/^.*<([^>]+)>.*$/, '$1')).filter(x => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x));
const escH = (s: string) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
export function firmaDe(b: { nombre?: string; direccion?: string; firma?: string | null }) {
  return b.firma && b.firma.trim() ? b.firma.trim() : '—\n' + (b.nombre || 'AMI SALUD IPS') + '\nAMI SALUD I.P.S. S.A.S. · NIT 901.164.275-0\nCarrera 4 # 6-23, Anserma, Caldas\nWhatsApp 311 362 0668 · Llamadas 24 horas 606 347 0173\n' + (b.direccion || '') + ' · amisaludips.com';
}
export function armarMensaje(o: { deNombre: string; de: string; para: string[]; cc: string[]; asunto: string; texto: string; firma: string; inReplyTo?: string | null; refs?: string | null; adjuntos?: { nombre: string; tipo: string; datos: Uint8Array }[] }) {
  const id = '<' + crypto.randomUUID() + '@' + DOMINIO + '>', B1 = 'mx1_' + crypto.randomUUID().replace(/-/g, ''), B2 = 'mx2_' + crypto.randomUUID().replace(/-/g, '');
  const cuerpo = o.texto.replace(/\r\n/g, '\n') + '\n\n' + o.firma;
  const html = '<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#16302a;line-height:1.5">' + escH(o.texto).replace(/\n/g, '<br>') +
    '<br><br><table cellpadding="0" cellspacing="0" style="border-top:2px solid #0f6f5c;padding-top:8px;margin-top:6px;font-size:12.5px;color:#41524c"><tr><td style="padding-right:12px;vertical-align:top"><img src="https://gerenciaamisalud-source.github.io/ami360/logo_ami.png" alt="AMI SALUD IPS" width="64" style="display:block"></td><td>' +
    escH(o.firma.replace(/^—\n?/, '')).replace(/\n/g, '<br>') + '</td></tr></table></div>';
  const H = ['From: ' + dir(o.deNombre, o.de), 'To: ' + o.para.join(', '), o.cc.length ? 'Cc: ' + o.cc.join(', ') : '', 'Subject: ' + encH(o.asunto || '(sin asunto)'),
    'Date: ' + new Date().toUTCString().replace('GMT', '+0000'), 'Message-ID: ' + id, o.inReplyTo ? 'In-Reply-To: ' + o.inReplyTo : '', o.refs || o.inReplyTo ? 'References: ' + ((o.refs || '') + ' ' + (o.inReplyTo || '')).trim() : '',
    'MIME-Version: 1.0', 'X-Mailer: AMI SALUD 360'].filter(Boolean);
  const alt = '--' + B2 + '\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n' + lineas76(b64u(cuerpo)) +
    '--' + B2 + '\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n' + lineas76(b64u(html)) + '--' + B2 + '--\r\n';
  let m: string;
  if (o.adjuntos && o.adjuntos.length) {
    m = H.join('\r\n') + '\r\nContent-Type: multipart/mixed; boundary="' + B1 + '"\r\n\r\n--' + B1 + '\r\nContent-Type: multipart/alternative; boundary="' + B2 + '"\r\n\r\n' + alt;
    for (const a of o.adjuntos) m += '--' + B1 + '\r\nContent-Type: ' + (a.tipo || 'application/octet-stream') + '; name="' + encH(a.nombre) + '"\r\nContent-Disposition: attachment; filename="' + encH(a.nombre) + '"\r\nContent-Transfer-Encoding: base64\r\n\r\n' + lineas76(b64bytes(a.datos));
    m += '--' + B1 + '--\r\n';
  } else m = H.join('\r\n') + '\r\nContent-Type: multipart/alternative; boundary="' + B2 + '"\r\n\r\n' + alt;
  const out = new Uint8Array(m.length); for (let i = 0; i < m.length; i++) out[i] = m.charCodeAt(i) & 255; // todo es ASCII
  return { bytes: out, messageId: id };
}

/* =================== Clasificación (IA + reglas de respaldo) =================== */
export function reglas(de: string, asunto: string, texto: string) {
  const s = (de + ' ' + asunto + ' ' + texto.slice(0, 1500)).toLowerCase();
  let et = 'otro';
  if (/(bancolombia|davivienda|banco de bogot|bbva|occidente|gnb|sudameris|nequi|daviplata|extracto|transferencia recibida|pse\b|tarjeta de cr[eé]dito)/.test(s)) et = 'banco';
  else if (/(dian|supersalud|minsalud|ministerio|secretar[ií]a|territorial|dtsc|alcald[ií]a|gobernaci[oó]n|fomag|adres|sispro|\.gov\.co|contralor|procuradur|juzgado|rama judicial)/.test(s)) et = 'entidad_publica';
  else if (/(factura|cotizaci[oó]n|pedido|orden de compra|cuenta de cobro|remisi[oó]n|proveedor|ram[eé]dicas|diagnostilab|cartera|estado de cuenta|fe\d{3,})/.test(s)) et = 'proveedor_factura';
  else if (/(queja|reclamo|pqrs|petici[oó]n|felicitaci[oó]n|sugerencia|paciente|cita|resultado|historia cl[ií]nica|incapacidad|autorizaci[oó]n)/.test(s)) et = 'paciente_pqrs';
  else if (/(unsubscribe|desuscrib|newsletter|promoci[oó]n|oferta|descuento|webinar|no-reply|noreply|marketing|black friday|cyber)/.test(s)) et = 'publicidad_spam';
  const importante = et === 'entidad_publica' || et === 'paciente_pqrs' || (et === 'proveedor_factura' && /(vencid|cobro|mora|urgente)/.test(s)) || /(urgente|requerimiento|plazo|t[eé]rmino|notificaci[oó]n)/.test(s);
  const t = texto.replace(/\s+/g, ' ').trim();
  return { etiqueta: et, importante: et === 'publicidad_spam' ? false : importante, resumen: (asunto ? asunto + ' — ' : '') + t.slice(0, 110) };
}
async function clasificarIA(L: { id: number; de: string; asunto: string; texto: string }[]) {
  const key = env('ANTHROPIC_API_KEY'); if (!key || !L.length) return null;
  const prompt = 'Eres el asistente de gerencia de AMI SALUD IPS (clínica en Anserma, Caldas, Colombia). Para cada correo devuelve un resumen de UNA línea en español (máx. 110 caracteres, qué piden o informan y si hay plazo), una etiqueta y si requiere atención de gerencia.\n' +
    'Etiquetas permitidas: proveedor_factura, paciente_pqrs, entidad_publica, banco, publicidad_spam, otro.\nResponde SOLO JSON: [{"id":n,"resumen":"...","etiqueta":"...","importante":true|false}]\n\n' +
    L.map(m => 'ID ' + m.id + '\nDe: ' + m.de + '\nAsunto: ' + m.asunto + '\nTexto: ' + m.texto.replace(/\s+/g, ' ').slice(0, 1200)).join('\n---\n');
  for (const model of ['claude-haiku-4-5', 'claude-3-5-haiku-latest']) {
    try {
      const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' }, body: JSON.stringify({ model, max_tokens: 1500, messages: [{ role: 'user', content: prompt }] }) });
      if (!r.ok) continue; const j = await r.json(); const t = (j.content || []).map((c: { text?: string }) => c.text || '').join('');
      const a = JSON.parse(t.slice(t.indexOf('['), t.lastIndexOf(']') + 1)); if (Array.isArray(a)) return a as { id: number; resumen: string; etiqueta: string; importante: boolean }[];
    } catch (_) { /* siguiente */ }
  }
  return null;
}

/* =================== Utilidades de base de datos =================== */
const svc = () => createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { db: { schema: 'ami360' }, auth: { persistSession: false } });
const hostImap = () => [env('MAIL_IMAP_HOST') || 'imap.hostinger.com', +(env('MAIL_IMAP_PORT') || 993)] as const;
const hostSmtp = () => [env('MAIL_SMTP_HOST') || 'smtp.hostinger.com', +(env('MAIL_SMTP_PORT') || 465)] as const;
async function abrirBuzon(b: string) { const c = credenciales(b); if (!c) throw new Error('El buzón ' + b + '@' + DOMINIO + ' aún no tiene clave en los secretos (MAIL_' + b.toUpperCase() + '_USER / _PASS).'); const im = new Imap(); const [h, p] = hostImap(); await im.abrir(h, p, c.user, c.pass); return im; }
const fechaImap = (d: Date) => d.getUTCDate() + '-' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()] + '-' + d.getUTCFullYear();
const carpetaUso = async (im: Imap, uso: string, crearComo: string) => { const cs = await im.carpetas(); const c = cs.find(x => x.uso === uso); if (c) return c.nombre; const sep = cs.some(x => /^INBOX\./i.test(x.nombre)) ? 'INBOX.' : ''; await im.crear(sep + crearComo); return sep + crearComo; };

async function syncBuzon(db: SupabaseClient, b: string, ia: boolean) {
  const out = { buzon: b, nuevos: 0, estado: 'OK', error: '' };
  if (!credenciales(b)) { out.estado = 'SIN_CLAVE'; await db.from('correo_buzones').update({ estado: 'SIN_CLAVE', ultimo_error: null }).eq('clave', b); return out; }
  let im: Imap | null = null;
  try {
    im = await abrirBuzon(b);
    const { uidvalidity } = await im.seleccionar('INBOX');
    const { data: ult } = await db.from('correo_mensajes').select('uid').eq('buzon', b).eq('carpeta', 'INBOX').eq('uidvalidity', uidvalidity).order('uid', { ascending: false }).limit(1);
    const ultimo = ult && ult[0] ? +ult[0].uid : 0;
    let uids = ultimo ? (await im.buscar('UID ' + (ultimo + 1) + ':*')).filter(u => u > ultimo) : await im.buscar('SINCE ' + fechaImap(new Date(Date.now() - 30 * 864e5)));
    uids = uids.sort((a, c) => a - c).slice(-150);
    const nuevos: Record<string, unknown>[] = [];
    for (let i = 0; i < uids.length; i += 20) {
      const F = await im.traer(uids.slice(i, i + 20).join(','), 'UID FLAGS INTERNALDATE RFC822.SIZE BODY.PEEK[]<0.60000>');
      for (const f of F) {
        if (!f.uid) continue; let p: Awaited<ReturnType<typeof PostalMime.parse>> | null = null;
        try { p = f.cuerpo ? await PostalMime.parse(f.cuerpo) : null; } catch (_) { p = null; }
        const texto = String((p && (p.text || (p.html || '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' '))) || '').replace(/\n{3,}/g, '\n\n').trim();
        const hdr = (n: string) => ((p && p.headers) || []).find(h => h.key === n)?.value || null;
        const ct = (hdr('content-type') || '').toLowerCase();
        nuevos.push({
          buzon: b, carpeta: 'INBOX', uid: f.uid, uidvalidity, message_id: (p && p.messageId) || null, in_reply_to: (p && p.inReplyTo) || null, referencias: (p && p.references) || null,
          de_nombre: p?.from?.name || null, de_correo: (p?.from?.address || '').toLowerCase() || null,
          para: (p?.to || []).map(x => x.address).filter(Boolean).join(', ') || null, cc: (p?.cc || []).map(x => x.address).filter(Boolean).join(', ') || null,
          responder_a: (p?.replyTo || []).map(x => x.address).filter(Boolean).join(', ') || null,
          asunto: (p && p.subject) || '(sin asunto)', fecha: p && p.date ? new Date(p.date).toISOString() : (f.fecha ? new Date(f.fecha).toISOString() : new Date().toISOString()),
          leido: /\\Seen/i.test(f.flags), tamano: f.tam, tiene_adjuntos: !!((p && p.attachments.filter(a => a.disposition !== 'inline').length) || /multipart\/mixed/.test(ct)),
          adjuntos: p ? p.attachments.filter(a => a.disposition !== 'inline').map(a => ({ nombre: a.filename || 'adjunto', tipo: a.mimeType })) : [],
          extracto: texto.replace(/\s+/g, ' ').slice(0, 300), texto: texto.slice(0, 20000),
        });
      }
    }
    if (nuevos.length) {
      // Etiqueta por reglas y luego la IA (si está la clave) mejora el resumen
      for (const n of nuevos) { const r = reglas(String(n.de_correo || '') + ' ' + String(n.de_nombre || ''), String(n.asunto), String(n.texto)); n.etiqueta = r.etiqueta; n.importante = r.importante; n.resumen_ia = r.resumen; n.resumen_origen = 'reglas'; }
      if (ia) for (let i = 0; i < nuevos.length; i += 10) {
        const lote = nuevos.slice(i, i + 10), R = await clasificarIA(lote.map((n, k) => ({ id: k, de: String(n.de_nombre || '') + ' <' + String(n.de_correo || '') + '>', asunto: String(n.asunto), texto: String(n.texto) })));
        if (R) for (const r of R) { const n = lote[+r.id]; if (!n) continue; if (r.resumen) { n.resumen_ia = String(r.resumen).slice(0, 160); n.resumen_origen = 'ia'; } if (ETIQUETAS.includes(r.etiqueta)) n.etiqueta = r.etiqueta; n.importante = !!r.importante && n.etiqueta !== 'publicidad_spam'; }
      }
      const { error } = await db.from('correo_mensajes').upsert(nuevos, { onConflict: 'buzon,carpeta,uidvalidity,uid', ignoreDuplicates: true }); if (error) throw new Error('Guardar: ' + error.message);
      out.nuevos = nuevos.length;
    }
    // Refrescar leído/no leído y detectar los que ya no están en la bandeja (movidos o borrados desde otro programa)
    const { data: rec } = await db.from('correo_mensajes').select('id,uid,leido,estado_gestion').eq('buzon', b).eq('carpeta', 'INBOX').eq('uidvalidity', uidvalidity).gte('fecha', new Date(Date.now() - 45 * 864e5).toISOString()).order('uid').limit(800);
    if (rec && rec.length) {
      const F = await im.traer(rec[0].uid + ':*', 'UID FLAGS'), M = new Map(F.map(f => [f.uid, /\\Seen/i.test(f.flags)]));
      for (const r of rec) {
        if (!M.has(+r.uid)) { await db.from('correo_mensajes').update({ en_servidor: false, estado_gestion: r.estado_gestion === 'pendiente' ? 'archivado' : r.estado_gestion }).eq('id', r.id); continue; }
        if (M.get(+r.uid) !== r.leido) await db.from('correo_mensajes').update({ leido: M.get(+r.uid) }).eq('id', r.id);
      }
    }
    const { count } = await db.from('correo_mensajes').select('id', { count: 'exact', head: true }).eq('buzon', b).eq('leido', false).eq('en_servidor', true);
    await db.from('correo_buzones').update({ estado: 'OK', ultimo_sync: new Date().toISOString(), ultimo_error: null, no_leidos: count || 0 }).eq('clave', b);
  } catch (e) {
    out.estado = 'ERROR'; out.error = String((e as Error).message || e);
    await db.from('correo_buzones').update({ estado: 'ERROR', ultimo_error: out.error.slice(0, 400), ultimo_sync: new Date().toISOString() }).eq('clave', b);
  } finally { if (im) await im.cerrar(); }
  return out;
}

async function mensajeCompleto(db: SupabaseClient, id: number, marcarLeido: boolean) {
  const { data: m, error } = await db.from('correo_mensajes').select('*').eq('id', id).single(); if (error || !m) throw new Error('No existe el correo.');
  const im = await abrirBuzon(m.buzon);
  try {
    await im.seleccionar(m.carpeta); const F = await im.traer(String(m.uid), 'UID FLAGS BODY.PEEK[]'); if (!F[0] || !F[0].cuerpo) throw new Error('El correo ya no está en el servidor (lo movieron o lo borraron).');
    const p = await PostalMime.parse(F[0].cuerpo);
    if (marcarLeido && !m.leido) { await im.marcar(m.uid, '\\Seen', true); await db.from('correo_mensajes').update({ leido: true }).eq('id', id); m.leido = true; }
    return { m, p, im };
  } catch (e) { await im.cerrar(); throw e; }
}

async function enviar(db: SupabaseClient, o: { buzon: string; para: string; cc?: string; asunto: string; cuerpo: string; en_respuesta_a?: number | null; reenviar_de?: number | null; con_adjuntos?: boolean; borrador_id?: number | null; quien: string }) {
  if (!BUZONES.includes(o.buzon)) throw new Error('Buzón no válido.');
  const c = credenciales(o.buzon); if (!c) throw new Error('El buzón ' + o.buzon + '@' + DOMINIO + ' aún no tiene clave.');
  const para = listaCorreos(o.para), cc = listaCorreos(o.cc || ''); if (!para.length) throw new Error('Escriba al menos un destinatario válido.');
  if (!String(o.cuerpo || '').trim()) throw new Error('El mensaje está vacío.');
  const { data: bz } = await db.from('correo_buzones').select('*').eq('clave', o.buzon).single();
  let inReplyTo: string | null = null, refs: string | null = null, adj: { nombre: string; tipo: string; datos: Uint8Array }[] = [];
  if (o.en_respuesta_a) { const { data: org } = await db.from('correo_mensajes').select('message_id,referencias').eq('id', o.en_respuesta_a).single(); if (org) { inReplyTo = org.message_id; refs = org.referencias; } }
  if (o.reenviar_de && o.con_adjuntos) { const { p, im } = await mensajeCompleto(db, o.reenviar_de, false); await im.cerrar(); adj = p.attachments.filter(a => a.disposition !== 'inline').map(a => ({ nombre: a.filename || 'adjunto', tipo: a.mimeType, datos: new Uint8Array(a.content as ArrayBuffer) })); }
  const M = armarMensaje({ deNombre: (bz && bz.nombre) || 'AMI SALUD IPS', de: c.user, para, cc, asunto: o.asunto, texto: o.cuerpo, firma: firmaDe(bz || {}), inReplyTo, refs, adjuntos: adj });
  const [h, p] = hostSmtp(); await smtpEnviar(h, p, c.user, c.pass, c.user, para.concat(cc), M.bytes);
  // Copia en «Enviados» del buzón para verla también en el webmail
  try { const im = await abrirBuzon(o.buzon); try { const s = await carpetaUso(im, 'enviados', 'Sent'); await im.append(s, '\\Seen', M.bytes); } finally { await im.cerrar(); } } catch (_) { /* si falla la copia, el correo ya salió */ }
  const ahora = new Date().toISOString();
  const reg = { buzon: o.buzon, para: para.join(', '), cc: cc.join(', ') || null, asunto: o.asunto, cuerpo: o.cuerpo, en_respuesta_a: o.en_respuesta_a || null, reenviar_de: o.reenviar_de || null, estado: 'ENVIADO', enviado_en: ahora, message_id: M.messageId, error: null };
  if (o.borrador_id) await db.from('correo_borradores').update({ ...reg, aprobado_por: o.quien, aprobado_en: ahora }).eq('id', o.borrador_id);
  else await db.from('correo_borradores').insert({ ...reg, origen: 'gerencia', aprobado_por: o.quien, aprobado_en: ahora });
  if (o.en_respuesta_a) await db.from('correo_mensajes').update({ estado_gestion: 'respondido', gestionado_por: o.quien, gestionado_en: ahora }).eq('id', o.en_respuesta_a);
  return { ok: true, message_id: M.messageId };
}

async function aplicarAccion(db: SupabaseClient, id: number, accion: string, carpeta?: string, quien = 'gerencia') {
  const { data: m } = await db.from('correo_mensajes').select('id,buzon,carpeta,uid').eq('id', id).single(); if (!m) throw new Error('No existe el correo.');
  const im = await abrirBuzon(m.buzon);
  try {
    await im.seleccionar(m.carpeta); const ahora = new Date().toISOString();
    if (accion === 'leido' || accion === 'no_leido') { await im.marcar(m.uid, '\\Seen', accion === 'leido'); await db.from('correo_mensajes').update({ leido: accion === 'leido' }).eq('id', id); }
    else if (accion === 'archivar' || accion === 'mover') {
      const dest = accion === 'archivar' ? await carpetaUso(im, 'archivo', 'Archive') : String(carpeta || ''); if (!dest) throw new Error('Falta la carpeta de destino.');
      await im.marcar(m.uid, '\\Seen', true); await im.mover(m.uid, dest);
      await db.from('correo_mensajes').update({ leido: true, en_servidor: false, carpeta_actual: dest, estado_gestion: 'archivado', gestionado_por: quien, gestionado_en: ahora }).eq('id', id);
    } else throw new Error('Acción no válida.');
  } finally { await im.cerrar(); }
}

/* =================== Servidor =================== */
if (!Deno.env.get('CORREO_TEST')) Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const db = svc();
  try {
    const b = await req.json().catch(() => ({}));
    const accion = String(b.accion || '');
    // --- quién llama ---
    let quien = '', esCron = false;
    const tk = req.headers.get('x-cron-token');
    if (tk) { const { data } = await db.rpc('correo_cron_ok', { p_token: tk }); if (data !== true) return res({ ok: false, error: 'Token de cron no válido' }, 401); esCron = true; quien = 'cron'; }
    else {
      const auth = req.headers.get('Authorization') || ''; if (!auth.startsWith('Bearer ')) return res({ ok: false, error: 'Sin sesión' }, 401);
      const u = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), { global: { headers: { Authorization: auth } }, db: { schema: 'ami360' }, auth: { persistSession: false } });
      const { data: g } = await u.rpc('es_gerencia'); if (g !== true) return res({ ok: false, error: 'Solo gerencia puede usar los correos institucionales.' }, 403);
      const { data: us } = await u.auth.getUser(); quien = (us && us.user && us.user.email) || 'gerencia';
    }
    if (esCron && !['sync'].includes(accion)) return res({ ok: false, error: 'El cron solo sincroniza.' }, 403);
    const { data: cfg } = await db.from('correo_config').select('*').eq('id', 1).maybeSingle();

    if (accion === 'estado') return res({ ok: true, buzones: BUZONES.map(x => ({ clave: x, direccion: x + '@' + DOMINIO, configurado: !!credenciales(x) })), ia: !!env('ANTHROPIC_API_KEY'), imap: hostImap().join(':'), smtp: hostSmtp().join(':') });

    if (accion === 'sync') {
      const L = b.buzon ? [String(b.buzon)].filter(x => BUZONES.includes(x)) : BUZONES, R = [];
      for (const x of L) R.push(await syncBuzon(db, x, cfg ? cfg.ia_activa !== false : true));
      // Acciones que dejó Claude (o la base) en cola: marcar leído / archivar
      const { data: Q } = await db.from('correo_acciones').select('*').is('hecho_en', null).order('id').limit(30);
      for (const a of Q || []) { try { await aplicarAccion(db, a.mensaje_id, a.accion, a.carpeta, a.pedido_por || 'claude'); await db.from('correo_acciones').update({ hecho_en: new Date().toISOString(), error: null }).eq('id', a.id); } catch (e) { await db.from('correo_acciones').update({ hecho_en: new Date().toISOString(), error: String((e as Error).message).slice(0, 300) }).eq('id', a.id); } }
      // Borradores aprobados por gerencia que aún no salen, y (solo con autoenvío encendido) los de Claude
      let qb = db.from('correo_borradores').select('*').order('id').limit(10);
      qb = cfg && cfg.autoenvio ? qb.or('estado.eq.APROBADO,and(estado.eq.BORRADOR,origen.eq.claude)') : qb.eq('estado', 'APROBADO');
      const { data: BB } = await qb; const env2 = [];
      for (const d of BB || []) { try { await enviar(db, { ...d, borrador_id: d.id, quien: d.aprobado_por || (cfg && cfg.autoenvio ? 'autoenvío' : 'gerencia') }); env2.push(d.id); } catch (e) { await db.from('correo_borradores').update({ estado: 'ERROR', error: String((e as Error).message).slice(0, 300) }).eq('id', d.id); } }
      return res({ ok: true, resultado: R, borradores_enviados: env2 });
    }

    if (accion === 'carpetas') { const im = await abrirBuzon(String(b.buzon)); try { return res({ ok: true, carpetas: await im.carpetas() }); } finally { await im.cerrar(); } }

    if (accion === 'leer') {
      const { m, p, im } = await mensajeCompleto(db, +b.id, b.marcar !== false); await im.cerrar();
      return res({ ok: true, mensaje: { id: m.id, leido: m.leido, de: p.from, para: p.to, cc: p.cc, responder_a: p.replyTo, asunto: p.subject, fecha: p.date, texto: p.text || '', html: p.html || '', adjuntos: p.attachments.map((a, i) => ({ idx: i, nombre: a.filename || 'adjunto', tipo: a.mimeType, tam: (a.content as ArrayBuffer).byteLength, inline: a.disposition === 'inline', cid: a.contentId || null })) } });
    }
    if (accion === 'adjunto') {
      const { p, im } = await mensajeCompleto(db, +b.id, false); await im.cerrar(); const a = p.attachments[+b.idx]; if (!a) throw new Error('No existe ese adjunto.');
      return res({ ok: true, nombre: a.filename || 'adjunto', tipo: a.mimeType, b64: b64bytes(new Uint8Array(a.content as ArrayBuffer)) });
    }
    if (accion === 'marcar') { await aplicarAccion(db, +b.id, b.leido === false ? 'no_leido' : 'leido', undefined, quien); return res({ ok: true }); }
    if (accion === 'archivar') { await aplicarAccion(db, +b.id, 'archivar', undefined, quien); return res({ ok: true }); }
    if (accion === 'mover') { await aplicarAccion(db, +b.id, 'mover', String(b.carpeta || ''), quien); return res({ ok: true }); }
    if (accion === 'enviar') return res(await enviar(db, { buzon: String(b.buzon), para: String(b.para || ''), cc: String(b.cc || ''), asunto: String(b.asunto || ''), cuerpo: String(b.cuerpo || ''), en_respuesta_a: b.en_respuesta_a ? +b.en_respuesta_a : null, reenviar_de: b.reenviar_de ? +b.reenviar_de : null, con_adjuntos: !!b.con_adjuntos, quien }));
    if (accion === 'enviar_borrador') {
      const { data: d } = await db.from('correo_borradores').select('*').eq('id', +b.id).single(); if (!d) throw new Error('No existe el borrador.'); if (d.estado === 'ENVIADO') throw new Error('Ese borrador ya se envió.');
      const x = { ...d, ...(b.cambios || {}) }; return res(await enviar(db, { buzon: x.buzon, para: x.para, cc: x.cc, asunto: x.asunto, cuerpo: x.cuerpo, en_respuesta_a: x.en_respuesta_a, reenviar_de: x.reenviar_de, borrador_id: d.id, quien }));
    }
    if (accion === 'clasificar') {
      const { data: m } = await db.from('correo_mensajes').select('id,de_nombre,de_correo,asunto,texto').eq('id', +b.id).single(); if (!m) throw new Error('No existe el correo.');
      const R = await clasificarIA([{ id: 0, de: (m.de_nombre || '') + ' <' + (m.de_correo || '') + '>', asunto: m.asunto, texto: m.texto || '' }]);
      const r = R && R[0] ? { resumen_ia: String(R[0].resumen || '').slice(0, 160), etiqueta: ETIQUETAS.includes(R[0].etiqueta) ? R[0].etiqueta : 'otro', importante: !!R[0].importante, resumen_origen: 'ia' } : (() => { const x = reglas(m.de_correo || '', m.asunto, m.texto || ''); return { resumen_ia: x.resumen, etiqueta: x.etiqueta, importante: x.importante, resumen_origen: 'reglas' }; })();
      await db.from('correo_mensajes').update(r).eq('id', m.id); return res({ ok: true, ...r });
    }
    return res({ ok: false, error: 'Acción no reconocida' }, 400);
  } catch (e) {
    return res({ ok: false, error: String((e as Error).message || e) }, 200);
  }
});
