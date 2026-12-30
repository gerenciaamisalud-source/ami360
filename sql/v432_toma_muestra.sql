-- v432 · NOTA DE TOMA DE MUESTRA (LABORATORIO CLÍNICO) · 30 dic 2026 · orden de gerencia (Edwin)
-- Qué hace este archivo:
--   Cuando la auxiliar (Lina) o la bacterióloga sangra o recibe la muestra de un paciente, deja una NOTA DE TOMA DE MUESTRA:
--   verificación de la orden médica, identificación con dos identificadores + confirmación verbal, consentimiento cuando aplica,
--   condiciones preanalíticas (ayuno, medicamentos, embarazo/FUM), hora de la toma, tipo de toma, brazo y vena, número de
--   punciones, torniquete, tubos/recipientes obtenidos, complicaciones y conducta, rotulado en presencia del paciente,
--   muestras rechazadas o por repetir, recomendaciones y estado al salir, quién la tomó y la hora real del registro.
--   Si hubo complicación, la nota puede enviarse de una vez a Seguridad del paciente (ami360.cal_eventos, el mismo reporte de Calidad).
--
-- Referencias: Res. 3100 de 2019 (estándares de procesos prioritarios, historia clínica y registros, servicio de toma de muestras
-- de laboratorio clínico), Res. 1995 de 1999 (registros clínicos), Política de Seguridad del Paciente / paquete «Identificación
-- correcta del paciente» y «Procesos seguros en laboratorio clínico» (MinSalud), CLSI GP41 (venopunción: torniquete < 1 min,
-- máximo 2 intentos por funcionario, rotular frente al paciente), Decreto 1543 de 1997 y Res. 2338 de 2013 (VIH: consentimiento
-- informado escrito con asesoría).
--
-- Seguridad: tabla con RLS y REVOKE ALL a anon/authenticated; todo por funciones SECURITY DEFINER con search_path fijo.
-- Nunca se borra: corregir = ANULAR con motivo y hacer una nota nueva. La hora del registro (registrado_en) la pone el servidor.
-- Tablas existentes que se LEEN (no se modifican): lab_flujo, lab_examenes, lab_orden_ctl, lab_devoluciones, atenciones, meta,
-- personal. Se INSERTA en cal_eventos solo si el usuario marca «reportar a Seguridad del paciente».

-- ═════════ TABLA ═════════
create table if not exists ami360.lab_toma_muestra(
  id bigserial primary key,
  fecha date not null,                                   -- día de la comanda (lab_flujo.fecha)
  documento text not null,
  paciente text,
  atencion_ids bigint[],
  -- Orden
  orden_origen text not null check (orden_origen in ('MEDICO','AFUERA','PROPIA','SIN_REGISTRO')),
  orden_quien text,                                      -- médico / entidad que ordena, o «SIN ORDEN MÉDICA»
  orden_verificada boolean not null check (orden_verificada),
  examenes jsonb not null default '[]'::jsonb,           -- ["HEMOGRAMA", ...]
  -- Identificación (dos identificadores + verbal)
  id_nombre boolean not null check (id_nombre),
  id_documento boolean not null check (id_documento),
  id_verbal boolean not null check (id_verbal),
  id_quien text not null default 'PACIENTE' check (id_quien in ('PACIENTE','ACOMPANANTE')),
  acompanante text,
  consentimiento text not null default 'NO_APLICA' check (consentimiento in ('NO_APLICA','VERBAL','ESCRITO')),
  -- Preanalítica
  ayuno text not null default 'NO_REQUIERE' check (ayuno in ('NO_REQUIERE','SI','NO')),
  ayuno_horas numeric check (ayuno_horas is null or ayuno_horas between 0 and 48),
  medicamentos text,
  ultima_dosis text,
  embarazo text not null default 'NO_APLICA' check (embarazo in ('NO_APLICA','NO','SI','NO_SABE')),
  fum date,
  otras_condiciones text,
  -- Toma
  hora_toma timestamptz not null,
  tipos text[] not null,                                 -- VENOSA, CAPILAR, ORINA, HECES, SECRECION, OTRA
  brazo text check (brazo in ('IZQUIERDO','DERECHO','NO_APLICA')),
  sitio text check (sitio in ('CUBITAL_MEDIANA','CEFALICA','BASILICA','DORSO_MANO','DEDO','TALON','NO_APLICA','OTRO')),
  sitio_otro text,
  punciones int not null default 0 check (punciones between 0 and 6),
  torniquete text not null default 'NO_APLICA' check (torniquete in ('MENOS_1','MAS_1','NO_USO','NO_APLICA')),
  muestras jsonb not null default '[]'::jsonb,           -- [{"t":"LILA","n":1}, ...]
  -- Después
  complicaciones text[] not null default array['NINGUNA'],
  conducta text,
  indicaciones boolean not null default false,           -- se le explicó presionar 3-5 min, no doblar el brazo, etc.
  sale_bien boolean not null default true,
  rotulado boolean not null check (rotulado),            -- rotulado verificado en presencia del paciente
  rechazo text not null default 'NINGUNO' check (rechazo in ('NINGUNO','REPETIR','RECHAZADA')),
  rechazo_motivo text,
  observaciones text,
  evento_id bigint,                                      -- ami360.cal_eventos.id si se reportó
  -- Quién y cuándo (no editables)
  tomo_nombre text,
  tomo_id bigint,
  tomo_auth uuid default auth.uid(),
  registrado_en timestamptz not null default now(),
  estado text not null default 'ACTIVA' check (estado in ('ACTIVA','ANULADA')),
  anulada_en timestamptz, anulada_por text, anulada_motivo text,
  cliente_uid text unique
);
create index if not exists lab_toma_muestra_fecha on ami360.lab_toma_muestra(fecha desc);
create index if not exists lab_toma_muestra_doc on ami360.lab_toma_muestra(documento, fecha desc);
create index if not exists lab_toma_muestra_tomo on ami360.lab_toma_muestra(tomo_id, fecha);

