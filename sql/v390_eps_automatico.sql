-- v390 (29 dic 2026) · Edwin 11:33: el portafolio EPS se construye solo a medida que se crean productos.
-- Cada producto que entra o se crea en 009/010/011 (farm_stock) o en la 013 Tatamá (tatama_stock) queda con sus precios EPS por plazo
-- calculados desde su costo (trigger). Nunca toca los negociados. Sin costo: sale en la lista «sin costo» del Centro de mando.
create or replace function ami360.eps_costo_(p_codigo text) returns jsonb language sql stable security definer set search_path = ami360, public as $f$
 select coalesce(
  (select jsonb_build_object('costo', coalesce(sum(costo * existen) filter (where existen > 0 and costo > 0) / nullif(sum(existen) filter (where existen > 0 and costo > 0), 0), (array_agg(costo order by id desc) filter (where costo > 0))[1]),
     'nombre', max(nombre), 'cum', max(cum), 'fuente', 'inventario ' || string_agg(distinct bodega, '/')) from ami360.farm_stock where codigo = p_codigo and bodega in ('009','010','011') having count(*) > 0 and max(costo) > 0),
  (select jsonb_build_object('costo', (array_agg(costo_und order by id desc) filter (where costo_und > 0))[1], 'nombre', max(nombre), 'cum', max(cum), 'fuente', 'bodega 013 Tatamá') from ami360.tatama_stock where codigo = p_codigo having max(costo_und) > 0)) $f$;
create or replace function ami360.eps_recalc_(p_codigo text, p_costo numeric default null, p_contenido numeric default null, p_fuente text default null) returns boolean language plpgsql security definer set search_path = ami360, public as $f$
declare c jsonb := ami360.eps_costo_(p_codigo); v_c numeric := coalesce(p_costo, (c->>'costo')::numeric); pl record; v_p numeric; v_t jsonb; v_tope numeric; v_lim boolean; v_cont numeric; v_nom text;
begin
 if coalesce(v_c, 0) <= 0 then return false; end if;
 v_cont := coalesce(p_contenido, ami360.prod_contenido(p_codigo)); v_t := ami360.pmv_tope(p_codigo, c->>'cum', v_cont); v_tope := (v_t->>'tope')::numeric;
 v_nom := coalesce(c->>'nombre', (select max(descripcion) from ami360.tatama_compra_lineas where codigo = p_codigo));
 for pl in select * from ami360.precios_eps_plazos loop
  v_p := ceil(v_c * (1 + pl.margen_pct / 100) / 100) * 100; v_lim := v_tope is not null and v_p > v_tope; if v_lim then v_p := v_tope; end if;
  insert into ami360.precios_eps(codigo, plazo_dias, nombre, costo, contenido, margen_pct, precio, precio_um, tope, limitado, fuente_costo, calculado, por)
  values (p_codigo, pl.dias, v_nom, round(v_c, 2), v_cont, pl.margen_pct, v_p, case when v_cont > 0 then ceil(v_p / v_cont) end, v_tope, v_lim, coalesce(p_fuente, c->>'fuente'), now(), coalesce(ami360.mi_nombre_(), 'automático'))
  on conflict (codigo, plazo_dias) do update set nombre = excluded.nombre, costo = excluded.costo, contenido = excluded.contenido, margen_pct = excluded.margen_pct, precio = excluded.precio,
   precio_um = excluded.precio_um, tope = excluded.tope, limitado = excluded.limitado, fuente_costo = excluded.fuente_costo, calculado = now(), por = excluded.por;
 end loop;
 return true;
end $f$;
revoke execute on function ami360.eps_costo_(text), ami360.eps_recalc_(text, numeric, numeric, text) from public, anon, authenticated;
-- Pública (gerencia): todo el inventario o un producto
create or replace function ami360.eps_recalcular(p_codigo text default null, p_costo numeric default null, p_contenido numeric default null) returns jsonb language plpgsql security definer set search_path = ami360, public as $f$
declare k text; n int := 0; sin int := 0; lim int;
begin
 if not ami360.es_gerencia() then raise exception 'Solo gerencia'; end if;
 for k in select distinct codigo from (select codigo from ami360.farm_stock where bodega in ('009','010','011') union select codigo from ami360.tatama_stock) z where p_codigo is null or codigo = p_codigo
  union select p_codigo where p_codigo is not null and p_costo is not null loop
  if ami360.eps_recalc_(k, case when k = p_codigo then p_costo end, case when k = p_codigo then p_contenido end, case when k = p_codigo and p_costo is not null then 'recepción Tatamá' end) then n := n + 1; else sin := sin + 1; end if;
 end loop;
 select count(distinct codigo) into lim from ami360.precios_eps where limitado and (p_codigo is null or codigo = p_codigo);
 return jsonb_build_object('productos', n, 'limitados', lim, 'sin_costo', sin);
