-- v350 · 28-dic-2026 · Revisión automática del RIPS en el servidor + datos RIPS del catálogo desde el INVIMA. Ya aplicado.
-- (registro de lo ejecutado en el editor SQL; no lleva claves: el token del cron sale del vault)

-- ===== 1. Revisión automática del RIPS (afacturar · acción rips_pendientes) =====
create or replace function ami360.rips_auto_cron_(p_body jsonb default '{"accion":"rips_pendientes"}'::jsonb)
returns bigint language plpgsql security definer set search_path = ami360, public as $f$
begin
  return net.http_post(
    url := 'https://mxhhkiwnybbdwnabmkbu.supabase.co/functions/v1/afacturar',
    headers := jsonb_build_object('Content-Type','application/json','x-cron-token',(select decrypted_secret from vault.decrypted_secrets where name = 'ami360_cron_token')),
    body := p_body, timeout_milliseconds := 280000);
end $f$;
revoke all on function ami360.rips_auto_cron_(jsonb) from public, anon, authenticated;
-- Prueba en seco: select ami360.rips_auto_cron_('{"accion":"rips_pendientes","seco":true}'::jsonb);
-- Cada 10 minutos de 6:00 a. m. a 10:00 p. m. hora Colombia (UTC-5)
select cron.schedule('ami360_rips_auto', '*/10 0-2,11-23 * * *', 'select ami360.rips_auto_cron_()');
select cron.schedule('ami360_rips_auto_22h', '0 3 * * *', 'select ami360.rips_auto_cron_()');
-- Apagar: select cron.unschedule('ami360_rips_auto'); select cron.unschedule('ami360_rips_auto_22h');

-- FEV de salud sin RIPS generado: el 360 (sesión de gerencia o administrativo) las genera solo; el servidor las envía
create or replace function ami360.rips_sin_generar() returns bigint[] language sql stable security definer set search_path = ami360 as $f$
  select case when not es_rol('GERENCIA','ADMINISTRATIVO') then '{}'::bigint[] else coalesce((
    select array_agg(fac_id order by id) from (select d.id, d.fac_id from fe_documentos d
     where d.ambiente = 'produccion' and d.estado = 'ACEPTADA' and d.fev_salud is true and d.cuv is null and d.cufe is not null and d.fac_id is not null
       and d.creado < now() - interval '10 minutes'
       and not exists (select 1 from rips_facturas r where r.fac_id = d.fac_id and (r.rips is not null or r.estado in ('VALIDADO','ENVIADO','NO_APLICA','CON_ERRORES')))
     order by d.id limit 10) z), '{}'::bigint[]) end
$f$;
revoke all on function ami360.rips_sin_generar() from public, anon;
grant execute on function ami360.rips_sin_generar() to authenticated;

-- ===== 2. Catálogo: concentración, unidad de medida (UMM), forma farmacéutica (FFM) y unidad mínima de dispensación (UPR) =====
create table ami360.bk_med_codigos_20261228cum as select * from ami360.med_codigos;   -- respaldo (1066 filas)
alter table ami360.bk_med_codigos_20261228cum enable row level security;
revoke all on ami360.bk_med_codigos_20261228cum from anon, authenticated;
alter table ami360.med_codigos add column if not exists rips_conc integer, add column if not exists rips_umm text, add column if not exists rips_ffm text,
  add column if not exists rips_upr text, add column if not exists rips_cum text, add column if not exists rips_ium text, add column if not exists rips_fuente text, add column if not exists rips_en timestamptz;
-- rips_cum = CUM al que corresponden los códigos: si med_cum_cargar cambia el CUM, el 360 deja de usarlos (rips_insumos solo los manda si rips_cum = cum).
create table if not exists ami360.med_rips_revision (codigo text primary key, cum text, producto text, motivo text not null, creado timestamptz not null default now(), revisado_por text, revisado_en timestamptz);
alter table ami360.med_rips_revision enable row level security;
revoke all on ami360.med_rips_revision from anon;
grant select on ami360.med_rips_revision to authenticated;
create policy med_rips_revision_ver on ami360.med_rips_revision for select to authenticated using (ami360.es_rol('GERENCIA','ADMINISTRATIVO','CALIDAD'));
-- Llenado (28-dic-2026): solo productos con CUM cruzado por expediente y consecutivo exactos (cum_ok, sin duda), un solo principio activo, y que en la
-- tabla IUM del SISPRO tengan registros con el mismo principio, la misma concentración y una sola forma farmacéutica compatible con la del INVIMA.
-- UPR por la unidad de referencia del INVIMA (FRASCO -> 13). Resultado: 296 productos completos; el resto quedó en med_rips_revision con el motivo.
-- (el JSON con los valores se cargó desde el navegador; no se repite aquí)

-- rips_insumos: el objeto 'cum' de cada producto ahora trae conc, umm, ffm y upr (solo si rips_cum = cum)
do $do$ declare d text; a text := $a$jsonb_build_object('cum',m.cum,'duda',m.duda)$a$; begin d:=pg_get_functiondef('ami360.rips_insumos'::regproc); if position(a in d)=0 then raise exception 'no encontrado'; end if; d:=replace(d, a, $b$jsonb_build_object('cum',m.cum,'duda',m.duda,'conc',case when m.rips_cum=m.cum then m.rips_conc end,'umm',case when m.rips_cum=m.cum then m.rips_umm end,'ffm',case when m.rips_cum=m.cum then m.rips_ffm end,'upr',case when m.rips_cum=m.cum then m.rips_upr end)$b$); execute d; end $do$;