alter table ami360.lab_toma_muestra enable row level security;
revoke all on ami360.lab_toma_muestra from public, anon, authenticated;
revoke all on sequence ami360.lab_toma_muestra_id_seq from public, anon, authenticated;

-- ═════════ PERMISOS ═════════
-- Bacteriólogas: la lista que ya usa el 360 en meta.lab_bacteriologas (valor.ids).
create or replace function ami360.tm_es_bact_() returns boolean
language plpgsql stable security definer set search_path = ami360, public as $f$
declare v boolean := false;
begin
  begin
    select exists (select 1 from ami360.meta m, jsonb_array_elements_text(coalesce(m.valor->'ids', '[]'::jsonb)) x
                    where m.clave = 'lab_bacteriologas' and x = ami360.mi_personal_id()::text) into v;
  exception when others then v := false;
  end;
  return coalesce(v, false);
end $f$;
revoke all on function ami360.tm_es_bact_() from public, anon, authenticated;

create or replace function ami360.tm_puede_tomar_() returns boolean
language sql stable security definer set search_path = ami360, public as $f$
  select coalesce(ami360.es_gerencia(), false) or coalesce(ami360.es_rol('LABORATORIO','ENFERMERIA'), false) or ami360.tm_es_bact_() $f$;
revoke all on function ami360.tm_puede_tomar_() from public, anon, authenticated;

create or replace function ami360.tm_puede_ver_() returns boolean
language sql stable security definer set search_path = ami360, public as $f$
  select ami360.tm_puede_tomar_() or coalesce(ami360.es_rol('CALIDAD','MEDICO'), false) $f$;
revoke all on function ami360.tm_puede_ver_() from public, anon, authenticated;

create or replace function ami360.tm_puede_informe_() returns boolean
language sql stable security definer set search_path = ami360, public as $f$
  select coalesce(ami360.es_gerencia(), false) or coalesce(ami360.es_rol('CALIDAD'), false) or ami360.tm_es_bact_() $f$;
revoke all on function ami360.tm_puede_informe_() from public, anon, authenticated;

create or replace function ami360.tm_quien_() returns text
language sql stable security definer set search_path = ami360, public as $f$
  select coalesce((select nombre from ami360.personal where auth_id = auth.uid() and activo limit 1), 'gerencia') $f$;
revoke all on function ami360.tm_quien_() from public, anon, authenticated;

