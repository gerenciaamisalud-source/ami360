-- v399 · TATAMÁ INSTITUCIONAL · PORTAL DE INSTITUCIONES (29-dic-2026, orden de Edwin 15:35)
-- «Otro motorcito, no para droguerías sino para instituciones»: IPS, ESE, hospitales, clínicas, EPS, operadores, Fuerzas Militares/Policía.
-- · Registro público con documentos (bucket PRIVADO «tatama-inst-docs»); al registrarse recibe una CLAVE DE ACCESO (se guarda solo el hash).
--   Con NIT + clave entra en cualquier estado: mientras no esté APROBADA ve el catálogo SIN precios y el estado de sus documentos.
-- · Catálogo = productos con precio Tatamá INSTITUCIONAL APROBADO (tatama_precios, «Procesar producto»). El portal solo MUESTRA esos precios.
-- · STOCK COMPARTIDO INSTITUCIONAL (una sola cuenta, sin copias):
--     disponible = Depósito 009 vendible (inv_lotes_: ya descuenta apartados de ML/página y ventas pendientes)
--                + Tatamá 013 línea INSTITUCIONAL todavía no remitida (tatama_stock ubic 013)
--   Como se calcula en vivo, lo que se venda o dispense en el depósito 009 baja de una vez lo que ve el portal, y lo que pida el portal
--   se aparta en el kardex (origen 'TATI') y deja de estar disponible en el depósito. Salida FEFO por lote (vence primero, sin importar la
--   bodega); si dos lotes vencen igual, sale primero el 009 (ya está en Anserma, remitido). Lotes vencidos nunca se ofrecen.
--   Una salida de 009 de un lote que vino por Tatamá baja también los libros de Tatamá (trigger tatama_k_salida, ya existente).
-- · Pedido: aparta de una vez (regla del 23-dic: lo apartado se descuenta para que no se venda por otro lado). Cancelar devuelve todo.
--   Estados: APARTADO → APROBADO → ALISTADO → FACTURADO → DESPACHADO (o CANCELADO). La factura TAT se hace aparte: NO volver a descontar.
-- · Control especial: solo instituciones con la resolución de inscripción ante el FRE/UAE-FNE APROBADA por gerencia (Res. 1478/2006 art. 11).
-- Solo tablas y funciones nuevas: no modifica datos ni funciones existentes.

-- ============ TABLAS ============
create table if not exists ami360.tat_inst_config (
  id int primary key default 1 check (id = 1),
  registro_abierto boolean not null default true,
  pedidos_activos boolean not null default true,
  pedido_minimo numeric not null default 0,
  actualizado timestamptz, actualizado_por text
);
alter table ami360.tat_inst_config enable row level security;
insert into ami360.tat_inst_config (id) values (1) on conflict (id) do nothing;

create table if not exists ami360.tat_inst_instituciones (
  id bigint generated always as identity primary key,
  codigo text unique,
  tipo text not null check (tipo in ('IPS','ESE','HOSPITAL','CLINICA','EPS','OPERADOR','FUERZA_PUBLICA','OTRA')),
  razon_social text not null,
  nit text not null,
  nombre_comercial text,
  cod_habilitacion text,
  direccion text not null, municipio text not null, departamento text not null,
  rep_nombre text not null, rep_cedula text not null,
  dt_nombre text not null, dt_profesion text, dt_tarjeta text not null,
  contacto_nombre text, celular text not null, correo text not null,
  carpeta text not null,
  plazo int not null default 0 check (plazo in (0,30,60,90,120)),
  cupo numeric,                                  -- NULL = sin tope; con plazo > 0 los pedidos sin pagar no pueden pasarlo
  estado text not null default 'EN REVISIÓN' check (estado in ('EN REVISIÓN','FALTA ALGO','APROBADA','RECHAZADA','SUSPENDIDA')),
  notas text,
  clave_hash text, clave_en timestamptz,
  autoriza_datos boolean not null, autoriza_texto text, autoriza_en timestamptz not null default now(),
  ip_hash text,
  creado timestamptz not null default now(), actualizado timestamptz, actualizado_por text
);
alter table ami360.tat_inst_instituciones enable row level security;
create index if not exists tat_inst_nit on ami360.tat_inst_instituciones (nit);

create table if not exists ami360.tat_inst_documentos (
  id bigint generated always as identity primary key,
  inst_id bigint not null references ami360.tat_inst_instituciones(id) on delete cascade,
  tipo text not null check (tipo in ('RUT','CAMARA','CEDULA','HABILITACION','SANITARIA','DT','FRE','OTRO')),
  path text not null unique, mime text, nombre text,
  estado text not null default 'PENDIENTE' check (estado in ('PENDIENTE','APROBADO','OBSERVADO','RECHAZADO')),
  obs text, vence date, revisado_por text, revisado_en timestamptz,
  creado timestamptz not null default now()
);
alter table ami360.tat_inst_documentos enable row level security;
create index if not exists tat_inst_doc_i on ami360.tat_inst_documentos (inst_id, tipo);

create table if not exists ami360.tat_inst_sesiones (
  id bigint generated always as identity primary key,
  inst_id bigint not null references ami360.tat_inst_instituciones(id) on delete cascade,
  token_hash text not null unique, expira timestamptz not null, creado timestamptz not null default now()
);
alter table ami360.tat_inst_sesiones enable row level security;

create table if not exists ami360.tat_inst_intentos (
  id bigint generated always as identity primary key, nit text, ip_hash text, ok boolean, en timestamptz not null default now()
);
alter table ami360.tat_inst_intentos enable row level security;

create table if not exists ami360.tat_inst_productos (   -- ajustes opcionales por producto (si no hay fila: visible, mínimo 1)
  codigo text primary key, activo boolean not null default true, minimo int not null default 1 check (minimo >= 1),
  descripcion text, foto_url text, actualizado timestamptz, actualizado_por text
);
alter table ami360.tat_inst_productos enable row level security;

create table if not exists ami360.tat_inst_pedidos (
  id bigint generated always as identity primary key,
  codigo text unique,
  inst_id bigint not null references ami360.tat_inst_instituciones(id),
  plazo int not null default 0,
  items jsonb not null default '[]',
  total numeric not null default 0,
  estado text not null default 'APARTADO' check (estado in ('APARTADO','APROBADO','ALISTADO','FACTURADO','DESPACHADO','CANCELADO')),
  pagado boolean not null default false,
  notas_cliente text, notas text, factura text, guia text,
  prueba boolean not null default false,
  creado timestamptz not null default now(), actualizado timestamptz, actualizado_por text
);
alter table ami360.tat_inst_pedidos enable row level security;

create table if not exists ami360.tat_inst_docs_tatama (   -- documentos de Tatamá que descargan las instituciones aprobadas
  id bigint generated always as identity primary key,
  titulo text not null, tipo text not null default 'EMPRESA', codigo text,   -- codigo NULL = de la empresa; con código = del producto
  path text not null, vence date, visible boolean not null default true,
  creado timestamptz not null default now(), por text
);
alter table ami360.tat_inst_docs_tatama enable row level security;

revoke all on ami360.tat_inst_config, ami360.tat_inst_instituciones, ami360.tat_inst_documentos, ami360.tat_inst_sesiones, ami360.tat_inst_intentos,
  ami360.tat_inst_productos, ami360.tat_inst_pedidos, ami360.tat_inst_docs_tatama from anon;
grant select on ami360.tat_inst_config, ami360.tat_inst_instituciones, ami360.tat_inst_documentos, ami360.tat_inst_productos, ami360.tat_inst_pedidos, ami360.tat_inst_docs_tatama to authenticated;
create policy tat_inst_cfg_ger on ami360.tat_inst_config for select to authenticated using (ami360.es_rol('GERENCIA'));
create policy tat_inst_ins_ger on ami360.tat_inst_instituciones for select to authenticated using (ami360.es_rol('GERENCIA'));
create policy tat_inst_doc_ger on ami360.tat_inst_documentos for select to authenticated using (ami360.es_rol('GERENCIA'));
create policy tat_inst_pro_ger on ami360.tat_inst_productos for select to authenticated using (ami360.es_rol('GERENCIA'));
create policy tat_inst_ped_ger on ami360.tat_inst_pedidos for select to authenticated using (ami360.es_rol('GERENCIA'));
create policy tat_inst_dtt_ger on ami360.tat_inst_docs_tatama for select to authenticated using (ami360.es_rol('GERENCIA'));
-- tat_inst_sesiones / tat_inst_intentos: RLS sin políticas (solo funciones security definer)

