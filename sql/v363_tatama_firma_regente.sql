-- v363 · RECEPCIÓN TÉCNICA TATAMÁ: PRESENTACIÓN + FIRMA DE LA REGENTE (29 dic 2026)
-- Solo agrega: columnas nuevas, tabla de presentaciones, rpc nuevas y un trigger. No cambia firmas ni columnas existentes.
-- Al pasar una compra a RECIBIDA queda «PENDIENTE FIRMA REGENTE» (no frena el ingreso a 013 ni la remisión).
-- La regente (por defecto la que tenga REGENTE/DANELLY) la ve sin precios en Mi espacio y la firma con su firma guardada o dibujándola.
create table if not exists ami360.bk_tatama_lineas_20261229b as select * from ami360.tatama_compra_lineas;
alter table ami360.bk_tatama_lineas_20261229b enable row level security;
create table if not exists ami360.bk_tatama_compras_20261229b as select * from ami360.tatama_compras;
alter table ami360.bk_tatama_compras_20261229b enable row level security;

alter table ami360.tatama_compra_lineas add column if not exists presentacion text;
alter table ami360.tatama_compras add column if not exists regente_id bigint, add column if not exists regente_nombre text, add column if not exists firma_estado text,
 add column if not exists firma_regente text, add column if not exists firmado_en timestamptz, add column if not exists firma_obs text, add column if not exists firma_cargo text;

create table if not exists ami360.tatama_presentaciones(nombre text primary key, orden int default 100, creado timestamptz default now(), creado_por text);
alter table ami360.tatama_presentaciones enable row level security;
do $$ begin
 if not exists (select 1 from pg_policies where tablename='tatama_presentaciones' and policyname='tatama_pres_ver') then
  create policy tatama_pres_ver on ami360.tatama_presentaciones for select to authenticated using (ami360.farm_puede_ver());
 end if; end $$;
grant select on ami360.tatama_presentaciones to authenticated;
insert into ami360.tatama_presentaciones(nombre, orden) select x, o from unnest(array['Caja','Frasco','Tubo','Ampolla','Vial','Blíster','Sobre','Jeringa','Bolsa','Unidad','Galón','Otro']) with ordinality t(x, o) on conflict do nothing;

create or replace function ami360.tatama_presentacion_agregar(p_nombre text) returns text language plpgsql security definer set search_path = ami360, public as $f$
declare v text := initcap(trim(regexp_replace(coalesce(p_nombre,''), '\s+', ' ', 'g')));
begin
 if not ami360.farm_puede_ver() then raise exception 'Sin permiso'; end if;
 if length(v) < 2 or length(v) > 30 then raise exception 'Escriba la presentación (2 a 30 letras)'; end if;
 insert into ami360.tatama_presentaciones(nombre, orden, creado_por) values (v, 200, ami360.tatama_yo()) on conflict do nothing;
 return v;
end $f$;

-- Presentación de una línea (rpc aparte para no tocar tatama_linea)
create or replace function ami360.tatama_linea_presentacion(p_id bigint, p_presentacion text) returns void language plpgsql security definer set search_path = ami360, public as $f$
declare c text;
begin
 if not ami360.farm_puede_ver() then raise exception 'Sin permiso'; end if;
 select tc.estado into c from ami360.tatama_compra_lineas l join ami360.tatama_compras tc on tc.id = l.compra_id where l.id = p_id;
 if c is null then raise exception 'Línea no encontrada'; end if;
 if c <> 'BORRADOR' then raise exception 'Esa compra ya se cerró'; end if;
 update ami360.tatama_compra_lineas set presentacion = nullif(trim(p_presentacion), '') where id = p_id;
end $f$;

-- Regente por defecto: quien tenga rol REGENTE o se llame Danelly
create or replace function ami360.tatama_regente_def() returns bigint language sql stable security definer set search_path = ami360, public as
$f$ select id from ami360.personal where activo and (rol = 'REGENTE' or nombre ilike '%DANELLY%') order by (rol = 'REGENTE') desc, id limit 1 $f$;

create or replace function ami360.tatama_regente(p_id bigint, p_regente bigint) returns void language plpgsql security definer set search_path = ami360, public as $f$
begin
 if not ami360.es_rol('GERENCIA') then raise exception 'Solo gerencia escoge la regente'; end if;
 if not exists (select 1 from ami360.personal where id = p_regente and activo) then raise exception 'Persona no válida'; end if;
 update ami360.tatama_compras set regente_id = p_regente, regente_nombre = (select nombre from ami360.personal where id = p_regente)
 where id = p_id and coalesce(firma_estado,'') <> 'FIRMADA';
end $f$;

create or replace function ami360.tatama_regentes() returns jsonb language sql stable security definer set search_path = ami360, public as
$f$ select case when ami360.farm_puede_ver() then coalesce(jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre, 'def', id = ami360.tatama_regente_def()) order by (id = ami360.tatama_regente_def()) desc, nombre), '[]') else '[]' end
 from ami360.personal where activo and rol in ('ATENCION','FARMACIA','REGENTE','GERENCIA') $f$;

-- Al ingresar (BORRADOR → RECIBIDA) queda pendiente de la firma de la regente
create or replace function ami360.tatama_t_firma() returns trigger language plpgsql security definer set search_path = ami360, public as $f$
begin
 if new.estado = 'RECIBIDA' and old.estado = 'BORRADOR' and coalesce(new.firma_estado,'') <> 'FIRMADA' then
  new.firma_estado := 'PENDIENTE FIRMA REGENTE';
  if new.regente_id is null then new.regente_id := ami360.tatama_regente_def(); end if;
  new.regente_nombre := coalesce((select nombre from ami360.personal where id = new.regente_id), new.regente_nombre);
 end if;
 return new;
