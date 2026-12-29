-- v356 · DISTRIBUCIONES TATAMÁ · PORTAL B2B DE DROGUERÍAS (29-dic-2026)
-- Registro público de droguerías (tatama.html), documentos en bucket PRIVADO «tatama-docs», revisión automática (Edge Function «tatama»),
-- aprobación de gerencia con usuario propio (rol DROGUERIA, sin acceso a nada más del 360) y código al celular,
-- catálogo mayorista (tat_portafolio) que lee la MISMA existencia física de Famisalud (farm_stock bodega 010 «Comercial»),
-- pedidos con apartado en el kardex (origen 'TAT'), vigilante de cantidades e interruptor de ventas APAGADO por defecto.
-- La bodega 013 «Tatamá», las compras y el traslado/remisión con acta los monta otro módulo (Compras Tatamá):
-- al facturar un pedido se llama a ami360.tat_portal_traslado_venta(pedido, items, quien) cuando exista (ver contrato abajo).
-- Solo tablas y funciones nuevas: no modifica datos existentes. No carga productos.
-- Precios mayoristas propios (no toca p1/p2/p3 ni tienda ni Mercado Libre). Mínimos sobre costo: contado 15 %, 30 d 17 %, 60 d 19 %, 90 d 21 %, 120 d 23 %.

-- ============ TABLAS ============
create table if not exists ami360.tat_portal_config (
  id int primary key default 1 check (id = 1),
  ventas_activas boolean not null default false,
  registro_abierto boolean not null default true,
  actualizado timestamptz, actualizado_por text
);
alter table ami360.tat_portal_config enable row level security;
insert into ami360.tat_portal_config (id) values (1) on conflict (id) do nothing;

create table if not exists ami360.tat_droguerias (
  id bigint generated always as identity primary key,
  codigo text unique,
  razon_social text not null,
  nit text not null,
  nombre_drogueria text not null,
  direccion text not null,
  municipio text not null,
  departamento text not null,
  rep_nombre text not null,
  rep_cedula text not null,
  celular text not null,
  correo text not null,
  dt_nombre text not null,
  dt_tarjeta text not null,
  dt_tipo text,
  carpeta text not null,
  plazo int not null default 0 check (plazo in (0,30,60,90,120)),
  estado text not null default 'EN REVISIÓN' check (estado in ('EN REVISIÓN','CUMPLE','FALTA ALGO','RECHAZADA','APROBADA','SUSPENDIDA')),
  revision jsonb,
  revision_resumen text,
  revision_en timestamptz,
  revision_modelo text,
  notas text,
  auth_id uuid unique,
  acceso_creado timestamptz,
  autoriza_datos boolean not null,
  autoriza_texto text,
  autoriza_en timestamptz not null default now(),
  ip_hash text,
  creado timestamptz not null default now(),
  actualizado timestamptz,
  actualizado_por text
);
alter table ami360.tat_droguerias enable row level security;
create index if not exists tat_drog_nit on ami360.tat_droguerias (nit);

create table if not exists ami360.tat_documentos (
  id bigint generated always as identity primary key,
  drogueria_id bigint not null references ami360.tat_droguerias(id) on delete cascade,
  tipo text not null check (tipo in ('CAMARA','RUT','CEDULA','SANITARIA')),
  path text not null unique,
  mime text,
  revision_estado text not null default 'PENDIENTE' check (revision_estado in ('PENDIENTE','CUMPLE','OBSERVADO','NO CUMPLE')),
  revision_obs text,
  datos jsonb,
  creado timestamptz not null default now(),
  unique (drogueria_id, tipo)
);
alter table ami360.tat_documentos enable row level security;

create table if not exists ami360.tat_portafolio (
  codigo text primary key,
  costo numeric not null check (costo > 0),
  precio_contado numeric not null,
  precio_30 numeric, precio_60 numeric, precio_90 numeric, precio_120 numeric,
  activo boolean not null default true,
  minimo int not null default 1 check (minimo >= 1),
  foto_url text,            -- foto 500×500 (bucket público «tatama-fotos» o la foto actualizada de la tienda); vacío = «falta foto»
  descripcion text,
  creado timestamptz not null default now(),
  actualizado timestamptz, actualizado_por text
);
alter table ami360.tat_portafolio enable row level security;

create table if not exists ami360.tat_pedidos (
  id bigint generated always as identity primary key,
  codigo text unique,
  drogueria_id bigint not null references ami360.tat_droguerias(id),
  plazo int not null default 0,
  items jsonb not null,
  total numeric not null default 0,
  estado text not null default 'APARTADO' check (estado in ('APARTADO','FACTURADO','DESPACHADO','CANCELADO')),
  notas_cliente text,
  notas text,
  acta_codigo text,
  factura_electronica text,
  creado timestamptz not null default now(),
  actualizado timestamptz, actualizado_por text
);
alter table ami360.tat_pedidos enable row level security;

create table if not exists ami360.tat_otp (
  id bigint generated always as identity primary key,
  drogueria_id bigint not null references ami360.tat_droguerias(id) on delete cascade,
  session_id text not null,
  codigo text,
  celular text,
  expira timestamptz not null,
  intentos int not null default 0,
  verificado_en timestamptz,
  enviado_por text,          -- WHATSAPP / SMS cuando haya envío automático; NULL = gerencia lo entrega a mano desde el 360
  creado timestamptz not null default now()
);
alter table ami360.tat_otp enable row level security;
create index if not exists tat_otp_ses on ami360.tat_otp (drogueria_id, session_id);

revoke all on ami360.tat_portal_config, ami360.tat_droguerias, ami360.tat_documentos, ami360.tat_portafolio, ami360.tat_pedidos, ami360.tat_otp from anon;
grant select on ami360.tat_portal_config, ami360.tat_droguerias, ami360.tat_documentos, ami360.tat_portafolio, ami360.tat_pedidos, ami360.tat_otp to authenticated;
create policy tat_cfg_ger on ami360.tat_portal_config for select to authenticated using (ami360.es_rol('GERENCIA'));
create policy tat_drog_ger on ami360.tat_droguerias for select to authenticated using (ami360.es_rol('GERENCIA'));
create policy tat_doc_ger on ami360.tat_documentos for select to authenticated using (ami360.es_rol('GERENCIA'));
create policy tat_port_ger on ami360.tat_portafolio for select to authenticated using (ami360.es_rol('GERENCIA'));
create policy tat_ped_ger on ami360.tat_pedidos for select to authenticated using (ami360.es_rol('GERENCIA'));
create policy tat_otp_ger on ami360.tat_otp for select to authenticated using (ami360.es_rol('GERENCIA'));