-- ═════════ REGISTRAR ═════════
-- p = { uid, fecha, documento, paciente, atencion_ids:[..], orden_origen, orden_quien, orden_verificada, examenes:[..], examenes_coinciden,
--       id_nombre, id_documento, id_verbal, id_quien, acompanante, consentimiento,
--       ayuno, ayuno_horas, medicamentos, ultima_dosis, embarazo, fum, otras_condiciones,
--       hora_toma, tipos:[..], brazo, sitio, sitio_otro, punciones, torniquete, muestras:[{t,n}],
--       complicaciones:[..], conducta, indicaciones, sale_bien, rotulado, rechazo, rechazo_motivo, observaciones,
--       reportar_evento, evento_dano ('SI'|'NO') }
create or replace function ami360.tm_registrar(p jsonb) returns jsonb
language plpgsql security definer set search_path = ami360, public as $f$
declare
  hoy date := (now() at time zone 'America/Bogota')::date;
  v_id bigint; v_fecha date; v_doc text; v_or text; v_quien text; v_ex jsonb; v_tipos text[]; v_comp text[]; v_mu jsonb;
  v_hora timestamptz; v_pun int; v_cons text; v_rech text; v_ev bigint; v_avisos text[] := array[]::text[]; v_yo text;
  v_vih boolean; v_dev boolean := false; x text; m jsonb; v_obs text;