end $f$;
drop trigger if exists tatama_t_firma on ami360.tatama_compras;
create trigger tatama_t_firma before update of estado on ami360.tatama_compras for each row execute function ami360.tatama_t_firma();

-- El acta para la regente: SIN precios
create or replace function ami360.tatama_acta_json(p_id bigint) returns jsonb language sql stable security definer set search_path = ami360, public as
$f$ select jsonb_build_object('id', c.id, 'nro', c.nro, 'proveedor', c.proveedor, 'nit', c.nit, 'factura', c.factura, 'fecha', c.fecha, 'recibido_en', c.recibido_en, 'recibido_por', c.recibido_por,
  'reviso', c.reviso, 'observaciones', c.observaciones, 'regente_id', c.regente_id, 'regente_nombre', c.regente_nombre, 'firma_estado', c.firma_estado, 'firma_regente', c.firma_regente,
  'firmado_en', c.firmado_en, 'firma_obs', c.firma_obs, 'firma_cargo', c.firma_cargo,
  'lineas', (select coalesce(jsonb_agg(jsonb_build_object('n', l.n, 'descripcion', l.descripcion, 'codigo', l.codigo, 'cum', l.cum, 'invima', l.invima, 'laboratorio', l.laboratorio, 'lote', l.lote, 'vence', l.vence,
     'presentacion', l.presentacion, 'recibidas', l.recibidas, 'und_caja', l.und_caja, 'linea', l.linea, 'estado', l.estado, 'novedad', l.novedad, 'verificado', l.verificado) order by l.n, l.id), '[]') from ami360.tatama_compra_lineas l where l.compra_id = c.id))
 from ami360.tatama_compras c where c.id = p_id $f$;

create or replace function ami360.tatama_rt_mias() returns jsonb language plpgsql stable security definer set search_path = ami360, public as $f$
declare yo bigint := ami360.mi_personal_id();
begin
 if yo is null then return '[]'::jsonb; end if;
 return jsonb_build_object('tiene_firma', exists (select 1 from ami360.firmas_prof where personal_id = yo), 'yo', yo,
  'actas', coalesce((select jsonb_agg(ami360.tatama_acta_json(c.id) order by (c.firma_estado = 'FIRMADA'), c.id desc) from ami360.tatama_compras c
   where c.regente_id = yo and c.estado = 'RECIBIDA' and (c.firma_estado = 'PENDIENTE FIRMA REGENTE' or (c.firma_estado = 'FIRMADA' and c.firmado_en > now() - interval '60 days'))), '[]'));
end $f$;

create or replace function ami360.tatama_rt_firmar(p_id bigint, p_firma text, p_obs text default null) returns jsonb language plpgsql security definer set search_path = ami360, public as $f$
declare yo bigint := ami360.mi_personal_id(); c ami360.tatama_compras; fir text := nullif(p_firma, ''); v_nom text;
begin
 if yo is null then raise exception 'Inicie sesión'; end if;
 select * into c from ami360.tatama_compras where id = p_id for update;
 if c.id is null or c.estado <> 'RECIBIDA' or c.firma_estado is distinct from 'PENDIENTE FIRMA REGENTE' then raise exception 'Esta acta no está pendiente de firma'; end if;
 if c.regente_id is distinct from yo then raise exception 'Esta acta le toca firmarla a %', coalesce(c.regente_nombre, 'la regente'); end if;
 if fir is null then select firma into fir from ami360.firmas_prof where personal_id = yo; end if;
 if fir is null or fir !~ '^data:image/(png|jpeg);base64,' or length(fir) > 600000 then raise exception 'Falta la firma'; end if;
 select coalesce(nullif(trim(pp.nombre_completo), ''), pe.nombre) into v_nom from ami360.personal pe left join ami360.personal_perfil pp on pp.personal_id = pe.id where pe.id = yo;
 update ami360.tatama_compras set firma_estado = 'FIRMADA', firma_regente = fir, firmado_en = now(), firma_obs = nullif(left(trim(coalesce(p_obs,'')), 1500), ''),
  firma_cargo = 'Regente de farmacia', regente_nombre = coalesce(v_nom, regente_nombre) where id = p_id;
 begin
  insert into ami360.msg_mensajes(canal, para, de, de_nombre, texto) values ('CLAUDE', 1, 1, 'Claude 🤖',
   '✍️ ' || coalesce(v_nom, 'La regente') || ' (regente de farmacia) firmó el acta de recepción técnica ' || c.nro || ' · ' || c.proveedor || ' ' || c.factura ||
   coalesce(' · observación: ' || nullif(left(trim(coalesce(p_obs,'')), 300), ''), '') || ' · ' || to_char(now() at time zone 'America/Bogota', 'DD/MM HH12:MI am'));
 exception when others then null; end;
 return jsonb_build_object('ok', true, 'nro', c.nro);
end $f$;

revoke execute on function ami360.tatama_t_firma(), ami360.tatama_acta_json(bigint), ami360.tatama_regente_def() from public, anon, authenticated;
revoke execute on function ami360.tatama_presentacion_agregar(text), ami360.tatama_linea_presentacion(bigint, text), ami360.tatama_regente(bigint, bigint), ami360.tatama_regentes(), ami360.tatama_rt_mias(), ami360.tatama_rt_firmar(bigint, text, text) from public, anon;
grant execute on function ami360.tatama_presentacion_agregar(text), ami360.tatama_linea_presentacion(bigint, text), ami360.tatama_regente(bigint, bigint), ami360.tatama_regentes(), ami360.tatama_rt_mias(), ami360.tatama_rt_firmar(bigint, text, text) to authenticated;
select 'ok v363 firma regente';