-- ============ BUCKETS ============
-- Documentos de las droguerías: PRIVADO (10 MB, PDF o foto). El público solo puede subir, no ver ni listar.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tatama-docs','tatama-docs', false, 10485760, array['application/pdf','image/jpeg','image/png'])
on conflict (id) do nothing;
-- Fotos del portafolio (públicas, 2 MB, solo gerencia sube)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tatama-fotos','tatama-fotos', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create or replace function ami360.tat_subida_ok()
returns boolean language sql stable security definer set search_path = storage, public as $f$
  select (select count(*) from storage.objects where bucket_id = 'tatama-docs' and created_at > now() - interval '10 minutes') < 40
     and (select count(*) from storage.objects where bucket_id = 'tatama-docs' and created_at > now() - interval '1 day') < 300
     and (select registro_abierto from ami360.tat_portal_config where id = 1);
$f$;
revoke all on function ami360.tat_subida_ok() from public;
grant execute on function ami360.tat_subida_ok() to anon, authenticated;

create policy tat_subir_publico on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'tatama-docs' and (storage.foldername(name))[1] = 'solicitudes' and ami360.tat_subida_ok());
create policy tat_ver_gerencia on storage.objects for select to authenticated
  using (bucket_id = 'tatama-docs' and ami360.es_rol('GERENCIA'));
create policy tat_fotos_subir on storage.objects for insert to authenticated with check (bucket_id = 'tatama-fotos' and ami360.es_rol('GERENCIA'));
create policy tat_fotos_cambiar on storage.objects for update to authenticated using (bucket_id = 'tatama-fotos' and ami360.es_rol('GERENCIA'));

-- ============ UTILIDADES ============
create or replace function ami360.tat_quien_() returns text language sql stable security definer set search_path = ami360 as $f$
  select coalesce((select nombre from ami360.personal where auth_id = auth.uid() and activo limit 1), 'gerencia') $f$;
revoke all on function ami360.tat_quien_() from public, anon;

create or replace function ami360.tat_aviso_(t text) returns void language plpgsql security definer set search_path = ami360 as $f$
begin
  insert into ami360.msg_mensajes (canal, de, de_nombre, texto)
  values ('GERENCIA', coalesce((select min(id) from ami360.personal where rol = 'GERENCIA'), 1), 'Distribuciones Tatamá (sistema)', t);
exception when others then null;
end $f$;
revoke all on function ami360.tat_aviso_(text) from public, anon, authenticated;

-- Precio y mínimo según plazo
create or replace function ami360.tat_precio_(t ami360.tat_portafolio, p_plazo int) returns numeric language sql immutable as $f$
  select case coalesce(p_plazo,0) when 30 then coalesce(t.precio_30, t.precio_contado) when 60 then coalesce(t.precio_60, t.precio_30, t.precio_contado)
    when 90 then coalesce(t.precio_90, t.precio_60, t.precio_30, t.precio_contado) when 120 then coalesce(t.precio_120, t.precio_90, t.precio_60, t.precio_30, t.precio_contado) else t.precio_contado end $f$;
create or replace function ami360.tat_minimo_(p_costo numeric, p_plazo int) returns numeric language sql immutable as $f$
  select ceil(p_costo * case coalesce(p_plazo,0) when 30 then 1.17 when 60 then 1.19 when 90 then 1.21 when 120 then 1.23 else 1.15 end) $f$;

-- Movimiento de un lote en la bodega física 010 con kardex (solo para apartar / soltar pedidos del portal)
create or replace function ami360.tat_mov010_(p_codigo text, p_lote text, p_fvence date, p_delta numeric, p_motivo text, p_detalle text, p_ref text, p_quien text, p_revertido boolean default false)
returns void language plpgsql security definer set search_path = ami360, public as $f$
declare s ami360.farm_stock; v_lote text := upper(trim(coalesce(p_lote,''))); v_antes numeric;
begin
  if coalesce(p_delta,0) = 0 then return; end if;
  select * into s from ami360.farm_stock where bodega = '010' and codigo = p_codigo and upper(coalesce(lote,'')) = v_lote
    and (p_fvence is null or fvence is not distinct from p_fvence) order by existen desc, id limit 1 for update;
  if not found then raise exception 'No hay el lote % de % en Famisalud (010)', v_lote, p_codigo; end if;
  v_antes := coalesce(s.existen, 0);
  if v_antes + p_delta < 0 then raise exception 'Solo hay % de «%» lote % en Famisalud', v_antes, s.nombre, v_lote; end if;
  update ami360.farm_stock set existen = v_antes + p_delta where id = s.id;
  insert into ami360.farm_kardex (bodega, codigo, nombre, lote, fvence, tipo, motivo, detalle, cantidad, antes, despues, por, por_id, por_auth, origen, ref, revertido)
  values ('010', s.codigo, s.nombre, s.lote, s.fvence, case when p_delta > 0 then 'ENTRADA' else 'SALIDA' end, p_motivo, p_detalle, abs(p_delta), v_antes, v_antes + p_delta,
          p_quien, ami360.mi_personal_id(), auth.uid(), 'TAT', p_ref, p_revertido);
end $f$;
revoke all on function ami360.tat_mov010_(text,text,date,numeric,text,text,text,text,boolean) from public, anon, authenticated;

-- Existencia vendible por lote en la bodega física 010, sin vencidos (misma cuenta que el inventario del 360: inv_lotes_)
create or replace function ami360.tat_lotes_(p_cod text) returns table(lote text, vence date, hay numeric) language sql stable security definer set search_path = ami360 as $f$
  select l.lote, l.vence, floor(l.hay) from ami360.inv_lotes_(p_cod) l where l.bodega = '010' and floor(l.hay) > 0 and (l.vence is null or l.vence > current_date) order by l.vence nulls last $f$;
revoke all on function ami360.tat_lotes_(text) from public, anon, authenticated;

