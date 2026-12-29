-- v353 · CONVOCATORIAS LABORALES (28-dic-2026)
-- Postulación en línea desde amisaludips.com/convocatorias (convocatorias.html): el aspirante sube la hoja de vida (PDF)
-- a un bucket PRIVADO (solo puede subir, no ver ni listar) y llama a conv_postular, que valida, frena el spam,
-- califica el cuestionario de aptitudes y el perfil, guarda y avisa a gerencia por el canal GERENCIA de Mensajes.
-- Solo gerencia lee las postulaciones (RLS) y abre las hojas de vida con URL firmada.
-- Tablas nuevas, nada existente se modifica: no requiere respaldo de datos.

create table if not exists ami360.conv_convocatorias (
  id bigint generated always as identity primary key,
  slug text unique not null,
  titulo text not null,
  cargos jsonb not null,
  resumen text,
  requisitos jsonb,
  condiciones jsonb,
  estado text not null default 'ABIERTA' check (estado in ('ABIERTA','CERRADA','BORRADOR')),
  abre date not null default current_date,
  cierra date,
  creado timestamptz not null default now()
);
alter table ami360.conv_convocatorias enable row level security;

create table if not exists ami360.conv_preguntas (
  id bigint generated always as identity primary key,
  convocatoria_id bigint not null references ami360.conv_convocatorias(id) on delete cascade,
  cargo text not null,
  orden int not null default 0,
  area text,
  texto text not null,
  opciones jsonb not null,
  correcta int not null,
  puntos int not null default 1
);
alter table ami360.conv_preguntas enable row level security;

create table if not exists ami360.conv_postulaciones (
  id bigint generated always as identity primary key,
  convocatoria_id bigint not null references ami360.conv_convocatorias(id),
  codigo text unique,
  cargo text not null,
  nombre text not null,
  documento text not null,
  celular text not null,
  correo text,
  municipio text,
  titulo_estado text,
  titulo_nombre text,
  institucion text,
  rethus_estado text,
  rethus_numero text,
  experiencia_meses int,
  experiencia text,
  cursos jsonb,
  disponibilidad text,
  aspiracion text,
  presentacion text,
  cv_path text not null,
  diplomas_path text,
  respuestas jsonb,
  puntaje_test numeric,
  puntaje_perfil numeric,
  puntaje_total numeric,
  correctas int,
  total_preguntas int,
  estado text not null default 'NUEVO' check (estado in ('NUEVO','PRESELECCIONADO','ENTREVISTA','DESCARTADO','CONTRATADO')),
  notas text,
  autoriza_datos boolean not null,
  autoriza_texto text,
  autoriza_en timestamptz not null default now(),
  ip_hash text,
  creado timestamptz not null default now(),
  actualizado timestamptz,
  actualizado_por text,
  unique (convocatoria_id, documento)
);
alter table ami360.conv_postulaciones enable row level security;

revoke all on ami360.conv_convocatorias, ami360.conv_preguntas, ami360.conv_postulaciones from anon;
grant select on ami360.conv_convocatorias, ami360.conv_preguntas to authenticated;
grant select, update on ami360.conv_postulaciones to authenticated;

create policy conv_conv_ger on ami360.conv_convocatorias for select to authenticated using (ami360.es_rol('GERENCIA'));
create policy conv_preg_ger on ami360.conv_preguntas for select to authenticated using (ami360.es_rol('GERENCIA'));
create policy conv_post_ver on ami360.conv_postulaciones for select to authenticated using (ami360.es_rol('GERENCIA'));
create policy conv_post_cambiar on ami360.conv_postulaciones for update to authenticated using (ami360.es_rol('GERENCIA')) with check (ami360.es_rol('GERENCIA'));

-- Bucket privado para hojas de vida y diplomas (5 MB, PDF o foto)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('convocatorias','convocatorias', false, 5242880, array['application/pdf','image/jpeg','image/png'])
on conflict (id) do nothing;