-- ============ BUCKETS ============
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tatama-inst-docs','tatama-inst-docs', false, 10485760, array['application/pdf','image/jpeg','image/png'])
on conflict (id) do nothing;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tatama-inst-pub','tatama-inst-pub', true, 15728640, array['application/pdf','image/jpeg','image/png'])
on conflict (id) do nothing;

create or replace function ami360.tat_inst_subida_ok()
returns boolean language sql stable security definer set search_path = storage, public as $f$
  select (select count(*) from storage.objects where bucket_id = 'tatama-inst-docs' and created_at > now() - interval '10 minutes') < 60
     and (select count(*) from storage.objects where bucket_id = 'tatama-inst-docs' and created_at > now() - interval '1 day') < 400
     and (select registro_abierto from ami360.tat_inst_config where id = 1);
$f$;
revoke all on function ami360.tat_inst_subida_ok() from public;
grant execute on function ami360.tat_inst_subida_ok() to anon, authenticated;

create policy tat_inst_subir_publico on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'tatama-inst-docs' and (storage.foldername(name))[1] = 'solicitudes' and ami360.tat_inst_subida_ok());
create policy tat_inst_ver_gerencia on storage.objects for select to authenticated
  using (bucket_id = 'tatama-inst-docs' and ami360.es_rol('GERENCIA'));
create policy tat_inst_pub_subir on storage.objects for insert to authenticated with check (bucket_id = 'tatama-inst-pub' and ami360.es_rol('GERENCIA'));
create policy tat_inst_pub_cambiar on storage.objects for update to authenticated using (bucket_id = 'tatama-inst-pub' and ami360.es_rol('GERENCIA'));

-- ============ UTILIDADES ============
create or replace function ami360.tat_inst_hash_(t text) returns text language sql immutable set search_path = extensions, public as $f$
  select encode(extensions.digest('tati·' || coalesce(t,''), 'sha256'), 'hex') $f$;
revoke all on function ami360.tat_inst_hash_(text) from public, anon, authenticated;

-- Clave de 12 caracteres (sin 0/O/1/I/L), formato XXXX-XXXX-XXXX
create or replace function ami360.tat_inst_clave_nueva_() returns text language plpgsql volatile set search_path = extensions, public as $f$
declare a text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; b bytea := extensions.gen_random_bytes(12); r text := ''; i int;
begin
  for i in 0..11 loop r := r || substr(a, (get_byte(b, i) % 31) + 1, 1); if i in (3,7) then r := r || '-'; end if; end loop;
  return r;
end $f$;
revoke all on function ami360.tat_inst_clave_nueva_() from public, anon, authenticated;

create or replace function ami360.tat_inst_clave_hash_(p_nit text, p_clave text) returns text language sql immutable as $f$
  select ami360.tat_inst_hash_(regexp_replace(coalesce(p_nit,''), '\D', '', 'g') || '|' || upper(regexp_replace(coalesce(p_clave,''), '[^A-Za-z0-9]', '', 'g'))) $f$;
revoke all on function ami360.tat_inst_clave_hash_(text, text) from public, anon, authenticated;

create or replace function ami360.tat_inst_ses_(p_ses text) returns ami360.tat_inst_instituciones language sql stable security definer set search_path = ami360 as $f$
  select i.* from ami360.tat_inst_sesiones s join ami360.tat_inst_instituciones i on i.id = s.inst_id
  where s.token_hash = ami360.tat_inst_hash_(p_ses) and s.expira > now() and i.estado <> 'RECHAZADA' limit 1 $f$;
revoke all on function ami360.tat_inst_ses_(text) from public, anon, authenticated;

-- Último documento de cada tipo
create or replace function ami360.tat_inst_docs_(p_inst bigint) returns setof ami360.tat_inst_documentos language sql stable security definer set search_path = ami360 as $f$
  select distinct on (tipo) * from ami360.tat_inst_documentos where inst_id = p_inst order by tipo, id desc $f$;
revoke all on function ami360.tat_inst_docs_(bigint) from public, anon, authenticated;

create or replace function ami360.tat_inst_fre_ok_(p_inst bigint) returns boolean language sql stable security definer set search_path = ami360 as $f$
  select exists (select 1 from ami360.tat_inst_docs_(p_inst) d where d.tipo = 'FRE' and d.estado = 'APROBADO' and (d.vence is null or d.vence >= current_date)) $f$;
revoke all on function ami360.tat_inst_fre_ok_(bigint) from public, anon, authenticated;

create or replace function ami360.tat_inst_es_ce_(p_cod text) returns boolean language sql stable security definer set search_path = ami360 as $f$
  select coalesce((select bool_or(control_especial) from ami360.tatama_compra_lineas where codigo = p_cod), false) $f$;
revoke all on function ami360.tat_inst_es_ce_(text) from public, anon, authenticated;

-- ============ STOCK COMPARTIDO INSTITUCIONAL ============
-- Lotes vendibles, en orden de salida (FEFO; empate → 009 primero). Unidades = unidad de inventario del 360.
create or replace function ami360.tat_inst_lotes_(p_cod text) returns table(ubic text, lote text, vence date, hay numeric) language sql stable security definer set search_path = ami360 as $f$
  select * from (
    select '009'::text, l.lote, l.vence, floor(l.hay) from ami360.inv_lotes_(p_cod) l
     where l.bodega = '009' and floor(l.hay) > 0 and (l.vence is null or l.vence > current_date)
    union all
    select '013'::text, s.lote, s.fvence, floor(s.cant) from ami360.tatama_stock s
     where s.codigo = p_cod and s.ubic = '013' and floor(s.cant) > 0 and (s.fvence is null or s.fvence > current_date)
       and coalesce(nullif(s.linea,''), (select cl.linea from ami360.tatama_compra_lineas cl where cl.compra_id = s.compra_id and cl.codigo = s.codigo limit 1), 'COMERCIAL') = 'INSTITUCIONAL'
  ) z(ubic, lote, vence, hay)
  order by vence nulls last, (ubic = '009') desc, lote $f$;
revoke all on function ami360.tat_inst_lotes_(text) from public, anon, authenticated;

-- Unidades de inventario por presentación que se vende (de la lista de precios aprobada)
create or replace function ami360.tat_inst_factor_(p_cod text) returns numeric language sql stable security definer set search_path = ami360 as $f$
  select greatest(1, coalesce((select nullif(und_caja,0) from ami360.tatama_precios where codigo = p_cod and linea = 'INSTITUCIONAL'), 1)) $f$;
revoke all on function ami360.tat_inst_factor_(text) from public, anon, authenticated;

create or replace function ami360.tat_inst_precio_(p ami360.tatama_precios, p_plazo int) returns numeric language sql immutable as $f$
  select case coalesce(p_plazo,0) when 30 then coalesce(p.d30, p.contado) when 60 then coalesce(p.d60, p.d30, p.contado)
    when 90 then coalesce(p.d90, p.d60, p.d30, p.contado) when 120 then coalesce(p.d120, p.d90, p.d60, p.d30, p.contado) else p.contado end $f$;

-- Ficha del producto para el catálogo (sin precios)
create or replace function ami360.tat_inst_ficha_(p_cod text) returns jsonb language sql stable security definer set search_path = ami360 as $f$
  select jsonb_build_object('codigo', p_cod,
    'nombre', coalesce((select nombre from ami360.farm_stock where codigo = p_cod order by (bodega = '009') desc, id desc limit 1), (select nombre from ami360.tatama_stock where codigo = p_cod limit 1), tp.nombre),
    'laboratorio', coalesce(cl.laboratorio, fs.laboratorio), 'cum', coalesce(cl.cum, fs.cum), 'invima', coalesce(cl.invima, fs.invima),
    'invima_vence', cl.invima_vence, 'invima_estado', cl.invima_estado, 'ium', cl.ium, 'atc', cl.atc,
    'principio', cl.principio, 'concentracion', cl.concentracion,
    'presentacion', coalesce(mu.presentacion, cl.presentacion), 'contenido', coalesce(mu.contenido, cl.und_min_caja), 'unidad_min', coalesce(mu.unidad_min, cl.unidad_min),
    'almacenamiento', cl.almacenamiento, 'control_especial', ami360.tat_inst_es_ce_(p_cod),
    'foto', coalesce(ip.foto_url, (select foto_url from ami360.tat_portafolio where codigo = p_cod)), 'descripcion', ip.descripcion,
    'minimo', coalesce(ip.minimo, 1), 'factor', ami360.tat_inst_factor_(p_cod))
  from (select p_cod c) x
  left join ami360.tatama_precios tp on tp.codigo = p_cod and tp.linea = 'INSTITUCIONAL'
  left join lateral (select * from ami360.tatama_compra_lineas where codigo = p_cod order by id desc limit 1) cl on true
  left join lateral (select laboratorio, cum, invima from ami360.farm_stock where codigo = p_cod order by (bodega = '009') desc, id desc limit 1) fs on true
  left join ami360.med_unidad mu on mu.codigo = p_cod
  left join ami360.tat_inst_productos ip on ip.codigo = p_cod $f$;