-- ============ REGISTRO PÚBLICO ============
create or replace function ami360.tat_publica()
returns jsonb language sql stable security definer set search_path = ami360 as $f$
  select jsonb_build_object('registro_abierto', registro_abierto) from ami360.tat_portal_config where id = 1 $f$;
revoke all on function ami360.tat_publica() from public;
grant execute on function ami360.tat_publica() to anon, authenticated;

create or replace function ami360.tat_registrar(p jsonb)
returns jsonb language plpgsql security definer set search_path = ami360, public as $f$
declare v_nit text; v_cel text; v_mail text; v_car text; v_ip text; v_iph text; v_id bigint; v_cod text; t text; v_path text;
begin
  if coalesce(trim(p->>'web_hp'), '') <> '' then return jsonb_build_object('ok', true, 'codigo', 'OK'); end if;
  if not (select registro_abierto from ami360.tat_portal_config where id = 1) then return jsonb_build_object('ok', false, 'error', 'El registro está cerrado por ahora.'); end if;
  v_nit := regexp_replace(split_part(coalesce(p->>'nit',''), '-', 1), '\D', '', 'g');
  v_cel := regexp_replace(coalesce(p->>'celular',''), '\D', '', 'g'); if length(v_cel) = 12 and v_cel like '57%' then v_cel := substr(v_cel, 3); end if;
  v_mail := lower(trim(coalesce(p->>'correo','')));
  v_car := coalesce(p->>'carpeta','');
  if length(v_nit) < 6 or length(v_nit) > 12 then return jsonb_build_object('ok', false, 'error', 'Revise el NIT (sin dígito de verificación).'); end if;
  if v_cel !~ '^3\d{9}$' then return jsonb_build_object('ok', false, 'error', 'Revise el celular (10 dígitos, empieza por 3).'); end if;
  if v_mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('ok', false, 'error', 'Revise el correo electrónico: será su usuario para ingresar.'); end if;
  foreach t in array array['razon_social','nombre_drogueria','direccion','municipio','departamento','rep_nombre','rep_cedula','dt_nombre','dt_tarjeta'] loop
    if length(trim(coalesce(p->>t,''))) < 2 then return jsonb_build_object('ok', false, 'error', 'Falta un dato obligatorio: ' || replace(t,'_',' ') || '.'); end if;
  end loop;
  if coalesce((p->>'autoriza_datos')::boolean, false) is not true then return jsonb_build_object('ok', false, 'error', 'Debe autorizar el tratamiento de datos personales.'); end if;
  v_ip := split_part(coalesce(current_setting('request.headers', true)::json->>'cf-connecting-ip', current_setting('request.headers', true)::json->>'x-forwarded-for', ''), ',', 1);
  v_iph := md5('tat' || v_ip);
  if (select count(*) from ami360.tat_droguerias where ip_hash = v_iph and creado > now() - interval '1 day') >= 4
     or (select count(*) from ami360.tat_droguerias where creado > now() - interval '10 minutes') >= 15 then
    return jsonb_build_object('ok', false, 'error', 'Recibimos muchas solicitudes en poco tiempo. Intente de nuevo más tarde.'); end if;
  if exists (select 1 from ami360.tat_droguerias where nit = v_nit and estado <> 'RECHAZADA') then
    return jsonb_build_object('ok', false, 'error', 'Ya hay una solicitud con este NIT. Si necesita corregir algo, escríbanos al WhatsApp 311 362 0668.'); end if;
  if exists (select 1 from ami360.tat_droguerias where correo = v_mail and estado <> 'RECHAZADA') then
    return jsonb_build_object('ok', false, 'error', 'Ya hay una solicitud con este correo.'); end if;
  if v_car !~ '^[0-9a-f-]{36}$' then return jsonb_build_object('ok', false, 'error', 'Vuelva a adjuntar los documentos.'); end if;
  foreach t in array array['CAMARA','RUT','CEDULA','SANITARIA'] loop
    v_path := p->'docs'->>t;
    if v_path is null or split_part(v_path, '/', 2) <> v_car or split_part(v_path, '/', 1) <> 'solicitudes'
       or not exists (select 1 from storage.objects where bucket_id = 'tatama-docs' and name = v_path and created_at > now() - interval '2 hours') then
      return jsonb_build_object('ok', false, 'error', 'Falta adjuntar: ' || case t when 'CAMARA' then 'Certificado de Cámara de Comercio' when 'RUT' then 'RUT' when 'CEDULA' then 'cédula del representante legal' else 'acta o concepto sanitario' end || '.'); end if;
  end loop;
  if exists (select 1 from ami360.tat_droguerias where carpeta = v_car) then return jsonb_build_object('ok', false, 'error', 'Vuelva a adjuntar los documentos.'); end if;
  insert into ami360.tat_droguerias (razon_social, nit, nombre_drogueria, direccion, municipio, departamento, rep_nombre, rep_cedula, celular, correo, dt_nombre, dt_tarjeta, dt_tipo, carpeta, autoriza_datos, autoriza_texto, ip_hash)
  values (left(upper(trim(p->>'razon_social')),200), v_nit, left(upper(trim(p->>'nombre_drogueria')),200), left(trim(p->>'direccion'),200), left(initcap(lower(trim(p->>'municipio'))),80), left(initcap(lower(trim(p->>'departamento'))),80),
          left(initcap(lower(trim(p->>'rep_nombre'))),150), regexp_replace(p->>'rep_cedula','\D','','g'), v_cel, v_mail, left(initcap(lower(trim(p->>'dt_nombre'))),150), left(trim(p->>'dt_tarjeta'),60), left(p->>'dt_tipo',40),
          v_car, true, left(p->>'autoriza_texto', 2500), v_iph)
  returning id into v_id;
  v_cod := 'TAT-' || to_char(now() at time zone 'America/Bogota', 'YYMM') || '-' || lpad(v_id::text, 4, '0');
  update ami360.tat_droguerias set codigo = v_cod where id = v_id;
  foreach t in array array['CAMARA','RUT','CEDULA','SANITARIA'] loop
    v_path := p->'docs'->>t;
    insert into ami360.tat_documentos (drogueria_id, tipo, path, mime) values (v_id, t, v_path, (select metadata->>'mimetype' from storage.objects where bucket_id = 'tatama-docs' and name = v_path));
  end loop;
  perform ami360.tat_aviso_('🏪 Nueva droguería registrada en Distribuciones Tatamá ' || v_cod || ': ' || upper(trim(p->>'nombre_drogueria')) || ' (NIT ' || v_nit || ', ' || initcap(lower(trim(p->>'municipio'))) || '). Revise los documentos en Mi espacio › Droguerías Tatamá.');
  return jsonb_build_object('ok', true, 'codigo', v_cod);
