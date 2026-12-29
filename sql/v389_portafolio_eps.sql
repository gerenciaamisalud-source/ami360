-- v389 (29 dic 2026) · Orden de Edwin 11:28: los precios EPS sirven para tener listo el PORTAFOLIO de medicamentos cuando una EPS lo pida.
-- eps_portafolio(plazo, eps, solo_existencia): todos los productos del inventario (009, 010, 011) con costo, precio por la regla del plazo
-- (o el negociado de la EPS escogida), nunca por encima del PMV; ficha (marca, principio, forma, CUM, INVIMA, laboratorio) desde med_ficha.
-- Solo gerencia. No cambia datos.
create or replace function ami360.eps_portafolio(p_plazo int default 30, p_eps bigint default null, p_solo_existencia boolean default true) returns jsonb language plpgsql stable security definer set search_path = ami360, public as $f$
declare v_pl int := p_plazo; v_m numeric; v_eps ami360.precios_eps_clientes; v_out jsonb; v_sin int;
begin
 if not ami360.es_gerencia() then raise exception 'Solo gerencia'; end if;
 if p_eps is not null then select * into v_eps from ami360.precios_eps_clientes where id = p_eps; if not found then raise exception 'EPS no válida'; end if; v_pl := v_eps.plazo_dias; end if;
 select margen_pct into v_m from ami360.precios_eps_plazos where dias = v_pl; if v_m is null then raise exception 'Ese plazo no existe en la tabla de plazos'; end if;
 with s as (
  select codigo, max(nombre) nombre, max(laboratorio) laboratorio, max(cum) cum, max(invima) invima,
   sum(greatest(existen, 0)) filter (where fvence is null or fvence >= current_date) existen,
   coalesce(sum(costo * existen) filter (where existen > 0 and costo > 0) / nullif(sum(existen) filter (where existen > 0 and costo > 0), 0), (array_agg(costo order by id desc) filter (where costo > 0))[1]) costo
  from ami360.farm_stock where bodega in ('009', '010', '011') group by codigo),
 x as (select s.*, ami360.med_ficha(s.codigo) f, ami360.prod_contenido(s.codigo) cont, (select en_unid from ami360.med_ficha mf where mf.codigo = s.codigo) en_unid,
   (select g.precio_presentacion from ami360.precios_eps_negociados g where p_eps is not null and g.eps_id = p_eps and g.codigo = s.codigo and g.vigente_desde <= current_date and (g.vigente_hasta is null or g.vigente_hasta >= current_date) order by g.vigente_desde desc, g.id desc limit 1) neg
  from s where coalesce(s.costo, 0) > 0 and (not p_solo_existencia or s.existen > 0)),
 y as (select x.*, ami360.pmv_tope(x.codigo, x.cum, x.cont) t, ceil(x.costo * (1 + v_m / 100) / 100) * 100 regla from x),
 z as (select y.*, coalesce(y.neg, case when (y.t->>'tope')::numeric < y.regla then (y.t->>'tope')::numeric else y.regla end) precio from y)
 select coalesce(jsonb_agg(jsonb_build_object(
   'codigo', codigo, 'nombre', nombre, 'marca', f->>'marca', 'principio', coalesce(nullif(f->>'principio', ''), f->>'atc_desc'), 'forma', f->>'forma', 'via', f->>'via',
   'presentacion', coalesce((select presentacion from ami360.med_unidad u where u.codigo = z.codigo limit 1), ''), 'contenido', cont, 'unidad', coalesce((select unidad_min from ami360.med_unidad u where u.codigo = z.codigo limit 1), ''),
   'cum', coalesce(f->>'cum', cum), 'invima', coalesce(f->>'invima', invima), 'laboratorio', coalesce(f->>'titular', laboratorio), 'atc', f->>'atc', 'existen', existen,
   'precio', precio, 'precio_um', case when en_unid then precio when cont > 0 then ceil(precio / cont) end, 'en_unid', coalesce(en_unid, false),
   'fuente', case when neg is not null then 'NEGOCIADO' else 'REGLA' end, 'limitado', neg is null and (t->>'tope')::numeric < regla,
   'regulado', case when t is not null then jsonb_build_object('pmv', t->'pmv', 'tope', t->'tope', 'circular', t->'circular') end) order by nombre), '[]') into v_out from z;
 select count(*) into v_sin from (select codigo from ami360.farm_stock where bodega in ('009','010','011') and (not p_solo_existencia or existen > 0) group by codigo having coalesce(max(costo), 0) <= 0) q;
 return jsonb_build_object('plazo', v_pl, 'margen', v_m, 'eps', case when p_eps is not null then jsonb_build_object('id', v_eps.id, 'nombre', v_eps.nombre, 'nit', v_eps.nit) end, 'fecha', current_date, 'productos', v_out, 'sin_costo', v_sin);
end $f$;
revoke execute on function ami360.eps_portafolio(int, bigint, boolean) from public, anon; grant execute on function ami360.eps_portafolio(int, bigint, boolean) to authenticated;
insert into ami360.cm_ordenes(area, orden, dada_en, fuente, activa) values ('Farmacia · precios', 'Los precios EPS son para tener listo el PORTAFOLIO de medicamentos cuando una EPS lo pida (no se amplía la facturación EPS por ahora). Botón «📄 Portafolio para EPS» en Centro de mando › Farmacia › Dispensación: por plazo (30/60/90/120) o por EPS (con sus negociados); código, nombre comercial, principio, forma, presentación, CUM, INVIMA, laboratorio, precio por presentación y por unidad mínima, leyenda de regulado; con existencia o todos; imprimible/PDF en formato membreteado (USO INSTITUCIONAL, logo, pie de contacto, firma de Edwin) y Excel/CSV. Solo gerencia.', current_date, 'Edwin (chat 29 dic 2026 11:28)', true);