revoke all on function ami360.tat_inst_ficha_(text) from public, anon, authenticated;

-- Productos del portal: precio institucional APROBADO y no ocultos por gerencia
create or replace function ami360.tat_inst_codigos_() returns setof text language sql stable security definer set search_path = ami360 as $f$
  select p.codigo from ami360.tatama_precios p left join ami360.tat_inst_productos ip on ip.codigo = p.codigo
  where p.linea = 'INSTITUCIONAL' and p.estado = 'APROBADO' and coalesce(p.contado,0) > 0 and coalesce(ip.activo, true) $f$;
revoke all on function ami360.tat_inst_codigos_() from public, anon, authenticated;

-- Movimiento de un lote del stock compartido (009 = farm_stock + farm_kardex; 013 = tatama_stock + tatama_kardex). Origen 'TATI'.
create or replace function ami360.tat_inst_mov_(p_ubic text, p_codigo text, p_lote text, p_fvence date, p_delta numeric, p_motivo text, p_detalle text, p_ref text, p_quien text, p_revertido boolean default false)
returns bigint language plpgsql security definer set search_path = ami360, public as $f$
declare s ami360.farm_stock; t ami360.tatama_stock; v_lote text := upper(trim(coalesce(p_lote,''))); v_antes numeric; v_tot numeric; v_id bigint;
begin
  if coalesce(p_delta,0) = 0 then return null; end if;
  if p_ubic = '009' then
    select * into s from ami360.farm_stock where bodega = '009' and codigo = p_codigo and upper(coalesce(lote,'')) = v_lote
      and (p_fvence is null or fvence is not distinct from p_fvence) order by existen desc, id limit 1 for update;
    if not found then raise exception 'No está el lote % de % en el Depósito (009)', v_lote, p_codigo; end if;
    v_antes := coalesce(s.existen, 0);
    if v_antes + p_delta < 0 then raise exception 'Solo hay % de «%» lote % en el Depósito', v_antes, s.nombre, v_lote; end if;
    update ami360.farm_stock set existen = v_antes + p_delta where id = s.id;
    insert into ami360.farm_kardex (bodega, codigo, nombre, lote, fvence, tipo, motivo, detalle, cantidad, antes, despues, por, por_id, por_auth, origen, ref, revertido)
    values ('009', s.codigo, s.nombre, s.lote, s.fvence, case when p_delta > 0 then 'ENTRADA' else 'SALIDA' end, p_motivo, p_detalle, abs(p_delta), v_antes, v_antes + p_delta,
            p_quien, ami360.mi_personal_id(), auth.uid(), 'TATI', p_ref, p_revertido) returning id into v_id;
    return v_id;
  elsif p_ubic = '013' then
    select * into t from ami360.tatama_stock where codigo = p_codigo and lote = v_lote and ubic = '013' for update;
    if not found then raise exception 'No está el lote % de % en Tatamá (013)', v_lote, p_codigo; end if;
    if t.cant + p_delta < 0 then raise exception 'Solo hay % de «%» lote % en Tatamá (013)', t.cant, t.nombre, v_lote; end if;
    select coalesce(sum(cant),0) into v_tot from ami360.tatama_stock where codigo = t.codigo and lote = t.lote;
    update ami360.tatama_stock set cant = cant + p_delta where id = t.id;
    insert into ami360.tatama_kardex (codigo, nombre, lote, ubic, tipo, cantidad, total_antes, total_despues, origen, ref, detalle, por)
    values (t.codigo, t.nombre, t.lote, '013', case when p_delta > 0 then 'ENTRADA' else 'SALIDA' end, abs(p_delta), v_tot, v_tot + p_delta, 'TATI', p_ref, p_motivo || coalesce(' · ' || p_detalle, ''), p_quien)
    returning id into v_id;
    return v_id;
  end if;
  raise exception 'Ubicación no válida: %', p_ubic;
end $f$;
revoke all on function ami360.tat_inst_mov_(text,text,text,date,numeric,text,text,text,text,boolean) from public, anon, authenticated;

-- Vista única del stock compartido (para gerencia y el vigilante)
create or replace function ami360.tat_inst_stock(p_codigo text default null)
returns jsonb language plpgsql stable security definer set search_path = ami360 as $f$
begin
  if not ami360.es_rol('GERENCIA') then raise exception 'Solo gerencia'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('codigo', c, 'nombre', ami360.tat_inst_ficha_(c)->>'nombre', 'factor', ami360.tat_inst_factor_(c),
      'lotes', (select coalesce(jsonb_agg(jsonb_build_object('ubic', l.ubic, 'lote', l.lote, 'vence', l.vence, 'hay', l.hay)), '[]') from ami360.tat_inst_lotes_(c) l),
      'en_009', (select coalesce(sum(hay),0) from ami360.tat_inst_lotes_(c) l where l.ubic = '009'),
      'en_013', (select coalesce(sum(hay),0) from ami360.tat_inst_lotes_(c) l where l.ubic = '013'),
      'disponible', (select coalesce(sum(hay),0) from ami360.tat_inst_lotes_(c) l),
      'apartado', (select coalesce(sum((lo->>'cant')::numeric),0) from ami360.tat_inst_pedidos pd, jsonb_array_elements(pd.items) it, jsonb_array_elements(it->'lotes') lo
                   where pd.estado in ('APARTADO','APROBADO','ALISTADO') and it->>'codigo' = c),
      'precio', (select jsonb_build_object('contado', contado, 'd30', d30, 'd60', d60, 'd90', d90, 'd120', d120, 'estado', estado, 'regulado', regulado) from ami360.tatama_precios where codigo = c and linea = 'INSTITUCIONAL'),
      'ajuste', (select to_jsonb(ip) from ami360.tat_inst_productos ip where ip.codigo = c)) order by c), '[]')
    from (select codigo c from ami360.tatama_precios where linea = 'INSTITUCIONAL' and (p_codigo is null or codigo = p_codigo)) z);
end $f$;
revoke all on function ami360.tat_inst_stock(text) from public, anon;
grant execute on function ami360.tat_inst_stock(text) to authenticated;

-- ============ PÚBLICO ============
create or replace function ami360.tat_inst_publica()
returns jsonb language sql stable security definer set search_path = ami360 as $f$
  select jsonb_build_object('registro_abierto', c.registro_abierto, 'pedidos_activos', c.pedidos_activos,
    'productos', (select coalesce(jsonb_agg(f - 'factor' - 'minimo' || jsonb_build_object('disponible', (select coalesce(sum(hay),0) from ami360.tat_inst_lotes_(f->>'codigo')) >= (f->>'factor')::numeric)
                   order by f->>'nombre'), '[]') from (select ami360.tat_inst_ficha_(x) f from ami360.tat_inst_codigos_() x) q))
  from ami360.tat_inst_config c where c.id = 1 $f$;
revoke all on function ami360.tat_inst_publica() from public;
grant execute on function ami360.tat_inst_publica() to anon, authenticated;