begin
  if not ami360.tm_puede_tomar_() then raise exception 'Solo laboratorio, toma de muestras o gerencia registran la nota de toma de muestra'; end if;
  if p is null then raise exception 'Faltan los datos'; end if;

  if coalesce(p->>'uid', '') <> '' then
    select id into v_id from ami360.lab_toma_muestra where cliente_uid = p->>'uid';
    if found then return jsonb_build_object('id', v_id, 'repetida', true); end if;
  end if;

  v_doc := trim(coalesce(p->>'documento', ''));
  if length(v_doc) < 3 then raise exception 'Falta el documento del paciente'; end if;
  v_fecha := coalesce(nullif(p->>'fecha', '')::date, hoy);
  if v_fecha > hoy then raise exception 'La fecha de la comanda no puede ser futura'; end if;
  if v_fecha < hoy - 30 then raise exception 'Solo se registran notas de comandas de los últimos 30 días'; end if;

  -- 1 · Orden médica verificada
  if coalesce((p->>'orden_verificada')::boolean, false) is not true then raise exception 'Verifique la orden antes de guardar la nota'; end if;
  if coalesce((p->>'examenes_coinciden')::boolean, false) is not true then
    raise exception 'Si los exámenes no coinciden con la orden, use «↩️ Devolver a recepción» y no tome la muestra hasta que la corrijan';
  end if;
  v_or := upper(coalesce(p->>'orden_origen', ''));
  if v_or not in ('MEDICO','AFUERA','PROPIA','SIN_REGISTRO') then raise exception 'Diga de dónde viene la orden'; end if;
  v_quien := nullif(left(trim(coalesce(p->>'orden_quien', '')), 160), '');
  if v_or in ('MEDICO','AFUERA') and length(coalesce(v_quien, '')) < 3 then raise exception 'Escriba el médico o la entidad que ordena los exámenes'; end if;
  if v_or = 'PROPIA' then v_quien := coalesce(v_quien, 'SIN ORDEN MÉDICA · SOLICITUD DEL PACIENTE'); end if;
  v_ex := case when jsonb_typeof(p->'examenes') = 'array' then p->'examenes' else '[]'::jsonb end;
  if jsonb_array_length(v_ex) = 0 then raise exception 'No hay exámenes en la nota'; end if;

  -- La orden no puede estar devuelta a recepción (control v305). Si las tablas cambian, no frena.
  begin
    select exists (select 1 from ami360.lab_devoluciones d join ami360.atenciones a on a.id = d.atencion_id
                    where a.documento = v_doc and d.fecha = v_fecha and d.estado = 'ABIERTA') into v_dev;
  exception when others then v_dev := false;
  end;
  if v_dev then raise exception 'La orden está DEVUELTA a recepción: espere la corrección antes de tomar la muestra'; end if;

  -- 2 · Identificación
  if coalesce((p->>'id_nombre')::boolean, false) is not true or coalesce((p->>'id_documento')::boolean, false) is not true then
    raise exception 'Confirme los dos identificadores: nombre completo y número de documento';
  end if;
  if coalesce((p->>'id_verbal')::boolean, false) is not true then raise exception 'Falta la confirmación verbal de la identidad'; end if;
  if upper(coalesce(p->>'id_quien', 'PACIENTE')) = 'ACOMPANANTE' and length(trim(coalesce(p->>'acompanante', ''))) < 3 then
    raise exception 'Escriba el nombre y parentesco del acompañante que confirmó la identidad';
  end if;

  -- 3 · Consentimiento (VIH: escrito, Decreto 1543/1997 y Res. 2338/2013)
  v_cons := upper(coalesce(p->>'consentimiento', 'NO_APLICA'));
  select exists (select 1 from jsonb_array_elements_text(v_ex) e where e ~* '\m(VIH|HIV)\M') into v_vih;
  if v_vih and v_cons <> 'ESCRITO' then raise exception 'La prueba de VIH requiere consentimiento informado ESCRITO y asesoría antes de la toma'; end if;

  -- 4 · Toma
  v_hora := coalesce(nullif(p->>'hora_toma', '')::timestamptz, now());
  if v_hora > now() + interval '2 minutes' then raise exception 'La hora de la toma no puede ser futura'; end if;
  if v_hora < now() - interval '12 hours' then raise exception 'La hora de la toma no puede ser de hace más de 12 horas. Si es más vieja, escríbalo en observaciones'; end if;
  v_tipos := array(select upper(t) from jsonb_array_elements_text(coalesce(p->'tipos', '[]'::jsonb)) t);
  if cardinality(v_tipos) = 0 then raise exception 'Escoja el tipo de toma'; end if;
  foreach x in array v_tipos loop
    if x not in ('VENOSA','CAPILAR','ORINA','HECES','SECRECION','OTRA') then raise exception 'Tipo de toma no válido: %', x; end if;
  end loop;
  v_pun := coalesce(nullif(p->>'punciones', '')::int, 0);
  if ('VENOSA' = any(v_tipos) or 'CAPILAR' = any(v_tipos)) then
    if v_pun < 1 then raise exception 'Escriba cuántas punciones se hicieron'; end if;
    if coalesce(p->>'brazo', '') = '' or coalesce(p->>'sitio', '') = '' then raise exception 'Escoja el brazo y el sitio de la punción'; end if;
  end if;
  if upper(coalesce(p->>'sitio', '')) = 'OTRO' and length(trim(coalesce(p->>'sitio_otro', ''))) < 3 then raise exception 'Escriba cuál fue el sitio de la punción'; end if;
  v_obs := nullif(left(trim(coalesce(p->>'observaciones', '')), 1000), '');
  if v_pun > 2 then
    if length(coalesce(v_obs, '')) < 5 then raise exception 'Con más de 2 punciones explique en observaciones qué pasó (la norma recomienda máximo 2 intentos por funcionario)'; end if;
    v_avisos := array_append(v_avisos, 'Más de 2 punciones: la norma recomienda que después de 2 intentos fallidos tome otra persona.'::text);
  end if;
  if upper(coalesce(p->>'torniquete', '')) = 'MAS_1' then v_avisos := array_append(v_avisos, 'Torniquete más de 1 minuto: puede alterar potasio, proteínas y hematocrito; avise a la bacterióloga.'::text); end if;
  if upper(coalesce(p->>'ayuno', '')) = 'NO' then v_avisos := array_append(v_avisos, 'Paciente sin el ayuno pedido: quedó anotado para que la bacterióloga lo tenga en cuenta.'::text); end if;

  v_mu := '[]'::jsonb;
  for m in select * from jsonb_array_elements(case when jsonb_typeof(p->'muestras') = 'array' then p->'muestras' else '[]'::jsonb end) loop
    if upper(coalesce(m->>'t', '')) not in ('ROJO','AMARILLO','LILA','AZUL','GRIS','VERDE','ORINA','HECES','HISOPO','LAMINA','OTRO') then raise exception 'Recipiente no válido: %', m->>'t'; end if;
    if coalesce(nullif(m->>'n', '')::int, 0) not between 1 and 10 then raise exception 'Cantidad no válida en %', m->>'t'; end if;
    v_mu := v_mu || jsonb_build_object('t', upper(m->>'t'), 'n', (m->>'n')::int);
  end loop;
  v_rech := upper(coalesce(p->>'rechazo', 'NINGUNO'));
  if v_rech not in ('NINGUNO','REPETIR','RECHAZADA') then raise exception 'Estado de la muestra no válido'; end if;
  if v_rech <> 'NINGUNO' and length(trim(coalesce(p->>'rechazo_motivo', ''))) < 3 then raise exception 'Escriba por qué se rechaza o se repite la muestra'; end if;
  if jsonb_array_length(v_mu) = 0 and v_rech = 'NINGUNO' then raise exception 'Marque los tubos o recipientes obtenidos (o diga que la muestra queda por repetir)'; end if;

  -- 5 · Complicaciones
  v_comp := array(select upper(t) from jsonb_array_elements_text(coalesce(p->'complicaciones', '["NINGUNA"]'::jsonb)) t);
  if cardinality(v_comp) = 0 then v_comp := array['NINGUNA']; end if;
  foreach x in array v_comp loop
    if x not in ('NINGUNA','HEMATOMA','VASOVAGAL','PUNCION_FALLIDA','DOLOR_INTENSO','SANGRADO_PROLONGADO','PARESTESIA','PUNCION_ARTERIAL','ALERGIA','OTRA') then raise exception 'Complicación no válida: %', x; end if;
  end loop;
  if 'NINGUNA' = any(v_comp) and cardinality(v_comp) > 1 then raise exception 'Marque «Ninguna» o las complicaciones, no las dos'; end if;
  if not ('NINGUNA' = any(v_comp)) and length(trim(coalesce(p->>'conducta', ''))) < 5 then raise exception 'Escriba la conducta: qué se hizo con la complicación'; end if;

  if coalesce((p->>'rotulado')::boolean, false) is not true then raise exception 'Confirme que rotuló las muestras en presencia del paciente'; end if;

  v_yo := ami360.tm_quien_();
  insert into ami360.lab_toma_muestra (fecha, documento, paciente, atencion_ids, orden_origen, orden_quien, orden_verificada, examenes,
    id_nombre, id_documento, id_verbal, id_quien, acompanante, consentimiento,
    ayuno, ayuno_horas, medicamentos, ultima_dosis, embarazo, fum, otras_condiciones,
    hora_toma, tipos, brazo, sitio, sitio_otro, punciones, torniquete, muestras,
    complicaciones, conducta, indicaciones, sale_bien, rotulado, rechazo, rechazo_motivo, observaciones,
    tomo_nombre, tomo_id, cliente_uid)
  values (v_fecha, v_doc, nullif(left(trim(coalesce(p->>'paciente', '')), 160), ''),
    array(select (t)::bigint from jsonb_array_elements_text(case when jsonb_typeof(p->'atencion_ids') = 'array' then p->'atencion_ids' else '[]'::jsonb end) t where t ~ '^\d+$'),
    v_or, v_quien, true, v_ex,
    true, true, true, case when upper(coalesce(p->>'id_quien', '')) = 'ACOMPANANTE' then 'ACOMPANANTE' else 'PACIENTE' end,
    nullif(left(trim(coalesce(p->>'acompanante', '')), 160), ''), v_cons,
    upper(coalesce(nullif(p->>'ayuno', ''), 'NO_REQUIERE')), nullif(p->>'ayuno_horas', '')::numeric,
    nullif(left(trim(coalesce(p->>'medicamentos', '')), 400), ''), nullif(left(trim(coalesce(p->>'ultima_dosis', '')), 120), ''),
    upper(coalesce(nullif(p->>'embarazo', ''), 'NO_APLICA')), nullif(p->>'fum', '')::date, nullif(left(trim(coalesce(p->>'otras_condiciones', '')), 400), ''),
    v_hora, v_tipos, nullif(upper(coalesce(p->>'brazo', '')), ''), nullif(upper(coalesce(p->>'sitio', '')), ''), nullif(left(trim(coalesce(p->>'sitio_otro', '')), 80), ''),
    v_pun, upper(coalesce(nullif(p->>'torniquete', ''), 'NO_APLICA')), v_mu,
    v_comp, nullif(left(trim(coalesce(p->>'conducta', '')), 600), ''), coalesce((p->>'indicaciones')::boolean, false), coalesce((p->>'sale_bien')::boolean, true),
    true, v_rech, nullif(left(trim(coalesce(p->>'rechazo_motivo', '')), 300), ''), v_obs,
    v_yo, ami360.mi_personal_id(), nullif(p->>'uid', ''))
  returning id into v_id;

  -- 6 · Reporte a Seguridad del paciente (mismo destino que el botón de Calidad: cal_eventos)
  if not ('NINGUNA' = any(v_comp)) and coalesce((p->>'reportar_evento')::boolean, false) then
    begin
      insert into ami360.cal_eventos (tipo, servicio, fecha_evento, que, paciente, accion, anonimo, reporto, extra)
      values (case when upper(coalesce(p->>'evento_dano', '')) = 'SI' then 'Evento adverso' else 'Incidente' end,
              'Laboratorio', (v_hora at time zone 'America/Bogota')::date,
              'Toma de muestra: ' || array_to_string(v_comp, ', ') || ' · ' || v_pun || ' punción(es)' || coalesce(' · ' || v_obs, ''),
              coalesce(nullif(p->>'paciente', ''), '') || ' · ' || v_doc, nullif(trim(coalesce(p->>'conducta', '')), ''), false, v_yo,
              jsonb_build_object('categoria', 'MUESTRAS', 'dano', case when upper(coalesce(p->>'evento_dano', '')) = 'SI' then 'SI' else 'NO' end,
                                 'via', 'nota de toma de muestra v432', 'toma_id', v_id, 'hora', to_char(v_hora at time zone 'America/Bogota', 'HH24:MI')))
      returning id into v_ev;
      update ami360.lab_toma_muestra set evento_id = v_ev where id = v_id;
    exception when others then
      v_avisos := array_append(v_avisos, ('No se pudo enviar a Seguridad del paciente (' || sqlerrm || '). Repórtelo con el botón ⚠️ de Inicio.')::text);
    end;
  end if;

  return jsonb_build_object('id', v_id, 'evento_id', v_ev, 'avisos', to_jsonb(v_avisos));