end $f$;
revoke all on function ami360.tat_registrar(jsonb) from public;
grant execute on function ami360.tat_registrar(jsonb) to anon, authenticated;

-- ============ GERENCIA ============
create or replace function ami360.tat_estado(p_id bigint, p_estado text, p_notas text default null, p_plazo int default null)
returns void language plpgsql security definer set search_path = ami360 as $f$
begin
  if not ami360.es_rol('GERENCIA') then raise exception 'Solo gerencia'; end if;
  if p_estado is not null and upper(p_estado) = 'APROBADA' then raise exception 'Para aprobar use el botón Aprobar (crea el usuario).'; end if;
  update ami360.tat_droguerias set estado = coalesce(upper(nullif(p_estado,'')), estado), notas = coalesce(p_notas, notas), plazo = coalesce(p_plazo, plazo),
    actualizado = now(), actualizado_por = ami360.tat_quien_() where id = p_id;
end $f$;
revoke all on function ami360.tat_estado(bigint, text, text, int) from public, anon;
grant execute on function ami360.tat_estado(bigint, text, text, int) to authenticated;

create or replace function ami360.tat_config_set(p jsonb)
returns jsonb language plpgsql security definer set search_path = ami360 as $f$
declare c ami360.tat_portal_config;
begin
  if not ami360.es_rol('GERENCIA') then raise exception 'Solo gerencia'; end if;
  update ami360.tat_portal_config set ventas_activas = coalesce((p->>'ventas_activas')::boolean, ventas_activas), registro_abierto = coalesce((p->>'registro_abierto')::boolean, registro_abierto),
    actualizado = now(), actualizado_por = ami360.tat_quien_() where id = 1 returning * into c;
  if p ? 'ventas_activas' then perform ami360.tat_aviso_('⚙️ Ventas del portal Tatamá ' || case when c.ventas_activas then 'ENCENDIDAS' else 'APAGADAS' end || ' por ' || ami360.tat_quien_() || '.'); end if;
  return to_jsonb(c);
end $f$;
revoke all on function ami360.tat_config_set(jsonb) from public, anon;
grant execute on function ami360.tat_config_set(jsonb) to authenticated;

-- Portafolio y precios uno por uno (agregar / editar / desactivar; nunca borra). Rechaza precios por debajo del mínimo sobre costo.
create or replace function ami360.tat_portafolio_set(p jsonb)
returns jsonb language plpgsql security definer set search_path = ami360 as $f$
declare v_cod text := trim(coalesce(p->>'codigo','')); v_costo numeric; t ami360.tat_portafolio; pl int; v numeric; malos text := '';
begin
  if not ami360.es_rol('GERENCIA') then raise exception 'Solo gerencia'; end if;
  if not exists (select 1 from ami360.farm_stock where codigo = v_cod) then raise exception 'El código % no está en el inventario del 360', v_cod; end if;
  select * into t from ami360.tat_portafolio where codigo = v_cod;
  v_costo := coalesce(nullif(p->>'costo','')::numeric, t.costo, (select max(costo) from ami360.farm_stock where codigo = v_cod and costo > 0));
  if coalesce(v_costo,0) <= 0 then raise exception 'Escriba el costo del producto'; end if;
  t.codigo := v_cod; t.costo := v_costo;
  t.precio_contado := coalesce(nullif(p->>'precio_contado','')::numeric, t.precio_contado);
  if p ? 'precio_30' then t.precio_30 := nullif(p->>'precio_30','')::numeric; end if;
  if p ? 'precio_60' then t.precio_60 := nullif(p->>'precio_60','')::numeric; end if;
  if p ? 'precio_90' then t.precio_90 := nullif(p->>'precio_90','')::numeric; end if;
  if p ? 'precio_120' then t.precio_120 := nullif(p->>'precio_120','')::numeric; end if;
  if t.precio_contado is null then raise exception 'Escriba el precio de contado'; end if;
  foreach pl in array array[0,30,60,90,120] loop
    v := case pl when 0 then t.precio_contado when 30 then t.precio_30 when 60 then t.precio_60 when 90 then t.precio_90 else t.precio_120 end;
    if v is not null and v < ami360.tat_minimo_(v_costo, pl) then malos := malos || case pl when 0 then ' contado' else ' ' || pl || ' días' end || ' (mínimo $' || to_char(ami360.tat_minimo_(v_costo, pl), 'FM999G999G999') || ')'; end if;
  end loop;
  if malos <> '' then raise exception 'Precio por debajo del mínimo sobre costo:%', malos; end if;
  insert into ami360.tat_portafolio (codigo, costo, precio_contado, precio_30, precio_60, precio_90, precio_120, activo, minimo, foto_url, descripcion, actualizado, actualizado_por)
  values (v_cod, v_costo, t.precio_contado, t.precio_30, t.precio_60, t.precio_90, t.precio_120, coalesce((p->>'activo')::boolean, true), coalesce(nullif(p->>'minimo','')::int, 1), nullif(p->>'foto_url',''), nullif(p->>'descripcion',''), now(), ami360.tat_quien_())
  on conflict (codigo) do update set costo = excluded.costo, precio_contado = excluded.precio_contado, precio_30 = excluded.precio_30, precio_60 = excluded.precio_60, precio_90 = excluded.precio_90, precio_120 = excluded.precio_120,
    activo = coalesce((p->>'activo')::boolean, tat_portafolio.activo), minimo = coalesce(nullif(p->>'minimo','')::int, tat_portafolio.minimo),
    foto_url = case when p ? 'foto_url' then nullif(p->>'foto_url','') else tat_portafolio.foto_url end, descripcion = case when p ? 'descripcion' then nullif(p->>'descripcion','') else tat_portafolio.descripcion end,
    actualizado = now(), actualizado_por = ami360.tat_quien_();
  return jsonb_build_object('ok', true);