create or replace function ami360.tat_inst_registrar(p jsonb)
returns jsonb language plpgsql security definer set search_path = ami360, public as $f$
declare v_nit text; v_cel text; v_mail text; v_car text; v_ip text; v_iph text; v_id bigint; v_cod text; t text; v_path text; v_clave text; v_tipo text;
begin
  if coalesce(trim(p->>'web_hp'), '') <> '' then return jsonb_build_object('ok', true, 'codigo', 'OK', 'clave', 'OK'); end if;
  if not (select registro_abierto from ami360.tat_inst_config where id = 1) then return jsonb_build_object('ok', false, 'error', 'El registro está cerrado por ahora.'); end if;
  v_nit := regexp_replace(split_part(coalesce(p->>'nit',''), '-', 1), '\D', '', 'g');
  v_cel := regexp_replace(coalesce(p->>'celular',''), '\D', '', 'g'); if length(v_cel) = 12 and v_cel like '57%' then v_cel := substr(v_cel, 3); end if;
  v_mail := lower(trim(coalesce(p->>'correo','')));
  v_car := coalesce(p->>'carpeta','');
  v_tipo := upper(coalesce(p->>'tipo',''));
  if v_tipo not in ('IPS','ESE','HOSPITAL','CLINICA','EPS','OPERADOR','FUERZA_PUBLICA','OTRA') then return jsonb_build_object('ok', false, 'error', 'Escoja el tipo de institución.'); end if;
  if length(v_nit) < 6 or length(v_nit) > 12 then return jsonb_build_object('ok', false, 'error', 'Revise el NIT (sin dígito de verificación).'); end if;
  if v_cel !~ '^3\d{9}$' then return jsonb_build_object('ok', false, 'error', 'Revise el celular (10 dígitos, empieza por 3).'); end if;
  if v_mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('ok', false, 'error', 'Revise el correo electrónico.'); end if;
  foreach t in array array['razon_social','direccion','municipio','departamento','rep_nombre','rep_cedula','dt_nombre','dt_tarjeta'] loop
    if length(trim(coalesce(p->>t,''))) < 2 then return jsonb_build_object('ok', false, 'error', 'Falta un dato obligatorio: ' || replace(t,'_',' ') || '.'); end if;
  end loop;
  if coalesce((p->>'autoriza_datos')::boolean, false) is not true then return jsonb_build_object('ok', false, 'error', 'Debe autorizar el tratamiento de datos personales.'); end if;
  v_ip := split_part(coalesce(current_setting('request.headers', true)::json->>'cf-connecting-ip', current_setting('request.headers', true)::json->>'x-forwarded-for', ''), ',', 1);
  v_iph := md5('tati' || v_ip);
  if (select count(*) from ami360.tat_inst_instituciones where ip_hash = v_iph and creado > now() - interval '1 day') >= 4
     or (select count(*) from ami360.tat_inst_instituciones where creado > now() - interval '10 minutes') >= 15 then
    return jsonb_build_object('ok', false, 'error', 'Recibimos muchas solicitudes en poco tiempo. Intente de nuevo más tarde.'); end if;
  if exists (select 1 from ami360.tat_inst_instituciones where nit = v_nit and estado <> 'RECHAZADA') then
    return jsonb_build_object('ok', false, 'error', 'Ya hay una solicitud con este NIT. Ingrese con su clave o escríbanos al WhatsApp 311 362 0668.'); end if;
  if v_car !~ '^[0-9a-f-]{36}$' then return jsonb_build_object('ok', false, 'error', 'Vuelva a adjuntar los documentos.'); end if;
  foreach t in array array['RUT','CAMARA','CEDULA','HABILITACION','SANITARIA','DT'] loop
    v_path := p->'docs'->>t;
    if v_path is null or split_part(v_path, '/', 2) <> v_car or split_part(v_path, '/', 1) <> 'solicitudes'
       or not exists (select 1 from storage.objects where bucket_id = 'tatama-inst-docs' and name = v_path and created_at > now() - interval '2 hours') then
      return jsonb_build_object('ok', false, 'error', 'Falta adjuntar: ' || case t when 'RUT' then 'RUT' when 'CAMARA' then 'Cámara de Comercio o acto de creación' when 'CEDULA' then 'cédula del representante legal'
        when 'HABILITACION' then 'habilitación REPS o resolución de autorización' when 'SANITARIA' then 'concepto sanitario' else 'documentos del director técnico' end || '.'); end if;
  end loop;
  if exists (select 1 from ami360.tat_inst_instituciones where carpeta = v_car) then return jsonb_build_object('ok', false, 'error', 'Vuelva a adjuntar los documentos.'); end if;
  v_clave := ami360.tat_inst_clave_nueva_();
  insert into ami360.tat_inst_instituciones (tipo, razon_social, nit, nombre_comercial, cod_habilitacion, direccion, municipio, departamento, rep_nombre, rep_cedula,
    dt_nombre, dt_profesion, dt_tarjeta, contacto_nombre, celular, correo, carpeta, clave_hash, clave_en, autoriza_datos, autoriza_texto, ip_hash)
  values (v_tipo, left(upper(trim(p->>'razon_social')),200), v_nit, nullif(left(upper(trim(coalesce(p->>'nombre_comercial',''))),200),''), nullif(left(trim(coalesce(p->>'cod_habilitacion','')),40),''),
    left(trim(p->>'direccion'),200), left(initcap(lower(trim(p->>'municipio'))),80), left(initcap(lower(trim(p->>'departamento'))),80),
    left(initcap(lower(trim(p->>'rep_nombre'))),150), regexp_replace(p->>'rep_cedula','\D','','g'),
    left(initcap(lower(trim(p->>'dt_nombre'))),150), left(p->>'dt_profesion',60), left(trim(p->>'dt_tarjeta'),60), nullif(left(initcap(lower(trim(coalesce(p->>'contacto_nombre','')))),150),''),
    v_cel, v_mail, v_car, ami360.tat_inst_clave_hash_(v_nit, v_clave), now(), true, left(p->>'autoriza_texto', 3000), v_iph)
  returning id into v_id;
  v_cod := 'TATI-' || to_char(now() at time zone 'America/Bogota', 'YYMM') || '-' || lpad(v_id::text, 4, '0');
  update ami360.tat_inst_instituciones set codigo = v_cod where id = v_id;
  foreach t in array array['RUT','CAMARA','CEDULA','HABILITACION','SANITARIA','DT','FRE','OTRO'] loop
    v_path := p->'docs'->>t;
    if v_path is not null and split_part(v_path, '/', 2) = v_car and exists (select 1 from storage.objects where bucket_id = 'tatama-inst-docs' and name = v_path) then
      insert into ami360.tat_inst_documentos (inst_id, tipo, path, mime) values (v_id, t, v_path, (select metadata->>'mimetype' from storage.objects where bucket_id = 'tatama-inst-docs' and name = v_path));
    end if;
  end loop;
  perform ami360.tat_aviso_('🏥 Nueva institución registrada en Tatamá institucional ' || v_cod || ': ' || upper(trim(p->>'razon_social')) || ' (' || v_tipo || ', NIT ' || v_nit || ', ' || initcap(lower(trim(p->>'municipio'))) || '). Revise los documentos en Mi espacio › Instituciones Tatamá.');
  return jsonb_build_object('ok', true, 'codigo', v_cod, 'clave', v_clave);
end $f$;
revoke all on function ami360.tat_inst_registrar(jsonb) from public;
grant execute on function ami360.tat_inst_registrar(jsonb) to anon, authenticated;

-- Ingreso con NIT + clave → sesión de 12 horas
create or replace function ami360.tat_inst_entrar(p_nit text, p_clave text)
returns jsonb language plpgsql security definer set search_path = ami360, extensions, public as $f$
declare v_nit text := regexp_replace(split_part(coalesce(p_nit,''), '-', 1), '\D', '', 'g'); v_ip text; v_iph text; i ami360.tat_inst_instituciones; v_tok text;
begin
  v_ip := split_part(coalesce(current_setting('request.headers', true)::json->>'cf-connecting-ip', current_setting('request.headers', true)::json->>'x-forwarded-for', ''), ',', 1);
  v_iph := md5('tati' || v_ip);
  if (select count(*) from ami360.tat_inst_intentos where nit = v_nit and not ok and en > now() - interval '1 hour') >= 6
     or (select count(*) from ami360.tat_inst_intentos where ip_hash = v_iph and not ok and en > now() - interval '1 hour') >= 20 then
    return jsonb_build_object('ok', false, 'error', 'Demasiados intentos. Espere una hora o escríbanos al 311 362 0668.'); end if;
  select * into i from ami360.tat_inst_instituciones where nit = v_nit and estado <> 'RECHAZADA' and clave_hash = ami360.tat_inst_clave_hash_(v_nit, p_clave) order by id desc limit 1;
  insert into ami360.tat_inst_intentos (nit, ip_hash, ok) values (v_nit, v_iph, i.id is not null);
  if i.id is null then return jsonb_build_object('ok', false, 'error', 'NIT o clave incorrectos.'); end if;
  v_tok := encode(extensions.gen_random_bytes(24), 'hex');
  delete from ami360.tat_inst_sesiones where expira < now() - interval '1 day';
  insert into ami360.tat_inst_sesiones (inst_id, token_hash, expira) values (i.id, ami360.tat_inst_hash_(v_tok), now() + interval '12 hours');
  return jsonb_build_object('ok', true, 'ses', v_tok);