end $f$;
revoke all on function ami360.tm_registrar(jsonb) from public, anon;
grant execute on function ami360.tm_registrar(jsonb) to authenticated;

-- ═════════ ANULAR (nunca se borra) ═════════
-- Quien la tomó puede anular su propia nota dentro de las 24 h; después, solo gerencia.
create or replace function ami360.tm_anular(p_id bigint, p_motivo text) returns jsonb
language plpgsql security definer set search_path = ami360, public as $f$
declare r ami360.lab_toma_muestra;
begin
  select * into r from ami360.lab_toma_muestra where id = p_id for update;
  if not found then raise exception 'No encontré la nota'; end if;
  if r.estado = 'ANULADA' then raise exception 'La nota ya está anulada'; end if;
  if not (coalesce(ami360.es_gerencia(), false) or (r.tomo_auth = auth.uid() and r.registrado_en > now() - interval '24 hours')) then
    raise exception 'Solo quien tomó la muestra (en las primeras 24 horas) o gerencia anulan la nota';
  end if;
  if length(trim(coalesce(p_motivo, ''))) < 5 then raise exception 'Escriba el motivo de la anulación'; end if;
  update ami360.lab_toma_muestra set estado = 'ANULADA', anulada_en = now(), anulada_por = ami360.tm_quien_(), anulada_motivo = left(trim(p_motivo), 300) where id = p_id;
  return jsonb_build_object('id', p_id, 'estado', 'ANULADA');