end $f$;
revoke all on function ami360.tat_portafolio_set(jsonb) from public, anon;
grant execute on function ami360.tat_portafolio_set(jsonb) to authenticated;

-- Vista de gerencia: cada producto con canal Tatamá, ubicación física Famisalud, existencias, márgenes, kardex de 013 y traslados
create or replace function ami360.tat_portafolio_lista()
returns jsonb language plpgsql stable security definer set search_path = ami360 as $f$
begin
  if not ami360.es_rol('GERENCIA') then raise exception 'Solo gerencia'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
    'codigo', t.codigo, 'costo', t.costo, 'precio_contado', t.precio_contado, 'precio_30', t.precio_30, 'precio_60', t.precio_60, 'precio_90', t.precio_90, 'precio_120', t.precio_120,
    'activo', t.activo, 'minimo', t.minimo, 'foto_url', t.foto_url, 'descripcion', t.descripcion,
    'min_contado', ami360.tat_minimo_(t.costo, 0), 'min_30', ami360.tat_minimo_(t.costo, 30), 'min_60', ami360.tat_minimo_(t.costo, 60), 'min_90', ami360.tat_minimo_(t.costo, 90), 'min_120', ami360.tat_minimo_(t.costo, 120),
    'nombre', f.nombre, 'cum', f.cum, 'invima', f.invima, 'laboratorio', f.laboratorio, 'pres', (select pres from ami360.med_ficha where codigo = t.codigo limit 1),
    'canal', 'Tatamá comercial', 'ubicacion', 'Famisalud · bodega 010 (Anserma)',
    'lotes_010', (select coalesce(jsonb_agg(jsonb_build_object('lote', l.lote, 'vence', l.vence, 'hay', l.hay)), '[]') from ami360.tat_lotes_(t.codigo) l),
    'hay_010', (select coalesce(sum(l.hay),0) from ami360.tat_lotes_(t.codigo) l),
    'hay_013', (select coalesce(sum(existen),0) from ami360.farm_stock s where s.codigo = t.codigo and s.bodega = '013'),
    'apartado', (select coalesce(sum(k.cantidad),0) from ami360.farm_kardex k where k.origen = 'TAT' and k.codigo = t.codigo and k.tipo = 'SALIDA' and not k.revertido),
    'traslados', (select coalesce(jsonb_agg(jsonb_build_object('fecha', x.en, 'de', x.de, 'a', x.a, 'cant', x.cant, 'lote', x.lote, 'por', x.por) order by x.id desc), '[]')
                  from (select * from ami360.inv_traslados it where it.codigo = t.codigo and ('013' in (it.de, it.a)) order by id desc limit 30) x)
  ) order by f.nombre), '[]') from ami360.tat_portafolio t
    left join lateral (select nombre, cum, invima, laboratorio from ami360.farm_stock s where s.codigo = t.codigo order by (bodega = '010') desc, id desc limit 1) f on true);
end $f$;
revoke all on function ami360.tat_portafolio_lista() from public, anon;
grant execute on function ami360.tat_portafolio_lista() to authenticated;

-- ============ DROGUERÍA (portal privado) ============
create or replace function ami360.tat_yo_() returns ami360.tat_droguerias language sql stable security definer set search_path = ami360 as $f$
  select * from ami360.tat_droguerias where auth_id = auth.uid() and auth.uid() is not null and estado = 'APROBADA' limit 1 $f$;
revoke all on function ami360.tat_yo_() from public, anon, authenticated;

create or replace function ami360.tat_verificado_() returns boolean language sql stable security definer set search_path = ami360 as $f$
  select exists (select 1 from ami360.tat_otp o join ami360.tat_droguerias d on d.id = o.drogueria_id
                 where d.auth_id = auth.uid() and d.estado = 'APROBADA' and o.session_id = coalesce(auth.jwt()->>'session_id','-')
                   and o.verificado_en > now() - interval '12 hours') $f$;
revoke all on function ami360.tat_verificado_() from public, anon, authenticated;

create or replace function ami360.tat_yo()
returns jsonb language plpgsql stable security definer set search_path = ami360 as $f$
declare d ami360.tat_droguerias; c ami360.tat_portal_config;
begin
  d := ami360.tat_yo_(); select * into c from ami360.tat_portal_config where id = 1;
  if d.id is null then return jsonb_build_object('ok', false, 'error', 'Este usuario no tiene acceso al portal Tatamá o está suspendido.'); end if;
  return jsonb_build_object('ok', true, 'nombre', d.nombre_drogueria, 'razon_social', d.razon_social, 'nit', d.nit, 'municipio', d.municipio, 'codigo', d.codigo, 'plazo', d.plazo,
    'celular_fin', right(d.celular, 3), 'verificado', ami360.tat_verificado_(), 'ventas_activas', c.ventas_activas);
end $f$;
revoke all on function ami360.tat_yo() from public, anon;
grant execute on function ami360.tat_yo() to authenticated;

-- Código de 6 dígitos para la sesión. Mientras no haya envío automático (WhatsApp/SMS), gerencia lo ve en el 360 y lo entrega.
create or replace function ami360.tat_otp_pedir()
returns jsonb language plpgsql security definer set search_path = ami360, extensions, public as $f$
declare d ami360.tat_droguerias; v_ses text := auth.jwt()->>'session_id'; v_cod text;
begin
  d := ami360.tat_yo_(); if d.id is null then return jsonb_build_object('ok', false, 'error', 'Sin acceso.'); end if;
  if v_ses is null then return jsonb_build_object('ok', false, 'error', 'Vuelva a ingresar.'); end if;
  if exists (select 1 from ami360.tat_otp where drogueria_id = d.id and creado > now() - interval '60 seconds') then return jsonb_build_object('ok', false, 'error', 'Espere un minuto para pedir otro código.'); end if;
  if (select count(*) from ami360.tat_otp where drogueria_id = d.id and creado > now() - interval '1 day') >= 10 then return jsonb_build_object('ok', false, 'error', 'Pidió demasiados códigos hoy. Escríbanos al 311 362 0668.'); end if;
  v_cod := lpad(((('x' || encode(gen_random_bytes(4), 'hex'))::bit(32)::bigint % 1000000))::text, 6, '0');
  update ami360.tat_otp set codigo = null where drogueria_id = d.id and verificado_en is null;
  insert into ami360.tat_otp (drogueria_id, session_id, codigo, celular, expira) values (d.id, v_ses, v_cod, d.celular, now() + interval '15 minutes');
  perform ami360.tat_aviso_('🔐 Código de ingreso al portal Tatamá para ' || d.nombre_drogueria || ' (cel. ' || d.celular || '). Entréguelo desde Mi espacio › Droguerías Tatamá › Códigos por entregar (vence en 15 min).');
  return jsonb_build_object('ok', true, 'celular_fin', right(d.celular, 3), 'automatico', false);