end $f$;
revoke all on function ami360.tat_inst_entrar(text, text) from public;
grant execute on function ami360.tat_inst_entrar(text, text) to anon, authenticated;

create or replace function ami360.tat_inst_salir(p_ses text) returns void language sql security definer set search_path = ami360 as $f$
  delete from ami360.tat_inst_sesiones where token_hash = ami360.tat_inst_hash_(p_ses) $f$;
revoke all on function ami360.tat_inst_salir(text) from public;
grant execute on function ami360.tat_inst_salir(text) to anon, authenticated;

create or replace function ami360.tat_inst_yo(p_ses text)
returns jsonb language plpgsql stable security definer set search_path = ami360 as $f$
declare i ami360.tat_inst_instituciones;
begin
  i := ami360.tat_inst_ses_(p_ses); if i.id is null then return jsonb_build_object('ok', false, 'error', 'Su sesión venció. Ingrese de nuevo.'); end if;
  return jsonb_build_object('ok', true, 'codigo', i.codigo, 'razon_social', i.razon_social, 'nit', i.nit, 'tipo', i.tipo, 'municipio', i.municipio, 'estado', i.estado,
    'notas', case when i.estado in ('FALTA ALGO','SUSPENDIDA') then i.notas end, 'plazo', i.plazo, 'cupo', i.cupo, 'fre_ok', ami360.tat_inst_fre_ok_(i.id),
    'pedidos_activos', (select pedidos_activos from ami360.tat_inst_config where id = 1), 'pedido_minimo', (select pedido_minimo from ami360.tat_inst_config where id = 1),
    'deuda', (select coalesce(sum(total),0) from ami360.tat_inst_pedidos where inst_id = i.id and estado <> 'CANCELADO' and not pagado and plazo > 0),
    'documentos', (select coalesce(jsonb_agg(jsonb_build_object('tipo', d.tipo, 'estado', d.estado, 'obs', d.obs, 'vence', d.vence, 'creado', d.creado) order by d.tipo), '[]') from ami360.tat_inst_docs_(i.id) d));
end $f$;
revoke all on function ami360.tat_inst_yo(text) from public;
grant execute on function ami360.tat_inst_yo(text) to anon, authenticated;

-- Subir o reemplazar un documento después del registro (el archivo ya está en solicitudes/<carpeta>/...)
create or replace function ami360.tat_inst_doc_subir(p_ses text, p_tipo text, p_path text, p_nombre text default null)
returns jsonb language plpgsql security definer set search_path = ami360, public as $f$
declare i ami360.tat_inst_instituciones; v_t text := upper(coalesce(p_tipo,''));
begin
  i := ami360.tat_inst_ses_(p_ses); if i.id is null then return jsonb_build_object('ok', false, 'error', 'Su sesión venció.'); end if;
  if v_t not in ('RUT','CAMARA','CEDULA','HABILITACION','SANITARIA','DT','FRE','OTRO') then return jsonb_build_object('ok', false, 'error', 'Tipo de documento no válido.'); end if;
  if split_part(p_path, '/', 1) <> 'solicitudes' or split_part(p_path, '/', 2) <> i.carpeta
     or not exists (select 1 from storage.objects where bucket_id = 'tatama-inst-docs' and name = p_path and created_at > now() - interval '2 hours') then
    return jsonb_build_object('ok', false, 'error', 'No encontramos el archivo. Súbalo de nuevo.'); end if;
  if (select count(*) from ami360.tat_inst_documentos where inst_id = i.id and creado > now() - interval '1 day') >= 20 then return jsonb_build_object('ok', false, 'error', 'Demasiados documentos hoy.'); end if;
  insert into ami360.tat_inst_documentos (inst_id, tipo, path, mime, nombre) values (i.id, v_t, p_path, (select metadata->>'mimetype' from storage.objects where bucket_id = 'tatama-inst-docs' and name = p_path), left(p_nombre, 150));
  if i.estado = 'FALTA ALGO' then update ami360.tat_inst_instituciones set estado = 'EN REVISIÓN', actualizado = now(), actualizado_por = 'la institución' where id = i.id; end if;
  perform ami360.tat_aviso_('📎 ' || i.razon_social || ' (' || i.codigo || ') subió un documento: ' || v_t || '. Revíselo en Mi espacio › Instituciones Tatamá.');
  return jsonb_build_object('ok', true, 'carpeta', i.carpeta);
end $f$;
revoke all on function ami360.tat_inst_doc_subir(text, text, text, text) from public;
grant execute on function ami360.tat_inst_doc_subir(text, text, text, text) to anon, authenticated;

create or replace function ami360.tat_inst_carpeta(p_ses text) returns text language sql stable security definer set search_path = ami360 as $f$
  select (ami360.tat_inst_ses_(p_ses)).carpeta $f$;
revoke all on function ami360.tat_inst_carpeta(text) from public;
grant execute on function ami360.tat_inst_carpeta(text) to anon, authenticated;

-- Catálogo: sin precios hasta que la institución esté APROBADA
create or replace function ami360.tat_inst_catalogo(p_ses text)
returns jsonb language plpgsql stable security definer set search_path = ami360 as $f$
declare i ami360.tat_inst_instituciones; ap boolean; fre boolean;
begin
  i := ami360.tat_inst_ses_(p_ses); if i.id is null then return jsonb_build_object('ok', false, 'error', 'Su sesión venció. Ingrese de nuevo.'); end if;
  ap := i.estado = 'APROBADA'; fre := ami360.tat_inst_fre_ok_(i.id);
  return jsonb_build_object('ok', true, 'aprobada', ap, 'plazo', i.plazo, 'productos', (
    select coalesce(jsonb_agg(q.f || jsonb_build_object(
        'cajas', floor(q.hay / (q.f->>'factor')::numeric),
        'lotes', case when ap then (select coalesce(jsonb_agg(jsonb_build_object('lote', l.lote, 'vence', l.vence, 'cajas', floor(l.hay / (q.f->>'factor')::numeric))), '[]') from ami360.tat_inst_lotes_(q.f->>'codigo') l) end,
        'precio', case when ap then ami360.tat_inst_precio_(q.p, i.plazo) end,
        'precio_contado', case when ap then (q.p).contado end,
        'precio_unidad', case when ap and coalesce((q.f->>'contenido')::numeric,0) > 0 then round(ami360.tat_inst_precio_(q.p, i.plazo) / (q.f->>'contenido')::numeric, 2) end,
        'regulado', case when ap then (q.p).regulado end,
        'puede', ap and (not (q.f->>'control_especial')::boolean or fre) and ((q.p).regulado is null or ami360.tat_inst_precio_(q.p, i.plazo) <= (q.p).regulado),
        'docs', case when ap then (select coalesce(jsonb_agg(jsonb_build_object('titulo', d.titulo, 'path', d.path)), '[]') from ami360.tat_inst_docs_tatama d where d.visible and d.codigo = q.f->>'codigo') end)
      order by q.f->>'nombre'), '[]')
    from (select ami360.tat_inst_ficha_(p.codigo) f, p, (select coalesce(sum(hay),0) from ami360.tat_inst_lotes_(p.codigo)) hay
          from ami360.tatama_precios p where p.linea = 'INSTITUCIONAL' and p.codigo in (select ami360.tat_inst_codigos_())) q));
end $f$;
revoke all on function ami360.tat_inst_catalogo(text) from public;
grant execute on function ami360.tat_inst_catalogo(text) to anon, authenticated;

-- Pedido: aparta del stock compartido (FEFO), en presentaciones (cajas). Nunca aparta más de lo que hay.
create or replace function ami360.tat_inst_pedido_crear(p_ses text, p jsonb)
returns jsonb language plpgsql security definer set search_path = ami360 as $f$
declare i ami360.tat_inst_instituciones; it jsonb; pr ami360.tatama_precios; f jsonb; v_id bigint; v_cod text; rem numeric; l record; its jsonb := '[]'; lots jsonb; tot numeric := 0;
  q numeric; fac numeric; pz numeric; c ami360.tat_inst_config; v_deuda numeric; v_quien text;