end $f$;
revoke all on function ami360.tm_anular(bigint, text) from public, anon;
grant execute on function ami360.tm_anular(bigint, text) to authenticated;

-- ═════════ CONSULTAS ═════════
-- Nota completa
create or replace function ami360.tm_ver(p_id bigint) returns jsonb
language plpgsql stable security definer set search_path = ami360, public as $f$
declare v jsonb;
begin
  if not ami360.tm_puede_ver_() then raise exception 'Sin permiso para ver notas de toma de muestra'; end if;
  select to_jsonb(t) - 'tomo_auth' - 'cliente_uid' into v from ami360.lab_toma_muestra t where id = p_id;
  if v is null then raise exception 'No encontré la nota'; end if;
  return v;
end $f$;
revoke all on function ami360.tm_ver(bigint) from public, anon;
grant execute on function ami360.tm_ver(bigint) to authenticated;

-- Historial de un paciente (las últimas 60, también las anuladas para la trazabilidad)
create or replace function ami360.tm_paciente(p_doc text) returns jsonb
language plpgsql stable security definer set search_path = ami360, public as $f$
begin
  if not ami360.tm_puede_ver_() then raise exception 'Sin permiso para ver notas de toma de muestra'; end if;
  return coalesce((select jsonb_agg(to_jsonb(t) - 'tomo_auth' - 'cliente_uid' order by t.registrado_en desc)
                     from (select * from ami360.lab_toma_muestra where documento = trim(p_doc) order by registrado_en desc limit 60) t), '[]'::jsonb);
end $f$;
revoke all on function ami360.tm_paciente(text) from public, anon;
grant execute on function ami360.tm_paciente(text) to authenticated;