end $f$;
revoke all on function ami360.tat_otp_pedir() from public, anon;
grant execute on function ami360.tat_otp_pedir() to authenticated;

create or replace function ami360.tat_otp_verificar(p_codigo text)
returns jsonb language plpgsql security definer set search_path = ami360 as $f$
declare d ami360.tat_droguerias; o ami360.tat_otp; v_ses text := auth.jwt()->>'session_id';
begin
  d := ami360.tat_yo_(); if d.id is null then return jsonb_build_object('ok', false, 'error', 'Sin acceso.'); end if;
  select * into o from ami360.tat_otp where drogueria_id = d.id and session_id = coalesce(v_ses,'-') and verificado_en is null and codigo is not null order by id desc limit 1 for update;
  if o.id is null or o.expira < now() then return jsonb_build_object('ok', false, 'error', 'El código venció. Pida uno nuevo.'); end if;
  if o.intentos >= 5 then update ami360.tat_otp set codigo = null where id = o.id; return jsonb_build_object('ok', false, 'error', 'Demasiados intentos. Pida un código nuevo.'); end if;
  if regexp_replace(coalesce(p_codigo,''), '\D', '', 'g') <> o.codigo then update ami360.tat_otp set intentos = intentos + 1 where id = o.id; return jsonb_build_object('ok', false, 'error', 'Código incorrecto.'); end if;
  update ami360.tat_otp set verificado_en = now(), codigo = null where id = o.id;
  return jsonb_build_object('ok', true);
end $f$;
revoke all on function ami360.tat_otp_verificar(text) from public, anon;
grant execute on function ami360.tat_otp_verificar(text) to authenticated;

-- Catálogo: existencias físicas de Famisalud (010) por lote, sin vencidos, solo productos activos; precio según el plazo de la droguería
create or replace function ami360.tat_catalogo()
returns jsonb language plpgsql stable security definer set search_path = ami360 as $f$
declare d ami360.tat_droguerias;
begin
  d := ami360.tat_yo_(); if d.id is null or not ami360.tat_verificado_() then return jsonb_build_object('ok', false, 'error', 'Ingrese con su código.'); end if;
  return jsonb_build_object('ok', true, 'ventas_activas', (select ventas_activas from ami360.tat_portal_config where id = 1), 'plazo', d.plazo, 'productos', (
    select coalesce(jsonb_agg(x order by x->>'nombre'), '[]') from (
      select jsonb_build_object('codigo', t.codigo, 'precio', ami360.tat_precio_(t, d.plazo), 'minimo', t.minimo, 'foto', t.foto_url, 'descripcion', t.descripcion,
        'nombre', f.nombre, 'cum', f.cum, 'invima', f.invima, 'laboratorio', f.laboratorio, 'pres', (select pres from ami360.med_ficha where codigo = t.codigo limit 1),
        'lotes', (select coalesce(jsonb_agg(jsonb_build_object('lote', l.lote, 'vence', l.vence, 'hay', l.hay)), '[]') from ami360.tat_lotes_(t.codigo) l),
        'hay', (select coalesce(sum(l.hay),0) from ami360.tat_lotes_(t.codigo) l)) x
      from ami360.tat_portafolio t
      left join lateral (select nombre, cum, invima, laboratorio from ami360.farm_stock s where s.codigo = t.codigo order by (bodega = '010') desc, id desc limit 1) f on true
      where t.activo) q));
end $f$;
revoke all on function ami360.tat_catalogo() from public, anon;
grant execute on function ami360.tat_catalogo() to authenticated;

-- Pedido: aparta de una vez en la bodega física 010 (kardex origen TAT), por lote que vence primero. Nunca aparta más de lo que hay.
create or replace function ami360.tat_pedido_crear(p jsonb)
returns jsonb language plpgsql security definer set search_path = ami360 as $f$
declare d ami360.tat_droguerias; i jsonb; t ami360.tat_portafolio; v_id bigint; v_cod text; rem numeric; l record; its jsonb := '[]'; lots jsonb; tot numeric := 0; q numeric; nom text; pr numeric;
begin
  d := ami360.tat_yo_(); if d.id is null or not ami360.tat_verificado_() then return jsonb_build_object('ok', false, 'error', 'Ingrese con su código.'); end if;
  if not (select ventas_activas from ami360.tat_portal_config where id = 1) then return jsonb_build_object('ok', false, 'error', 'Los pedidos en línea todavía no están habilitados. Pronto le avisaremos.'); end if;
  if jsonb_typeof(p->'items') <> 'array' or jsonb_array_length(p->'items') = 0 or jsonb_array_length(p->'items') > 60 then return jsonb_build_object('ok', false, 'error', 'El carrito está vacío.'); end if;
  if (select count(*) from ami360.tat_pedidos where drogueria_id = d.id and creado > now() - interval '1 hour') >= 10 then return jsonb_build_object('ok', false, 'error', 'Demasiados pedidos en poco tiempo.'); end if;
  insert into ami360.tat_pedidos (drogueria_id, plazo, items, notas_cliente) values (d.id, d.plazo, '[]', left(p->>'notas', 1000)) returning id into v_id;
  v_cod := 'TATP-' || to_char(now() at time zone 'America/Bogota', 'YYMM') || '-' || lpad(v_id::text, 4, '0');
  for i in select * from jsonb_array_elements(p->'items') loop
    select * into t from ami360.tat_portafolio where codigo = i->>'codigo' and activo;
    if t.codigo is null then raise exception 'Un producto ya no está disponible. Actualice el catálogo.'; end if;
    q := floor(coalesce((i->>'cant')::numeric, 0)); if q < t.minimo then raise exception 'La cantidad mínima de este producto es %', t.minimo; end if;
    perform pg_advisory_xact_lock(hashtext('inv' || t.codigo));
    select nombre into nom from ami360.farm_stock where codigo = t.codigo order by (bodega = '010') desc limit 1;
    pr := ami360.tat_precio_(t, d.plazo);
    if pr < ami360.tat_minimo_(t.costo, d.plazo) then raise exception 'El precio de «%» está en revisión. Escríbanos al 311 362 0668.', nom; end if;
    rem := q; lots := '[]';
    for l in select * from ami360.tat_lotes_(t.codigo) loop
      exit when rem <= 0;
      perform ami360.tat_mov010_(t.codigo, l.lote, l.vence, -least(rem, l.hay), 'APARTADO: pedido Tatamá sin facturar', d.nombre_drogueria, v_cod, 'Portal Tatamá (' || d.nombre_drogueria || ')');
      lots := lots || jsonb_build_array(jsonb_build_object('lote', l.lote, 'vence', l.vence, 'cant', least(rem, l.hay)));
      rem := rem - least(rem, l.hay);
    end loop;
    if rem > 0 then raise exception 'No hay suficiente «%»: faltan % unidades. Ajuste la cantidad.', nom, rem; end if;
    its := its || jsonb_build_array(jsonb_build_object('codigo', t.codigo, 'nombre', nom, 'cant', q, 'precio', pr, 'subtotal', q * pr, 'lotes', lots));
    tot := tot + q * pr;
  end loop;
  update ami360.tat_pedidos set codigo = v_cod, items = its, total = tot where id = v_id;
  perform ami360.tat_aviso_('🛒 Pedido Tatamá ' || v_cod || ' de ' || d.nombre_drogueria || ' (' || d.municipio || ') por $' || to_char(tot, 'FM999G999G999') || case when d.plazo > 0 then ' a ' || d.plazo || ' días' else ' de contado' end || '. Quedó APARTADO en Famisalud (010). Facture o cancele en Mi espacio › Droguerías Tatamá.');
  return jsonb_build_object('ok', true, 'codigo', v_cod, 'total', tot);