-- Freno de subidas: máximo 40 archivos cada 10 minutos y 300 al día en todo el bucket
create or replace function ami360.conv_subida_ok()
returns boolean language sql stable security definer set search_path = storage, public as $f$
  select (select count(*) from storage.objects where bucket_id = 'convocatorias' and created_at > now() - interval '10 minutes') < 40
     and (select count(*) from storage.objects where bucket_id = 'convocatorias' and created_at > now() - interval '1 day') < 300
     and exists (select 1 from ami360.conv_convocatorias where estado = 'ABIERTA');
$f$;
revoke all on function ami360.conv_subida_ok() from public;
grant execute on function ami360.conv_subida_ok() to anon, authenticated;

create policy conv_subir_publico on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'convocatorias' and (storage.foldername(name))[1] = 'postulaciones' and ami360.conv_subida_ok());
create policy conv_ver_gerencia on storage.objects for select to authenticated
  using (bucket_id = 'convocatorias' and ami360.es_rol('GERENCIA'));

-- Datos públicos de las convocatorias abiertas (sin respuestas correctas)
create or replace function ami360.conv_publica(p_slug text default null)
returns jsonb language sql stable security definer set search_path = ami360, public as $f$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'slug', c.slug, 'titulo', c.titulo, 'cargos', c.cargos, 'resumen', c.resumen,
    'requisitos', c.requisitos, 'condiciones', c.condiciones, 'abre', c.abre, 'cierra', c.cierra,
    'preguntas', (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'cargo', q.cargo, 'area', q.area, 'texto', q.texto, 'opciones', q.opciones) order by q.cargo, q.orden), '[]'::jsonb)
                  from ami360.conv_preguntas q where q.convocatoria_id = c.id)
  ) order by c.abre desc), '[]'::jsonb)
  from ami360.conv_convocatorias c
  where c.estado = 'ABIERTA' and (c.cierra is null or c.cierra >= (now() at time zone 'America/Bogota')::date)
    and (p_slug is null or c.slug = p_slug);
$f$;
revoke all on function ami360.conv_publica(text) from public;
grant execute on function ami360.conv_publica(text) to anon, authenticated;

-- Registro de la postulación (público), con validación, freno de spam y calificación automática
create or replace function ami360.conv_postular(p jsonb)
returns jsonb language plpgsql security definer set search_path = ami360, public as $f$
declare
  c ami360.conv_convocatorias; v_cargo text; v_doc text; v_cel text; v_mail text; v_nom text; v_cv text; v_dip text;
  v_ip text; v_iph text; v_tot int := 0; v_ok int := 0; v_ptos int := 0; v_ptos_max int := 0; q record; v_resp jsonb;
  v_test numeric; v_perf numeric := 0; v_total numeric; v_meses int; v_cod text; v_id bigint; v_cursos jsonb; v_cargo_nom text;
