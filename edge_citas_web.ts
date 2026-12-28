// AMI SALUD 360 · citas-web (28-dic-2026)
// Registro directo de solicitudes de cita de la página (amisaludips.com) y de la asistente de WhatsApp
// en ami360.citas, sin pasar por la hoja ni por el espejo del 360 viejo.
// POST JSON (o text/plain con JSON): { especialidad, paciente, documento, celular, fecha?, hora?, correo?, motivo?, notas?, origen?, web_hp? }
// La especialidad se acepta con cualquier nombre parecido («Médico general», «consulta general»…): la base la convierte al nombre oficial.
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ ok: false, error: "Use POST" }, 405);
  let p: Record<string, unknown> = {};
  try { p = JSON.parse(await req.text() || "{}"); } catch { return json({ ok: false, error: "Datos no válidos" }, 400); }
  if (String(p.web_hp ?? "").trim()) return json({ ok: true, codigo: "OK" }); // trampa para robots
  const campos = ["especialidad", "paciente", "documento", "celular", "fecha", "hora", "correo", "motivo", "notas", "origen"];
  const d: Record<string, string> = {};
  for (const k of campos) if (p[k] != null) d[k] = String(p[k]).slice(0, 400);
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { db: { schema: "ami360" } });
  const { data, error } = await sb.rpc("cita_web_crear", { p: d });
  if (error) { console.error("cita_web_crear", error); return json({ ok: false, error: "No se pudo registrar la cita. Intente de nuevo." }, 500); }
  return json(data);
});