begin
  i := ami360.tat_inst_ses_(p_ses); if i.id is null then return jsonb_build_object('ok', false, 'error', 'Su sesión venció. Ingrese de nuevo.'); end if;
  if i.estado <> 'APROBADA' then return jsonb_build_object('ok', false, 'error', 'Su institución todavía no está aprobada. Cuando revisemos los documentos podrá hacer pedidos.'); end if;
  select * into c from ami360.tat_inst_config where id = 1;
  if not c.pedidos_activos then return jsonb_build_object('ok', false, 'error', 'Los pedidos en línea están pausados. Escríbanos al 311 362 0668.'); end if;
  if jsonb_typeof(p->'items') <> 'array' or jsonb_array_length(p->'items') = 0 or jsonb_array_length(p->'items') > 80 then return jsonb_build_object('ok', false, 'error', 'El pedido está vacío.'); end if;
  if (select count(*) from ami360.tat_inst_pedidos where inst_id = i.id and creado > now() - interval '1 hour') >= 10 then return jsonb_build_object('ok', false, 'error', 'Demasiados pedidos en poco tiempo.'); end if;
  v_quien := 'Portal institucional (' || i.razon_social || ')';
  insert into ami360.tat_inst_pedidos (inst_id, plazo, notas_cliente, prueba) values (i.id, i.plazo, left(p->>'notas', 1000), coalesce((p->>'prueba')::boolean, false)) returning id into v_id;
  v_cod := 'TATI-P-' || to_char(now() at time zone 'America/Bogota', 'YYMM') || '-' || lpad(v_id::text, 4, '0');
  for it in select * from jsonb_array_elements(p->'items') loop
    if (it->>'codigo') not in (select ami360.tat_inst_codigos_()) then raise exception 'Un producto ya no está disponible. Actualice el catálogo.'; end if;
    select * into pr from ami360.tatama_precios where codigo = it->>'codigo' and linea = 'INSTITUCIONAL';
    f := ami360.tat_inst_ficha_(pr.codigo); fac := (f->>'factor')::numeric;
    if (f->>'control_especial')::boolean and not ami360.tat_inst_fre_ok_(i.id) then raise exception '«%» es de control especial: necesitamos su resolución de inscripción ante el Fondo Rotatorio de Estupefacientes aprobada.', f->>'nombre'; end if;
    q := floor(coalesce((it->>'cant')::numeric, 0));
    if q < (f->>'minimo')::int then raise exception 'La cantidad mínima de «%» es %', f->>'nombre', f->>'minimo'; end if;
    pz := ami360.tat_inst_precio_(pr, i.plazo);
    if pr.regulado is not null and pz > pr.regulado then raise exception 'El precio de «%» está en revisión. Escríbanos al 311 362 0668.', f->>'nombre'; end if;
    perform pg_advisory_xact_lock(hashtext('inv' || pr.codigo));
    rem := q * fac; lots := '[]';
    for l in select * from ami360.tat_inst_lotes_(pr.codigo) loop
      exit when rem <= 0;
      perform ami360.tat_inst_mov_(l.ubic, pr.codigo, l.lote, l.vence, -least(rem, l.hay), 'APARTADO: pedido institucional Tatamá', i.razon_social, v_cod, v_quien);
      lots := lots || jsonb_build_array(jsonb_build_object('ubic', l.ubic, 'lote', l.lote, 'vence', l.vence, 'cant', least(rem, l.hay)));
      rem := rem - least(rem, l.hay);
    end loop;
    if rem > 0 then raise exception 'No hay suficiente «%»: faltan % unidades. Ajuste la cantidad.', f->>'nombre', rem; end if;
    its := its || jsonb_build_array(jsonb_build_object('codigo', pr.codigo, 'nombre', f->>'nombre', 'cum', f->>'cum', 'invima', f->>'invima', 'ium', f->>'ium', 'laboratorio', f->>'laboratorio',
      'cant', q, 'factor', fac, 'unidades', q * fac, 'precio', pz, 'subtotal', q * pz, 'control_especial', (f->>'control_especial')::boolean, 'lotes', lots));
    tot := tot + q * pz;
  end loop;
  if tot < c.pedido_minimo then raise exception 'El pedido mínimo es de $%', to_char(c.pedido_minimo, 'FM999G999G999'); end if;
  if i.plazo > 0 and i.cupo is not null then
    select coalesce(sum(total),0) into v_deuda from ami360.tat_inst_pedidos where inst_id = i.id and id <> v_id and estado <> 'CANCELADO' and not pagado and plazo > 0;
    if v_deuda + tot > i.cupo then raise exception 'El pedido pasa su cupo de crédito ($% disponibles). Escríbanos al 311 362 0668.', to_char(greatest(i.cupo - v_deuda, 0), 'FM999G999G999'); end if;
  end if;
  update ami360.tat_inst_pedidos set codigo = v_cod, items = its, total = tot where id = v_id;
  perform ami360.tat_aviso_('🏥🛒 Pedido institucional ' || v_cod || ' de ' || i.razon_social || ' (' || i.municipio || ') por $' || to_char(tot, 'FM999G999G999') ||
    case when i.plazo > 0 then ' a ' || i.plazo || ' días' else ' de contado' end || '. Quedó APARTADO del stock institucional (009 + 013). Apruebe, aliste o cancele en Mi espacio › Instituciones Tatamá.');
  return jsonb_build_object('ok', true, 'codigo', v_cod, 'total', tot);
end $f$;
revoke all on function ami360.tat_inst_pedido_crear(text, jsonb) from public;
grant execute on function ami360.tat_inst_pedido_crear(text, jsonb) to anon, authenticated;

create or replace function ami360.tat_inst_mis_pedidos(p_ses text)
returns jsonb language plpgsql stable security definer set search_path = ami360 as $f$
declare i ami360.tat_inst_instituciones;
begin
  i := ami360.tat_inst_ses_(p_ses); if i.id is null then return '[]'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('codigo', codigo, 'creado', creado, 'estado', estado, 'total', total, 'plazo', plazo, 'pagado', pagado, 'factura', factura, 'guia', guia,
    'items', (select jsonb_agg(x - 'lotes' || jsonb_build_object('lotes', (select jsonb_agg(lo - 'ubic') from jsonb_array_elements(x->'lotes') lo))) from jsonb_array_elements(items) x)) order by id desc), '[]')
    from ami360.tat_inst_pedidos where inst_id = i.id);
end $f$;
revoke all on function ami360.tat_inst_mis_pedidos(text) from public;
grant execute on function ami360.tat_inst_mis_pedidos(text) to anon, authenticated;

create or replace function ami360.tat_inst_docs_empresa(p_ses text)
returns jsonb language plpgsql stable security definer set search_path = ami360 as $f$
declare i ami360.tat_inst_instituciones;
begin
  i := ami360.tat_inst_ses_(p_ses); if i.id is null or i.estado <> 'APROBADA' then return '[]'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('titulo', titulo, 'tipo', tipo, 'codigo', codigo, 'path', path, 'vence', vence) order by codigo nulls first, titulo), '[]')
    from ami360.tat_inst_docs_tatama where visible and (vence is null or vence >= current_date));
end $f$;
revoke all on function ami360.tat_inst_docs_empresa(text) from public;
grant execute on function ami360.tat_inst_docs_empresa(text) to anon, authenticated;

-- ============ GERENCIA ============
create or replace function ami360.tat_inst_ger()
returns jsonb language plpgsql stable security definer set search_path = ami360 as $f$
begin
  if not ami360.es_rol('GERENCIA') then raise exception 'Solo gerencia'; end if;
  return jsonb_build_object(
    'config', (select to_jsonb(c) from ami360.tat_inst_config c where id = 1),
    'instituciones', (select coalesce(jsonb_agg(to_jsonb(i) - 'clave_hash' - 'autoriza_texto' - 'ip_hash' || jsonb_build_object('fre_ok', ami360.tat_inst_fre_ok_(i.id),
        'deuda', (select coalesce(sum(total),0) from ami360.tat_inst_pedidos where inst_id = i.id and estado <> 'CANCELADO' and not pagado and plazo > 0),
        'documentos', (select coalesce(jsonb_agg(to_jsonb(d) order by d.tipo), '[]') from ami360.tat_inst_docs_(i.id) d),
        'historial', (select count(*) from ami360.tat_inst_documentos where inst_id = i.id)) order by i.id desc), '[]') from ami360.tat_inst_instituciones i),
    'pedidos', (select coalesce(jsonb_agg(to_jsonb(p) || jsonb_build_object('institucion', i.razon_social, 'nit', i.nit, 'municipio', i.municipio, 'celular', i.celular) order by p.id desc), '[]')
                from ami360.tat_inst_pedidos p join ami360.tat_inst_instituciones i on i.id = p.inst_id where p.creado > now() - interval '120 days' or p.estado not in ('DESPACHADO','CANCELADO')),
    'docs_tatama', (select coalesce(jsonb_agg(to_jsonb(d) order by d.codigo nulls first, d.titulo), '[]') from ami360.tat_inst_docs_tatama d),
    'stock', ami360.tat_inst_stock(null));