begin
  if coalesce(trim(p->>'web_hp'), '') <> '' then return jsonb_build_object('ok', true, 'codigo', 'OK'); end if; -- trampa para robots
  select * into c from ami360.conv_convocatorias where id = nullif(p->>'convocatoria_id','')::bigint and estado = 'ABIERTA'
    and (cierra is null or cierra >= (now() at time zone 'America/Bogota')::date);
  if c.id is null then return jsonb_build_object('ok', false, 'error', 'La convocatoria ya no está abierta.'); end if;
  v_cargo := upper(trim(coalesce(p->>'cargo','')));
  select x->>'nombre' into v_cargo_nom from jsonb_array_elements(c.cargos) x where x->>'codigo' = v_cargo;
  if v_cargo_nom is null then return jsonb_build_object('ok', false, 'error', 'Escoja el cargo al que aspira.'); end if;
  v_nom := regexp_replace(trim(coalesce(p->>'nombre','')), '\s+', ' ', 'g');
  v_doc := regexp_replace(coalesce(p->>'documento',''), '\D', '', 'g');
  v_cel := regexp_replace(coalesce(p->>'celular',''), '\D', '', 'g'); if length(v_cel) = 12 and v_cel like '57%' then v_cel := substr(v_cel, 3); end if;
  v_mail := lower(trim(coalesce(p->>'correo','')));
  if length(v_nom) < 6 or length(v_nom) > 120 then return jsonb_build_object('ok', false, 'error', 'Escriba su nombre completo.'); end if;
  if length(v_doc) < 5 or length(v_doc) > 12 then return jsonb_build_object('ok', false, 'error', 'Revise el número de documento.'); end if;
  if v_cel !~ '^3\d{9}$' then return jsonb_build_object('ok', false, 'error', 'Revise el celular (10 dígitos, empieza por 3).'); end if;
  if v_mail <> '' and v_mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('ok', false, 'error', 'Revise el correo electrónico.'); end if;
  if coalesce((p->>'autoriza_datos')::boolean, false) is not true then
    return jsonb_build_object('ok', false, 'error', 'Debe autorizar el tratamiento de sus datos personales para participar.'); end if;
  -- Freno de spam por IP, celular y total
  v_ip := split_part(coalesce(current_setting('request.headers', true)::json->>'cf-connecting-ip', current_setting('request.headers', true)::json->>'x-forwarded-for', ''), ',', 1);
  v_iph := md5('conv' || v_ip);
  if (select count(*) from ami360.conv_postulaciones where ip_hash = v_iph and creado > now() - interval '1 day') >= 5
     or (select count(*) from ami360.conv_postulaciones where creado > now() - interval '10 minutes') >= 20 then
    return jsonb_build_object('ok', false, 'error', 'Recibimos muchas postulaciones en poco tiempo. Intente de nuevo más tarde.'); end if;
  if exists (select 1 from ami360.conv_postulaciones where convocatoria_id = c.id and (documento = v_doc or celular = v_cel)) then
    return jsonb_build_object('ok', false, 'error', 'Ya recibimos una postulación con este documento o celular para esta convocatoria. Si necesita corregir algo, escríbanos al 311 362 0668.'); end if;
  -- La hoja de vida debe estar subida hace menos de 2 horas en la carpeta de postulaciones
  v_cv := coalesce(p->>'cv_path',''); v_dip := nullif(p->>'diplomas_path','');
  if v_cv !~ '^postulaciones/[0-9a-f-]{36}/' or not exists (select 1 from storage.objects where bucket_id = 'convocatorias' and name = v_cv and created_at > now() - interval '2 hours') then
    return jsonb_build_object('ok', false, 'error', 'No se recibió la hoja de vida. Vuelva a adjuntarla (PDF, máximo 5 MB).'); end if;
  if exists (select 1 from ami360.conv_postulaciones where cv_path = v_cv) then return jsonb_build_object('ok', false, 'error', 'Vuelva a adjuntar la hoja de vida.'); end if;
  if v_dip is not null and (split_part(v_dip, '/', 2) <> split_part(v_cv, '/', 2) or not exists (select 1 from storage.objects where bucket_id = 'convocatorias' and name = v_dip)) then v_dip := null; end if;
  -- Cuestionario
  v_resp := coalesce(p->'respuestas', '{}'::jsonb);
  for q in select * from ami360.conv_preguntas where convocatoria_id = c.id and cargo = v_cargo loop
    v_tot := v_tot + 1; v_ptos_max := v_ptos_max + q.puntos;
    if (v_resp->>(q.id::text)) is not null and (v_resp->>(q.id::text)) ~ '^\d+$' and (v_resp->>(q.id::text))::int = q.correcta then v_ok := v_ok + 1; v_ptos := v_ptos + q.puntos; end if;
  end loop;
  if v_tot > 0 and (select count(*) from jsonb_object_keys(v_resp)) < v_tot then
    return jsonb_build_object('ok', false, 'error', 'Responda todas las preguntas del cuestionario.'); end if;
  v_test := case when v_ptos_max > 0 then round(100.0 * v_ptos / v_ptos_max, 1) else 0 end;
  -- Perfil (máx. 100): título 40 · ReTHUS 25 · experiencia 25 · cursos 10
  v_meses := least(greatest(coalesce(nullif(regexp_replace(coalesce(p->>'experiencia_meses',''), '\D', '', 'g'), '')::int, 0), 0), 600);
  v_cursos := case when jsonb_typeof(p->'cursos') = 'array' then p->'cursos' else '[]'::jsonb end;
  v_perf := case upper(coalesce(p->>'titulo_estado','')) when 'SI' then 40 when 'EN CURSO' then 15 else 0 end
          + case upper(coalesce(p->>'rethus_estado','')) when 'SI' then 25 when 'EN TRAMITE' then 10 else 0 end
          + case when v_meses >= 24 then 25 when v_meses >= 12 then 20 when v_meses >= 6 then 12 when v_meses > 0 then 5 else 0 end
          + least(jsonb_array_length(v_cursos) * 4, 10);
  v_total := round(0.6 * v_test + 0.4 * v_perf, 1);
  insert into ami360.conv_postulaciones (convocatoria_id, cargo, nombre, documento, celular, correo, municipio, titulo_estado, titulo_nombre, institucion,
    rethus_estado, rethus_numero, experiencia_meses, experiencia, cursos, disponibilidad, aspiracion, presentacion, cv_path, diplomas_path, respuestas,
    puntaje_test, puntaje_perfil, puntaje_total, correctas, total_preguntas, autoriza_datos, autoriza_texto, ip_hash)
  values (c.id, v_cargo, initcap(lower(v_nom)), v_doc, v_cel, nullif(v_mail,''), left(p->>'municipio', 80), left(p->>'titulo_estado', 20), left(p->>'titulo_nombre', 150), left(p->>'institucion', 150),
    left(p->>'rethus_estado', 20), left(p->>'rethus_numero', 40), v_meses, left(p->>'experiencia', 1500), v_cursos, left(p->>'disponibilidad', 120), left(p->>'aspiracion', 80), left(p->>'presentacion', 1000),
    v_cv, v_dip, v_resp, v_test, v_perf, v_total, v_ok, v_tot, true, left(p->>'autoriza_texto', 1500), v_iph)
  returning id into v_id;
  v_cod := 'CONV-' || to_char(now() at time zone 'America/Bogota', 'YYMM') || '-' || lpad(v_id::text, 4, '0');
  update ami360.conv_postulaciones set codigo = v_cod where id = v_id;
  begin
    insert into ami360.msg_mensajes (canal, de, de_nombre, texto)
    values ('GERENCIA', coalesce((select id from ami360.personal where rol = 'GERENCIA' and not activo order by id limit 1), (select min(id) from ami360.personal where rol = 'GERENCIA')), 'Convocatorias (sistema)', '🧑‍⚕️ Nueva postulación ' || v_cod || ': ' || initcap(lower(v_nom)) || ' · ' || v_cargo_nom || ' · puntaje ' || v_total || '/100 (cuestionario ' || v_ok || '/' || v_tot || '). Véala en Mi espacio › Convocatorias.');
  exception when others then null; end;
  return jsonb_build_object('ok', true, 'codigo', v_cod);
end $f$;
revoke all on function ami360.conv_postular(jsonb) from public;
grant execute on function ami360.conv_postular(jsonb) to anon, authenticated;

-- Cambio de estado y notas (gerencia)
create or replace function ami360.conv_estado(p_id bigint, p_estado text, p_notas text default null)
returns void language plpgsql security definer set search_path = ami360, public as $f$
begin
  if not ami360.es_rol('GERENCIA') then raise exception 'Solo gerencia'; end if;
  update ami360.conv_postulaciones set estado = coalesce(upper(nullif(p_estado,'')), estado), notas = coalesce(p_notas, notas),
    actualizado = now(), actualizado_por = coalesce((select nombre from ami360.personal where auth_id = auth.uid() limit 1), 'gerencia')
  where id = p_id;
end $f$;
revoke all on function ami360.conv_estado(bigint, text, text) from public, anon;
grant execute on function ami360.conv_estado(bigint, text, text) to authenticated;