-- Día del laboratorio: notas del día, órdenes (para prellenar) y antecedentes de toma difícil de esos pacientes
create or replace function ami360.tm_dia(p_fecha date) returns jsonb
language plpgsql stable security definer set search_path = ami360, public as $f$
declare v_notas jsonb; v_ord jsonb := '[]'::jsonb; v_com jsonb := '[]'::jsonb; v_ant jsonb; v_aviso text;
begin
  if not ami360.tm_puede_ver_() then raise exception 'Sin permiso para ver notas de toma de muestra'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'documento', documento, 'paciente', paciente, 'hora_toma', hora_toma, 'registrado_en', registrado_en,
           'punciones', punciones, 'tipos', tipos, 'complicaciones', complicaciones, 'rechazo', rechazo, 'muestras', muestras, 'tomo_nombre', tomo_nombre,
           'estado', estado, 'evento_id', evento_id, 'mia', tomo_auth = auth.uid()) order by registrado_en), '[]'::jsonb)
    into v_notas from ami360.lab_toma_muestra where fecha = p_fecha;

  begin
    select coalesce(jsonb_agg(jsonb_build_object('documento', f.documento, 'paciente', f.paciente, 'muestra_en', f.muestra_en)), '[]'::jsonb)
      into v_com from ami360.lab_flujo f where f.fecha = p_fecha and f.enviado_en is not null;
  exception when others then v_aviso := 'lab_flujo: ' || sqlerrm;
  end;

  begin
    with g as (select a.documento, array_agg(a.id order by a.id) ids from ami360.atenciones a
                where a.fecha = p_fecha and a.seccion = 'LABORATORIO' and a.estado is distinct from 'ANULADA' group by a.documento)
    select coalesce(jsonb_agg(jsonb_build_object(
             'documento', g.documento, 'atencion_ids', to_jsonb(g.ids),
             'origen', (select c.origen from ami360.lab_orden_ctl c where c.atencion_id = any(g.ids) order by c.atencion_id limit 1),
             'estado', (select c.estado from ami360.lab_orden_ctl c where c.atencion_id = any(g.ids) order by c.atencion_id limit 1),
             'devuelta', exists (select 1 from ami360.lab_devoluciones d where d.atencion_id = any(g.ids) and d.estado = 'ABIERTA'),
             'examenes', (select jsonb_agg(distinct x.examen) from ami360.lab_examenes x where x.fecha = p_fecha and x.documento = g.documento and x.resultado is distinct from 'ANULADO'))), '[]'::jsonb)
      into v_ord from g;
  exception when others then v_aviso := coalesce(v_aviso || ' · ', '') || 'órdenes: ' || sqlerrm;
  end;

  -- Antecedente: en tomas anteriores (otro día) hubo más de 1 punción o alguna complicación
  begin
  select coalesce(jsonb_agg(jsonb_build_object('documento', documento, 'fecha', fecha, 'punciones', punciones, 'complicaciones', complicaciones, 'sitio', sitio, 'brazo', brazo, 'observaciones', observaciones)), '[]'::jsonb)
    into v_ant from (
      select distinct on (t.documento) t.* from ami360.lab_toma_muestra t
       where t.estado = 'ACTIVA' and t.fecha < p_fecha and (t.punciones > 1 or not ('NINGUNA' = any(t.complicaciones)))
         and t.documento in (select distinct documento from ami360.lab_toma_muestra where fecha = p_fecha
                             union select distinct documento from ami360.atenciones where fecha = p_fecha and seccion = 'LABORATORIO')
       order by t.documento, t.registrado_en desc) z;
  exception when others then v_ant := '[]'::jsonb; v_aviso := coalesce(v_aviso || ' · ', '') || 'antecedentes: ' || sqlerrm;
  end;

  return jsonb_build_object('notas', v_notas, 'comandas', v_com, 'ordenes', v_ord, 'antecedentes', coalesce(v_ant, '[]'::jsonb), 'aviso', v_aviso,
                            'puede_tomar', ami360.tm_puede_tomar_(), 'puede_informe', ami360.tm_puede_informe_(), 'gerencia', coalesce(ami360.es_gerencia(), false));
end $f$;
revoke all on function ami360.tm_dia(date) from public, anon;
grant execute on function ami360.tm_dia(date) to authenticated;