end $f$;
revoke all on function ami360.tat_pedido_crear(jsonb) from public, anon;
grant execute on function ami360.tat_pedido_crear(jsonb) to authenticated;

create or replace function ami360.tat_mis_pedidos()
returns jsonb language plpgsql stable security definer set search_path = ami360 as $f$
declare d ami360.tat_droguerias;
begin
  d := ami360.tat_yo_(); if d.id is null or not ami360.tat_verificado_() then return '[]'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('codigo', codigo, 'creado', creado, 'estado', estado, 'total', total, 'items', items, 'factura', factura_electronica) order by id desc), '[]') from ami360.tat_pedidos where drogueria_id = d.id);
end $f$;
revoke all on function ami360.tat_mis_pedidos() from public, anon;
grant execute on function ami360.tat_mis_pedidos() to authenticated;

-- Facturar (gerencia). Suelta el apartado de 010 y llama al traslado documental del módulo de Compras Tatamá:
--   CONTRATO: ami360.tat_portal_traslado_venta(p_pedido text, p_items jsonb, p_quien text) returns text (código del acta)
--   p_items = [{codigo, lote, vence, cant}] · debe pasar esas unidades 010 → 013 con acta y kardex en ambos lados y registrar la salida por venta en 013.
--   Si todavía no existe, NO factura: el pedido sigue APARTADO y las existencias no se tocan.
create or replace function ami360.tat_pedido_facturar(p_id bigint, p_factura text default null)
returns jsonb language plpgsql security definer set search_path = ami360 as $f$
declare pd ami360.tat_pedidos; k record; v_quien text := ami360.tat_quien_(); v_acta text; its jsonb := '[]';
begin
  if not ami360.es_rol('GERENCIA') then raise exception 'Solo gerencia'; end if;
  if to_regprocedure('ami360.tat_portal_traslado_venta(text,jsonb,text)') is null then
    raise exception 'Falta enganchar el traslado 010 → 013 del módulo Compras Tatamá. El pedido sigue apartado; no se tocó nada.'; end if;
  select * into pd from ami360.tat_pedidos where id = p_id for update;
  if pd.estado <> 'APARTADO' then raise exception 'El pedido ya está %', pd.estado; end if;
  for k in select * from ami360.farm_kardex where origen = 'TAT' and ref = pd.codigo and tipo = 'SALIDA' and not revertido order by id for update loop
    perform ami360.tat_mov010_(k.codigo, k.lote, k.fvence, k.cantidad, 'Se suelta el apartado: pasa a Tatamá para la venta', pd.codigo, pd.codigo, v_quien, true);
    update ami360.farm_kardex set revertido = true where id = k.id;
    its := its || jsonb_build_array(jsonb_build_object('codigo', k.codigo, 'lote', k.lote, 'vence', k.fvence, 'cant', k.cantidad));
  end loop;
  if jsonb_array_length(its) = 0 then raise exception 'El pedido no tiene apartado en el kardex'; end if;
  execute 'select ami360.tat_portal_traslado_venta($1, $2, $3)' into v_acta using pd.codigo, its, v_quien;
  update ami360.tat_pedidos set estado = 'FACTURADO', acta_codigo = v_acta, factura_electronica = nullif(trim(coalesce(p_factura,'')),''), actualizado = now(), actualizado_por = v_quien where id = p_id;
  return jsonb_build_object('ok', true, 'acta', v_acta);
end $f$;
revoke all on function ami360.tat_pedido_facturar(bigint, text) from public, anon;
grant execute on function ami360.tat_pedido_facturar(bigint, text) to authenticated;

create or replace function ami360.tat_pedido_cancelar(p_id bigint, p_motivo text)
returns void language plpgsql security definer set search_path = ami360 as $f$
declare pd ami360.tat_pedidos; k record; v_quien text := ami360.tat_quien_();
begin
  if not ami360.es_rol('GERENCIA') then raise exception 'Solo gerencia'; end if;
  select * into pd from ami360.tat_pedidos where id = p_id for update;
  if pd.estado <> 'APARTADO' then raise exception 'Solo se cancelan pedidos apartados (este está %)', pd.estado; end if;
  for k in select * from ami360.farm_kardex where origen = 'TAT' and ref = pd.codigo and tipo = 'SALIDA' and not revertido order by id for update loop
    perform ami360.tat_mov010_(k.codigo, k.lote, k.fvence, k.cantidad, 'Pedido Tatamá cancelado', left(p_motivo, 200), pd.codigo, v_quien, true);
    update ami360.farm_kardex set revertido = true where id = k.id;
  end loop;
  update ami360.tat_pedidos set estado = 'CANCELADO', notas = concat_ws(' · ', notas, 'Cancelado: ' || left(p_motivo, 300)), actualizado = now(), actualizado_por = v_quien where id = p_id;