end $f$;
revoke all on function ami360.tat_inst_ger() from public, anon;
grant execute on function ami360.tat_inst_ger() to authenticated;

create or replace function ami360.tat_inst_set(p_id bigint, p jsonb)
returns jsonb language plpgsql security definer set search_path = ami360 as $f$
declare i ami360.tat_inst_instituciones; v_est text := upper(nullif(p->>'estado','')); v_q text := ami360.tat_quien_(); faltan text;
begin
  if not ami360.es_rol('GERENCIA') then raise exception 'Solo gerencia'; end if;
  select * into i from ami360.tat_inst_instituciones where id = p_id for update; if not found then raise exception 'No existe'; end if;
  if v_est = 'APROBADA' then
    select string_agg(t, ', ') into faltan from unnest(array['RUT','CAMARA','CEDULA','HABILITACION','SANITARIA','DT']) t
      where not exists (select 1 from ami360.tat_inst_docs_(p_id) d where d.tipo = t and d.estado = 'APROBADO');
    if faltan is not null and not coalesce((p->>'forzar')::boolean, false) then raise exception 'Faltan documentos aprobados: %', faltan; end if;
  end if;
  update ami360.tat_inst_instituciones set estado = coalesce(v_est, estado), notas = case when p ? 'notas' then nullif(p->>'notas','') else notas end,
    plazo = coalesce(nullif(p->>'plazo','')::int, plazo), cupo = case when p ? 'cupo' then nullif(p->>'cupo','')::numeric else cupo end,
    actualizado = now(), actualizado_por = v_q where id = p_id returning * into i;
  if v_est is not null then perform ami360.tat_aviso_('🏥 ' || i.razon_social || ' (' || i.codigo || ') quedó ' || i.estado || ' por ' || v_q || '.'); end if;
  return jsonb_build_object('ok', true, 'estado', i.estado);
end $f$;
revoke all on function ami360.tat_inst_set(bigint, jsonb) from public, anon;
grant execute on function ami360.tat_inst_set(bigint, jsonb) to authenticated;

create or replace function ami360.tat_inst_doc_revisar(p_doc bigint, p_estado text, p_obs text default null, p_vence date default null)
returns void language plpgsql security definer set search_path = ami360 as $f$
begin
  if not ami360.es_rol('GERENCIA') then raise exception 'Solo gerencia'; end if;
  if upper(p_estado) not in ('PENDIENTE','APROBADO','OBSERVADO','RECHAZADO') then raise exception 'Estado no válido'; end if;
  update ami360.tat_inst_documentos set estado = upper(p_estado), obs = nullif(p_obs,''), vence = coalesce(p_vence, vence), revisado_por = ami360.tat_quien_(), revisado_en = now() where id = p_doc;
end $f$;
revoke all on function ami360.tat_inst_doc_revisar(bigint, text, text, date) from public, anon;
grant execute on function ami360.tat_inst_doc_revisar(bigint, text, text, date) to authenticated;

-- Clave nueva (si la perdió). Se muestra una sola vez a gerencia para enviarla por WhatsApp.
create or replace function ami360.tat_inst_clave_reset(p_id bigint)
returns jsonb language plpgsql security definer set search_path = ami360 as $f$
declare i ami360.tat_inst_instituciones; v_c text := ami360.tat_inst_clave_nueva_();
begin
  if not ami360.es_rol('GERENCIA') then raise exception 'Solo gerencia'; end if;
  select * into i from ami360.tat_inst_instituciones where id = p_id; if not found then raise exception 'No existe'; end if;
  update ami360.tat_inst_instituciones set clave_hash = ami360.tat_inst_clave_hash_(i.nit, v_c), clave_en = now(), actualizado = now(), actualizado_por = ami360.tat_quien_() where id = p_id;
  delete from ami360.tat_inst_sesiones where inst_id = p_id;
  return jsonb_build_object('ok', true, 'clave', v_c, 'celular', i.celular, 'nit', i.nit, 'razon_social', i.razon_social);
end $f$;
revoke all on function ami360.tat_inst_clave_reset(bigint) from public, anon;
grant execute on function ami360.tat_inst_clave_reset(bigint) to authenticated;

create or replace function ami360.tat_inst_config_set(p jsonb)
returns jsonb language plpgsql security definer set search_path = ami360 as $f$
declare c ami360.tat_inst_config;
begin
  if not ami360.es_rol('GERENCIA') then raise exception 'Solo gerencia'; end if;
  update ami360.tat_inst_config set registro_abierto = coalesce((p->>'registro_abierto')::boolean, registro_abierto), pedidos_activos = coalesce((p->>'pedidos_activos')::boolean, pedidos_activos),
    pedido_minimo = coalesce(nullif(p->>'pedido_minimo','')::numeric, pedido_minimo), actualizado = now(), actualizado_por = ami360.tat_quien_() where id = 1 returning * into c;
  return to_jsonb(c);
end $f$;
revoke all on function ami360.tat_inst_config_set(jsonb) from public, anon;
grant execute on function ami360.tat_inst_config_set(jsonb) to authenticated;

-- Ajustes por producto (ocultar, mínimo, descripción, foto). Los PRECIOS no se tocan aquí: salen de «Procesar producto».
create or replace function ami360.tat_inst_prod_set(p_codigo text, p jsonb)
returns void language plpgsql security definer set search_path = ami360 as $f$
begin
  if not ami360.es_rol('GERENCIA') then raise exception 'Solo gerencia'; end if;
  insert into ami360.tat_inst_productos (codigo, activo, minimo, descripcion, foto_url, actualizado, actualizado_por)
  values (p_codigo, coalesce((p->>'activo')::boolean, true), coalesce(nullif(p->>'minimo','')::int, 1), nullif(p->>'descripcion',''), nullif(p->>'foto_url',''), now(), ami360.tat_quien_())
  on conflict (codigo) do update set activo = coalesce((p->>'activo')::boolean, tat_inst_productos.activo), minimo = coalesce(nullif(p->>'minimo','')::int, tat_inst_productos.minimo),
    descripcion = case when p ? 'descripcion' then nullif(p->>'descripcion','') else tat_inst_productos.descripcion end,
    foto_url = case when p ? 'foto_url' then nullif(p->>'foto_url','') else tat_inst_productos.foto_url end, actualizado = now(), actualizado_por = ami360.tat_quien_();
end $f$;
revoke all on function ami360.tat_inst_prod_set(text, jsonb) from public, anon;
grant execute on function ami360.tat_inst_prod_set(text, jsonb) to authenticated;

create or replace function ami360.tat_inst_doc_tatama_set(p jsonb)
returns jsonb language plpgsql security definer set search_path = ami360 as $f$
declare v_id bigint;
begin
  if not ami360.es_rol('GERENCIA') then raise exception 'Solo gerencia'; end if;
  if nullif(p->>'id','') is not null then
    update ami360.tat_inst_docs_tatama set visible = coalesce((p->>'visible')::boolean, visible), titulo = coalesce(nullif(p->>'titulo',''), titulo),
      vence = case when p ? 'vence' then nullif(p->>'vence','')::date else vence end where id = (p->>'id')::bigint returning id into v_id;
  else
    if coalesce(p->>'path','') = '' or not exists (select 1 from storage.objects where bucket_id = 'tatama-inst-pub' and name = p->>'path') then raise exception 'Suba primero el archivo'; end if;
    insert into ami360.tat_inst_docs_tatama (titulo, tipo, codigo, path, vence, por) values (left(p->>'titulo',200), coalesce(nullif(p->>'tipo',''), case when nullif(p->>'codigo','') is null then 'EMPRESA' else 'PRODUCTO' end),
      nullif(p->>'codigo',''), p->>'path', nullif(p->>'vence','')::date, ami360.tat_quien_()) returning id into v_id;
  end if;
  return jsonb_build_object('ok', true, 'id', v_id);
end $f$;
revoke all on function ami360.tat_inst_doc_tatama_set(jsonb) from public, anon;
grant execute on function ami360.tat_inst_doc_tatama_set(jsonb) to authenticated;

