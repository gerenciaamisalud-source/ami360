-- v362b · 29 dic 2026 · Calidad de historias: psicología con su propia regla (ya aplicado en Supabase).
-- Causa: ami360.ag_hc_faltan_ exigía a todas las especialidades los campos de medicina general
-- (alergias, medicamentos que toma, examen físico, enfermedad actual, análisis, signos de alarma).
-- Psicología (Res. 1995/1999 y plantilla de psicología del 360) ahora pasa por ag_hc_faltan_psi_.
-- Medicina general y demás especialidades: sin cambio. Respaldo: ami360.bk_20261229_hc_psico (RLS activo).

create or replace function ami360.ag_hc_faltan_psi_(h ami360.historias) returns text[] language sql stable set search_path to 'ami360' as $f$
with v as (select h.contenido c, case when jsonb_typeof(h.contenido->'esp') = 'object' then h.contenido->'esp' else '{}'::jsonb end e)
select array_remove(array[
  case when ag_vacio_(c->>'motivo') then 'motivo de consulta' end,
  case when e->>'modo' = 'sesion' and ag_vacio_(e->>'ses_tema') then 'lo trabajado en la sesión' end,
  case when coalesce(e->>'modo','') <> 'sesion' and ag_vacio_(c->>'enfermedad_actual') then 'historia del problema actual' end,
  case when coalesce(e->>'modo','') <> 'sesion' and ag_vacio_(c#>>'{antecedentes,personales}') and ag_vacio_(e->>'previo_psi') and ag_vacio_(e->>'familiograma')
       and not exists (select 1 from jsonb_object_keys(e) k where k like 'areas~%' and not ag_vacio_(e->>k)) then 'antecedentes o historia personal' end,
  case when coalesce(e->>'modo','') <> 'sesion' and not exists (select 1 from jsonb_object_keys(e) k where k like 'mental~%' and not ag_vacio_(e->>k)) then 'examen mental' end,
  case when coalesce(e->>'modo','') <> 'sesion' and ag_vacio_(c->>'analisis') then 'análisis' end,
  case when ag_vacio_(e->>'r_suicida') then 'valoración del riesgo suicida' end,
  case when ag_vacio_(c#>>'{diagnosticos,0,cie10}') then 'diagnóstico CIE-10' end,
  case when ag_vacio_(c->>'plan') and ag_vacio_(e->>'objetivos') and ag_vacio_(e->>'tareas') then 'plan' end,
  case when ag_vacio_(c#>>'{rips,tipo}') or ag_vacio_(c#>>'{rips,causa}') or ag_vacio_(c#>>'{rips,finalidad}') then 'datos RIPS' end,
  case when ag_vacio_(c->>'control') and ag_vacio_(c#>>'{proxima,puesto}') and coalesce(c->>'plan', '') !~* 'control|cita|seguimiento|revalora|sesi' then 'control' end
], null) from v $f$;

-- ag_hc_faltan_ se parchó para desviar psicología (el resto del arreglo quedó igual):
--   select case when h.especialidad ~* '^psicolog' then ag_hc_faltan_psi_(h) else array_remove(array[ ...igual... ], null) end
do $d$ declare s text := pg_get_functiondef('ami360.ag_hc_faltan_'::regproc); begin
  if position('ag_hc_faltan_psi_' in s) = 0 then
    s := regexp_replace(s, '\$function\$\s*select\s+array_remove\(array\[', '$function$ select case when h.especialidad ~* ''^psicolog'' then ag_hc_faltan_psi_(h) else array_remove(array[');
    s := regexp_replace(s, '\], null\)\s*\$function\$\s*$', '], null) end $function$');
    if position('ag_hc_faltan_psi_' in s) = 0 or position('null) end $function$' in s) = 0 then raise exception 'no pude parchar'; end if;
    execute s;
  end if; end $d$;