end $f$;
revoke all on function ami360.tat_pedido_cancelar(bigint, text) from public, anon;
grant execute on function ami360.tat_pedido_cancelar(bigint, text) to authenticated;

create or replace function ami360.tat_pedido_nota(p_id bigint, p_estado text, p_notas text, p_factura text)
returns void language plpgsql security definer set search_path = ami360 as $f$
begin
  if not ami360.es_rol('GERENCIA') then raise exception 'Solo gerencia'; end if;
  update ami360.tat_pedidos set estado = case when upper(coalesce(p_estado,'')) = 'DESPACHADO' and estado = 'FACTURADO' then 'DESPACHADO' else estado end,
    notas = coalesce(p_notas, notas), factura_electronica = coalesce(nullif(trim(coalesce(p_factura,'')),''), factura_electronica), actualizado = now(), actualizado_por = ami360.tat_quien_() where id = p_id;
end $f$;
revoke all on function ami360.tat_pedido_nota(bigint, text, text, text) from public, anon;
grant execute on function ami360.tat_pedido_nota(bigint, text, text, text) to authenticated;

-- ============ VIGILANTE DE CANTIDADES ============
-- Compara lo que muestra el portal con la existencia real y revisa que nada quede vendido sin existencia.
-- La corre gerencia desde el 360 o una tarea programada (sin sesión de usuario). Con p_avisar=true avisa a gerencia si hay hallazgos.
create or replace function ami360.tat_vigilante(p_avisar boolean default false)
returns jsonb language plpgsql security definer set search_path = ami360 as $f$
declare h jsonb := '[]'; r record; v_txt text;
begin
  if auth.uid() is not null and not ami360.es_rol('GERENCIA') then raise exception 'Solo gerencia'; end if;
  for r in select s.codigo, s.nombre, s.bodega, s.lote, s.fvence, s.existen from ami360.farm_stock s join ami360.tat_portafolio t on t.codigo = s.codigo
           where s.bodega in ('010','013') and (s.existen < 0 or (s.existen > 0 and s.fvence is not null and s.fvence <= current_date)) loop
    h := h || jsonb_build_array(jsonb_build_object('tipo', case when r.existen < 0 then 'NEGATIVO' else 'VENCIDO_CON_UNIDADES' end, 'codigo', r.codigo, 'nombre', r.nombre, 'bodega', r.bodega, 'lote', r.lote, 'vence', r.fvence, 'cant', r.existen));
  end loop;
  for r in select t.codigo, l.lote, l.hay, (select coalesce(sum(existen),0) from ami360.farm_stock s where s.codigo = t.codigo and s.bodega = '010' and upper(coalesce(s.lote,'')) = upper(coalesce(l.lote,''))) fis
           from ami360.tat_portafolio t, ami360.tat_lotes_(t.codigo) l where t.activo loop
    if r.hay > r.fis then h := h || jsonb_build_array(jsonb_build_object('tipo', 'PORTAL_MAYOR_QUE_FISICO', 'codigo', r.codigo, 'lote', r.lote, 'portal', r.hay, 'fisico', r.fis)); end if;
  end loop;
  for r in select p.codigo, (select coalesce(sum((i->>'cant')::numeric),0) from jsonb_array_elements(p.items) i) pedido,
                  (select coalesce(sum(k.cantidad),0) from ami360.farm_kardex k where k.origen = 'TAT' and k.ref = p.codigo and k.tipo = 'SALIDA' and not k.revertido) apartado
           from ami360.tat_pedidos p where p.estado = 'APARTADO' loop
    if r.pedido <> r.apartado then h := h || jsonb_build_array(jsonb_build_object('tipo', 'APARTADO_DESCUADRADO', 'pedido', r.codigo, 'pedido_cant', r.pedido, 'apartado', r.apartado)); end if;
  end loop;
  for r in select k.codigo, k.nombre, k.cantidad, k.origen, k.ref, k.en from ami360.farm_kardex k join ami360.tat_portafolio t on t.codigo = k.codigo
           where k.bodega = 'SIN' and not k.revertido and k.en > now() - interval '24 hours' loop
    h := h || jsonb_build_array(jsonb_build_object('tipo', 'VENDIDO_SIN_EXISTENCIA', 'codigo', r.codigo, 'nombre', r.nombre, 'cant', r.cantidad, 'origen', r.origen, 'ref', r.ref, 'en', r.en));
  end loop;
  for r in select codigo, costo, precio_contado from ami360.tat_portafolio where activo and precio_contado < ami360.tat_minimo_(costo, 0) loop
    h := h || jsonb_build_array(jsonb_build_object('tipo', 'PRECIO_BAJO_MINIMO', 'codigo', r.codigo, 'costo', r.costo, 'precio', r.precio_contado));
  end loop;
  if p_avisar and jsonb_array_length(h) > 0 then
    select string_agg((x->>'tipo') || ' ' || coalesce(x->>'nombre', x->>'codigo', x->>'pedido', ''), ' · ') into v_txt from jsonb_array_elements(h) x;
    perform ami360.tat_aviso_('👀 Vigilante Tatamá: ' || jsonb_array_length(h) || ' cosa(s) por revisar: ' || left(v_txt, 800));
  end if;
  return jsonb_build_object('ok', jsonb_array_length(h) = 0, 'revisado', now(), 'hallazgos', h);
end $f$;
revoke all on function ami360.tat_vigilante(boolean) from public, anon;
grant execute on function ami360.tat_vigilante(boolean) to authenticated;

-- Permisos para la Edge Function «tatama» (service_role)
grant select, insert, update on ami360.tat_portal_config, ami360.tat_droguerias, ami360.tat_documentos, ami360.tat_portafolio, ami360.tat_pedidos, ami360.tat_otp to service_role;
grant execute on function ami360.tat_aviso_(text), ami360.tat_vigilante(boolean) to service_role;
