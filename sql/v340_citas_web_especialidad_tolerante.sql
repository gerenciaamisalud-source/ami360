-- 28-dic-2026 · Citas web/asistente: nombre de especialidad tolerante + registro directo en el 360 nuevo
-- 1) Respaldo previo de las citas
create table if not exists ami360.respaldo_citas_20261228 as select now() as respaldado_en, c.* from ami360.citas c;
alter table ami360.respaldo_citas_20261228 enable row level security;

-- 2) Normalizar texto (minúsculas, sin tildes, espacios simples)
create or replace function ami360.esp_norm(t text) returns text
language sql immutable as $f$
  select regexp_replace(lower(translate(coalesce(btrim(t), ''), 'ÁÉÍÓÚÜÑáéíóúüñ', 'AEIOUUNaeiouun')), '\s+', ' ', 'g')
$f$;

-- 3) Nombre oficial de la especialidad según la agenda del 360 nuevo (ami360.especialidades)
create or replace function ami360.esp_canonica(t text) returns text
language plpgsql stable security definer set search_path to 'ami360' as $f$
declare n text := ami360.esp_norm(t); r text; s text;
begin
  if n = '' or n ~ 'prueba' then return t; end if;
  select e.nombre into r from ami360.especialidades e where ami360.esp_norm(e.nombre) = n order by e.activa desc limit 1;
  if r is not null then return r; end if;
  s := case
    when n ~ '(medic[oa]s? general|consulta general|medicina familiar|medico familiar|^general$|^consulta( medica)?$|^cita medica$|^medico$|^doctor$)' then 'Medicina general'
    when n ~ 'medicina interna|internista' then 'Medicina interna'
    when n ~ 'ginec|ginecolog' then 'Ginecología'
    when n ~ 'dermat' then 'Dermatología'
    when n ~ 'otorrino|^orl$|oido|garganta' then 'Otorrinolaringología'
    when n ~ 'urolog' then 'Urología'
    when n ~ 'psiquiat' then 'Psiquiatría'
    when n ~ 'psicolog' then 'Psicología'
    when n ~ 'ortoped|traumat' then 'Ortopedia y traumatología'
    when n ~ 'ecograf|radiolog|radiograf|rayos x' then 'Ecografías y radiología'
    when n ~ 'laboratorio|examen(es)? de sangre' then 'Laboratorio clínico'
    when n ~ 'laboral|ocupacional' then 'Medicina laboral'
    when n ~ 'limpieza facial|masaje' then 'Limpieza facial y masajes'
    else null end;
  if s is not null then
    select e.nombre into r from ami360.especialidades e where ami360.esp_norm(e.nombre) = ami360.esp_norm(s) order by e.activa desc limit 1;
    if r is not null then return r; end if;
  end if;
  return t;
end $f$;

-- 4) Toda cita que entre (web, asistente, espejo, app) queda con el nombre oficial
create or replace function ami360.cita_esp_canon_t() returns trigger
language plpgsql security definer set search_path to 'ami360' as $f$
begin
  new.especialidad := coalesce(ami360.esp_canonica(new.especialidad), new.especialidad);
  return new;
end $f$;
drop trigger if exists citas_esp_canon on ami360.citas;
create trigger citas_esp_canon before insert or update of especialidad on ami360.citas
  for each row execute function ami360.cita_esp_canon_t();

-- 5) Registro directo de citas web / asistente (lo llama la función «citas-web»; solo service_role)
create sequence if not exists ami360.cita_web_seq;
create or replace function ami360.cita_web_crear(p jsonb) returns jsonb
language plpgsql security definer set search_path to 'ami360' as $f$
declare
  esp text := ami360.esp_canonica(nullif(btrim(p->>'especialidad'), ''));
  pac text := upper(left(btrim(coalesce(p->>'paciente', '')), 80));
  doc text := left(regexp_replace(coalesce(p->>'documento', ''), '[^0-9A-Za-z]', '', 'g'), 15);
  cel text := right(regexp_replace(coalesce(p->>'celular', ''), '\D', '', 'g'), 10);
  fch date; hoy date := (now() at time zone 'America/Bogota')::date;
  e record; ya text; cod text; ori text;
begin
  if esp is null or length(pac) < 5 or length(doc) < 5 or length(cel) <> 10 then
    return jsonb_build_object('ok', false, 'error', 'Revise los datos: especialidad, nombre completo, documento y celular de 10 dígitos.');
  end if;
  select * into e from ami360.especialidades where nombre = esp order by activa desc limit 1;
  if e is null then
    return jsonb_build_object('ok', false, 'error', 'La especialidad «' || esp || '» no está en la agenda del 360.', 'especialidad', esp);
  end if;
  begin fch := nullif(left(btrim(coalesce(p->>'fecha', '')), 10), '')::date; exception when others then fch := null; end;
  if fch is not null and (fch < hoy or extract(dow from fch) = 0) then fch := null; end if; -- fecha pasada o domingo: queda por confirmar
  -- la misma persona pidiendo lo mismo varias veces en 12 h: no se duplica
  select codigo into ya from ami360.citas
   where documento = doc and especialidad = esp and registrada > now() - interval '12 hours'
     and coalesce(estado, '') !~* 'anulad|cancel' order by registrada desc limit 1;
  if ya is not null then return jsonb_build_object('ok', true, 'codigo', ya, 'duplicada', true, 'especialidad', esp); end if;
  ori := 'amisaludips.com' || case when coalesce(p->>'origen', '') ~* '^\s*(web)?\s*$' then ''
           else ' · ' || upper(left(regexp_replace(p->>'origen', '[^A-Za-z0-9 ]', '', 'g'), 20)) end;
  cod := 'WN' || to_char(now() at time zone 'America/Bogota', 'YYMMDD') || '-' || lpad(nextval('ami360.cita_web_seq')::text, 4, '0');
  insert into ami360.citas (codigo, registrada, especialidad, profesional, fecha, fecha_deseada, hora, paciente, documento, celular, correo,
                            tipo_usuario, motivo, estado, notas, origen)
  values (cod, now(), esp, e.profesional, fch, fch, coalesce(nullif(btrim(p->>'hora'), ''), 'Por confirmar'), pac, doc, cel,
          nullif(left(btrim(coalesce(p->>'correo', '')), 80), ''), 'Particular', nullif(left(btrim(coalesce(p->>'motivo', '')), 300), ''),
          'PENDIENTE', nullif(left(btrim(coalesce(p->>'notas', '')), 300), ''), ori);
  return jsonb_build_object('ok', true, 'codigo', cod, 'especialidad', esp, 'fecha', fch);
end $f$;
revoke all on function ami360.cita_web_crear(jsonb) from public, anon, authenticated;
grant execute on function ami360.cita_web_crear(jsonb) to service_role;
revoke all on function ami360.esp_canonica(text) from public, anon;
grant execute on function ami360.esp_canonica(text) to authenticated, service_role;

select ami360.esp_canonica('Médico general') a, ami360.esp_canonica('MEDICINA GENERAL') b, ami360.esp_canonica('consulta general') c,
       ami360.esp_canonica('ginecologia') d, ami360.esp_canonica('Otorrino') e, ami360.esp_canonica('Medicina general (PRUEBA)') f,
       ami360.esp_canonica('Cardiología') g, (select count(*) from ami360.respaldo_citas_20261228) respaldo;