end $f$;
-- Triggers: producto nuevo o costo nuevo → precios EPS (nunca frena el movimiento)
create or replace function ami360.eps_t_stock_() returns trigger language plpgsql security definer set search_path = ami360, public as $f$
begin
 if tg_table_name = 'farm_stock' and new.bodega not in ('009','010','011') then return null; end if;
 begin perform ami360.eps_recalc_(new.codigo); exception when others then null; end;
 return null;
end $f$;
revoke execute on function ami360.eps_t_stock_() from public, anon, authenticated;
drop trigger if exists eps_precios_farm on ami360.farm_stock;
create trigger eps_precios_farm after insert or update of costo, codigo on ami360.farm_stock for each row execute function ami360.eps_t_stock_();
drop trigger if exists eps_precios_tat on ami360.tatama_stock;
create trigger eps_precios_tat after insert or update of costo_und, codigo on ami360.tatama_stock for each row execute function ami360.eps_t_stock_();
-- Panel: la tabla editable sigue mostrando los productos de la 011; «sin costo» ahora es de todas las bodegas
do $$ declare d text := pg_get_functiondef('ami360.eps_panel(text[])'::regprocedure); d2 text;
begin
 d2 := replace(d, 'from ami360.precios_eps where p_codigos is null or codigo = any(p_codigos) order by codigo, plazo_dias) x)',
  'from ami360.precios_eps where (p_codigos is null and codigo in (select codigo from ami360.farm_stock where bodega = ''011'')) or codigo = any(p_codigos) order by codigo, plazo_dias) x)');
 d2 := replace(d2, 'from (select codigo, max(nombre) nombre, sum(existen) ex from ami360.farm_stock where bodega = ''011'' group by codigo having coalesce(max(costo), 0) <= 0) s',
  'from (select codigo, max(nombre) nombre, sum(ex) ex, string_agg(distinct b, ''/'') bodegas from (select codigo, nombre, existen ex, costo, bodega b from ami360.farm_stock where bodega in (''009'',''010'',''011'') union all select codigo, nombre, cant, costo_und, ''013'' from ami360.tatama_stock) u group by codigo having coalesce(max(costo), 0) <= 0) s');
 d2 := replace(d2, 'jsonb_build_object(''codigo'', codigo, ''nombre'', nombre, ''existen'', ex)', 'jsonb_build_object(''codigo'', codigo, ''nombre'', nombre, ''existen'', ex, ''bodegas'', bodegas)');
 if d2 = d or position('''013''' in d2) = 0 or position('bodega = ''011'')) or codigo' in d2) = 0 then raise exception 'No se pudo ajustar eps_panel'; end if;
 execute d2;
end $$;
-- Portafolio: también la 013 Tatamá
do $$ declare d text := pg_get_functiondef('ami360.eps_portafolio(integer,bigint,boolean)'::regprocedure); d2 text;
begin
 d2 := replace(d, 'from ami360.farm_stock where bodega in (''009'', ''010'', ''011'') group by codigo),',
  'from (select id, codigo, nombre, laboratorio, cum, invima, existen, costo, fvence from ami360.farm_stock where bodega in (''009'', ''010'', ''011'') union all select id, codigo, nombre, laboratorio, cum, invima, cant, costo_und, fvence from ami360.tatama_stock) st group by codigo),');
 d2 := replace(d2, 'from ami360.farm_stock where bodega in (''009'',''010'',''011'') and (not p_solo_existencia or existen > 0) group by codigo having coalesce(max(costo), 0) <= 0) q',
  'from (select codigo, existen, costo from ami360.farm_stock where bodega in (''009'',''010'',''011'') union all select codigo, cant, costo_und from ami360.tatama_stock) u where (not p_solo_existencia or existen > 0) group by codigo having coalesce(max(costo), 0) <= 0) q');
 if d2 = d or position('tatama_stock) st' in d2) = 0 or position('tatama_stock) u' in d2) = 0 then raise exception 'No se pudo ajustar eps_portafolio'; end if;
 execute d2;
end $$;
-- Carga inicial: todo el inventario
do $$ declare k text; begin for k in select distinct codigo from (select codigo from ami360.farm_stock where bodega in ('009','010','011') union select codigo from ami360.tatama_stock) z loop perform ami360.eps_recalc_(k); end loop; end $$;
insert into ami360.cm_ordenes(area, orden, dada_en, fuente, activa) values ('Farmacia · precios', 'El portafolio EPS se construye solo: cada producto que se crea o se recibe (009/010/011, 013 Tatamá, recepción, creación manual) queda automáticamente con sus precios EPS por plazo calculados desde su costo (triggers eps_precios_farm y eps_precios_tat); nunca se tocan los negociados. Sin costo: sale en la lista «sin costo» del Centro de mando › Farmacia › Dispensación.', current_date, 'Edwin (chat 29 dic 2026 11:33)', true);
select count(distinct codigo)::text || ' productos con precio EPS; ' || count(distinct codigo) filter (where limitado) || ' limitados por PMV' from ami360.precios_eps;