-- Estados del pedido. Las unidades ya salieron del stock compartido al apartar; facturar/despachar NO vuelve a descontar.
create or replace function ami360.tat_inst_pedido_estado(p_id bigint, p jsonb)
returns jsonb language plpgsql security definer set search_path = ami360 as $f$
declare pd ami360.tat_inst_pedidos; v_e text := upper(nullif(p->>'estado','')); orden text[] := array['APARTADO','APROBADO','ALISTADO','FACTURADO','DESPACHADO'];
begin
  if not ami360.es_rol('GERENCIA') then raise exception 'Solo gerencia'; end if;
  select * into pd from ami360.tat_inst_pedidos where id = p_id for update; if not found then raise exception 'No existe'; end if;
  if pd.estado = 'CANCELADO' then raise exception 'El pedido está cancelado'; end if;
  if v_e is not null then
    if v_e = 'CANCELADO' then raise exception 'Para cancelar use el botón Cancelar (devuelve las unidades)'; end if;
    if array_position(orden, v_e) is null then raise exception 'Estado no válido'; end if;
    if array_position(orden, v_e) < array_position(orden, pd.estado) then raise exception 'El pedido ya está %', pd.estado; end if;
    if v_e in ('FACTURADO','DESPACHADO') and coalesce(nullif(p->>'factura',''), pd.factura) is null then raise exception 'Escriba el número de la factura TAT'; end if;
  end if;
  update ami360.tat_inst_pedidos set estado = coalesce(v_e, estado), factura = coalesce(nullif(trim(coalesce(p->>'factura','')),''), factura), guia = coalesce(nullif(trim(coalesce(p->>'guia','')),''), guia),
    pagado = coalesce((p->>'pagado')::boolean, pagado), notas = case when p ? 'notas' then concat_ws(' · ', notas, nullif(p->>'notas','')) else notas end,
    actualizado = now(), actualizado_por = ami360.tat_quien_() where id = p_id returning * into pd;
  return jsonb_build_object('ok', true, 'estado', pd.estado);
end $f$;
revoke all on function ami360.tat_inst_pedido_estado(bigint, jsonb) from public, anon;
grant execute on function ami360.tat_inst_pedido_estado(bigint, jsonb) to authenticated;

-- Cancelar: devuelve cada lote a donde salió (009 revierte el kardex → Tatamá se repone solo; 013 vuelve a tatama_stock)
create or replace function ami360.tat_inst_cancelar_(p_id bigint, p_motivo text, p_quien text)
returns void language plpgsql security definer set search_path = ami360 as $f$
declare pd ami360.tat_inst_pedidos; k record; it jsonb; lo jsonb;
begin
  select * into pd from ami360.tat_inst_pedidos where id = p_id for update;
  if pd.estado not in ('APARTADO','APROBADO','ALISTADO') then raise exception 'Solo se cancelan pedidos sin facturar (este está %)', pd.estado; end if;
  for k in select * from ami360.farm_kardex where origen = 'TATI' and ref = pd.codigo and bodega = '009' and tipo = 'SALIDA' and not revertido order by id for update loop
    perform ami360.tat_inst_mov_('009', k.codigo, k.lote, k.fvence, k.cantidad, 'Pedido institucional cancelado', left(p_motivo, 200), pd.codigo, p_quien, true);
    update ami360.farm_kardex set revertido = true where id = k.id;
  end loop;
  for it in select * from jsonb_array_elements(pd.items) loop
    for lo in select * from jsonb_array_elements(it->'lotes') loop
      if lo->>'ubic' = '013' then perform ami360.tat_inst_mov_('013', it->>'codigo', lo->>'lote', null, (lo->>'cant')::numeric, 'Pedido institucional cancelado', left(p_motivo, 200), pd.codigo, p_quien); end if;
    end loop;
  end loop;
  update ami360.tat_inst_pedidos set estado = 'CANCELADO', notas = concat_ws(' · ', notas, 'Cancelado: ' || left(p_motivo, 300)), actualizado = now(), actualizado_por = p_quien where id = p_id;
end $f$;
revoke all on function ami360.tat_inst_cancelar_(bigint, text, text) from public, anon, authenticated;

create or replace function ami360.tat_inst_pedido_cancelar(p_id bigint, p_motivo text)
returns void language plpgsql security definer set search_path = ami360 as $f$
begin
  if not ami360.es_rol('GERENCIA') then raise exception 'Solo gerencia'; end if;
  if coalesce(trim(p_motivo),'') = '' then raise exception 'Escriba el motivo'; end if;
  perform ami360.tat_inst_cancelar_(p_id, p_motivo, ami360.tat_quien_());
end $f$;
revoke all on function ami360.tat_inst_pedido_cancelar(bigint, text) from public, anon;
grant execute on function ami360.tat_inst_pedido_cancelar(bigint, text) to authenticated;

-- ============ VIGILANTE ============
create or replace function ami360.tat_inst_vigilante(p_avisar boolean default false)
returns jsonb language plpgsql security definer set search_path = ami360 as $f$
declare h jsonb := '[]'; r record; v_txt text;
begin
  if auth.uid() is not null and not ami360.es_rol('GERENCIA') then raise exception 'Solo gerencia'; end if;
  for r in select s.codigo, s.nombre, s.lote, s.existen from ami360.farm_stock s where s.bodega = '009' and s.existen < 0 and s.codigo in (select codigo from ami360.tatama_precios where linea = 'INSTITUCIONAL') loop
    h := h || jsonb_build_array(jsonb_build_object('tipo', 'NEGATIVO_009', 'codigo', r.codigo, 'nombre', r.nombre, 'lote', r.lote, 'cant', r.existen)); end loop;
  for r in select codigo, nombre, lote, cant from ami360.tatama_stock where ubic = '013' and cant < 0 loop
    h := h || jsonb_build_array(jsonb_build_object('tipo', 'NEGATIVO_013', 'codigo', r.codigo, 'nombre', r.nombre, 'lote', r.lote, 'cant', r.cant)); end loop;
  for r in select p.codigo,
      (select coalesce(sum((lo->>'cant')::numeric),0) from jsonb_array_elements(p.items) it, jsonb_array_elements(it->'lotes') lo where lo->>'ubic' = '009') ped009,
      (select coalesce(sum(k.cantidad),0) from ami360.farm_kardex k where k.origen = 'TATI' and k.ref = p.codigo and k.tipo = 'SALIDA' and not k.revertido) kar009
    from ami360.tat_inst_pedidos p where p.estado <> 'CANCELADO' loop
    if r.ped009 <> r.kar009 then h := h || jsonb_build_array(jsonb_build_object('tipo', 'PEDIDO_DESCUADRADO', 'pedido', r.codigo, 'pedido_009', r.ped009, 'kardex_009', r.kar009)); end if;
  end loop;
  for r in select codigo, contado, regulado from ami360.tatama_precios where linea = 'INSTITUCIONAL' and estado = 'APROBADO' and regulado is not null and contado > regulado loop
    h := h || jsonb_build_array(jsonb_build_object('tipo', 'PRECIO_SOBRE_REGULADO', 'codigo', r.codigo, 'precio', r.contado, 'tope', r.regulado)); end loop;
  for r in select i.razon_social, d.tipo, d.vence from ami360.tat_inst_instituciones i, ami360.tat_inst_docs_(i.id) d where i.estado = 'APROBADA' and d.vence is not null and d.vence < current_date + 15 loop
    h := h || jsonb_build_array(jsonb_build_object('tipo', 'DOCUMENTO_POR_VENCER', 'institucion', r.razon_social, 'documento', r.tipo, 'vence', r.vence)); end loop;
  if p_avisar and jsonb_array_length(h) > 0 then
    select string_agg((x->>'tipo') || ' ' || coalesce(x->>'nombre', x->>'pedido', x->>'institucion', x->>'codigo', ''), ' · ') into v_txt from jsonb_array_elements(h) x;
    perform ami360.tat_aviso_('👀 Vigilante institucional: ' || jsonb_array_length(h) || ' cosa(s) por revisar: ' || left(v_txt, 800));
  end if;
  return jsonb_build_object('ok', jsonb_array_length(h) = 0, 'revisado', now(), 'hallazgos', h);
end $f$;
revoke all on function ami360.tat_inst_vigilante(boolean) from public, anon;
grant execute on function ami360.tat_inst_vigilante(boolean) to authenticated, service_role;