-- ═════════ INFORME PARA GERENCIA Y CALIDAD ═════════
create or replace function ami360.tm_informe(p_desde date, p_hasta date) returns jsonb
language plpgsql stable security definer set search_path = ami360, public as $f$
declare v jsonb; v_cob jsonb;
begin
  if not ami360.tm_puede_informe_() then raise exception 'El informe de toma de muestras es para gerencia, calidad y la bacterióloga'; end if;
  if p_desde is null or p_hasta is null or p_hasta < p_desde then raise exception 'Revise las fechas'; end if;
  if p_hasta - p_desde > 400 then raise exception 'Máximo 400 días por informe'; end if;

  with t as (select * from ami360.lab_toma_muestra where fecha between p_desde and p_hasta and estado = 'ACTIVA'),
       pun as (select * from t where punciones > 0),
       c as (select x as comp, count(*) n from t, unnest(t.complicaciones) x where x <> 'NINGUNA' group by x)
  select jsonb_build_object(
    'desde', p_desde, 'hasta', p_hasta,
    'total', (select count(*) from t),
    'pacientes', (select count(distinct documento) from t),
    'anuladas', (select count(*) from ami360.lab_toma_muestra where fecha between p_desde and p_hasta and estado = 'ANULADA'),
    'prom_punciones', (select round(avg(punciones)::numeric, 2) from pun),
    'pct_una_puncion', (select round(100.0 * count(*) filter (where punciones = 1) / nullif(count(*), 0), 1) from pun),
    'pct_mas2', (select round(100.0 * count(*) filter (where punciones > 2) / nullif(count(*), 0), 1) from pun),
    'pct_complicaciones', (select round(100.0 * count(*) filter (where not ('NINGUNA' = any(complicaciones))) / nullif(count(*), 0), 1) from t),
    'pct_rechazo', (select round(100.0 * count(*) filter (where rechazo <> 'NINGUNO') / nullif(count(*), 0), 1) from t),
    'pct_torniquete_largo', (select round(100.0 * count(*) filter (where torniquete = 'MAS_1') / nullif(count(*) filter (where torniquete in ('MENOS_1','MAS_1')), 0), 1) from t),
    'sin_ayuno', (select count(*) from t where ayuno = 'NO'),
    'eventos_reportados', (select count(*) from t where evento_id is not null),
    'por_dia', (select coalesce(jsonb_agg(d order by d.fecha), '[]'::jsonb) from (
        select fecha, count(*) n, round(avg(nullif(punciones, 0))::numeric, 2) prom,
               count(*) filter (where not ('NINGUNA' = any(complicaciones))) compl, count(*) filter (where rechazo <> 'NINGUNO') rech
          from t group by fecha) d),
    'por_funcionario', (select coalesce(jsonb_agg(f order by f.n desc), '[]'::jsonb) from (
        select coalesce(tomo_nombre, '—') nombre, count(*) n, round(avg(nullif(punciones, 0))::numeric, 2) prom,
               count(*) filter (where punciones > 2) mas2,
               count(*) filter (where not ('NINGUNA' = any(complicaciones))) compl,
               round(100.0 * count(*) filter (where not ('NINGUNA' = any(complicaciones))) / nullif(count(*), 0), 1) pct,
               count(*) filter (where rechazo <> 'NINGUNO') rech
          from t group by coalesce(tomo_nombre, '—')) f),
    'por_complicacion', (select coalesce(jsonb_agg(jsonb_build_object('c', comp, 'n', n) order by n desc), '[]'::jsonb) from c),
    'rechazos', (select coalesce(jsonb_agg(r order by r.n desc), '[]'::jsonb) from (select rechazo, coalesce(rechazo_motivo, '—') motivo, count(*) n from t where rechazo <> 'NINGUNO' group by rechazo, coalesce(rechazo_motivo, '—')) r),
    'por_origen', (select coalesce(jsonb_object_agg(orden_origen, n), '{}'::jsonb) from (select orden_origen, count(*) n from t group by orden_origen) o)
  ) into v;

  -- Cobertura: comandas con la toma de muestra firmada vs. las que tienen nota (adherencia al registro)
  begin
    select jsonb_build_object('comandas_firmadas', count(*), 'con_nota', count(*) filter (where exists (
             select 1 from ami360.lab_toma_muestra t where t.fecha = f.fecha and t.documento = f.documento and t.estado = 'ACTIVA')))
      into v_cob from ami360.lab_flujo f where f.fecha between p_desde and p_hasta and f.muestra_en is not null;
  exception when others then v_cob := jsonb_build_object('error', sqlerrm);
  end;
  return v || jsonb_build_object('cobertura', v_cob);
end $f$;
revoke all on function ami360.tm_informe(date, date) from public, anon;
grant execute on function ami360.tm_informe(date, date) to authenticated;

-- ═════════ PRUEBAS SUGERIDAS (no se ejecutan solas) ═════════
-- select ami360.tm_dia(current_date);
-- select ami360.tm_informe(current_date - 30, current_date);
-- Como usuario de laboratorio, desde el 360: registrar una nota de prueba y luego anularla con motivo «prueba del sistema».
