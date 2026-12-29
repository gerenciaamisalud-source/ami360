-- v375b (SQL) · 29 dic 2026 · «Alistar y despachar» de pedidos de Mercado Libre y la página
-- Causa: pagina_lotes buscaba el lote solo en farm_stock con existencia > 0. Como el ING ya descontó
-- el inventario (kardex origen FP), cuando la factura se llevaba las últimas unidades el lote desaparecía
-- y la pantalla decía «El sistema no tiene lote de este producto» (p. ej. ML 2000016896192531, Duxetero 60, lote E254450B).
-- Arreglo: primero se muestran los lotes que el ING ya sacó (kardex FP de esa factura, sin revertir), luego
-- la existencia actual (bodegas 009/010/011, sin vencidos). Solo lo vendido sin existencia queda para escribir.
-- No descuenta nada: pagina_alistar sigue igual (al guardar, la factura vuelve a aplicar con el mismo lote, sin doble descuento).
-- Respaldo de la versión anterior: ami360.bk_funciones_20261229lotes (con RLS).
create or replace function ami360.pagina_lotes(p_id bigint) returns jsonb language plpgsql stable security definer set search_path to 'ami360' as $f$
/* v375b · el ING ya descontó el inventario: primero se muestran los lotes que esa factura sacó (kardex FP), luego lo que hay en existencia */
declare o pagina_pedidos; f fac_prueba; n int; i int; x jsonb; r jsonb := '[]'; cod text; q numeric; t numeric; vc numeric; u numeric; us numeric; cons numeric; consS numeric; lt text; l record; a jsonb; op jsonb; ven int; hoy date := ttp_hoy(); usados jsonb := '{}'; usadosS jsonb := '{}';
begin
  if not farm_puede_ver() then raise exception 'Sin permiso para farmacia'; end if;
  select * into o from pagina_pedidos where id = p_id;
  select * into f from fac_prueba where tipo in ('PAGINA','MERCADO_LIBRE') and ref_ext = p_id::text and estado = 'EMITIDA' order by id desc limit 1;
  if f.id is null then raise exception 'Primero haga el ING de este pedido'; end if;
  n := jsonb_array_length(o.items);
  for i in 0..n-1 loop
    x := f.items->i; cod := nullif(split_part(coalesce(x->>'codigo',''),'#',1),'');
    q := coalesce((x->>'cant_inv')::numeric,(x->>'cantidad')::numeric,0);
    a := '[]'; op := '[]'; ven := 0; cons := 0; consS := 0;
    if cod is not null then
      select count(*) into ven from farm_stock s where s.codigo = cod and ltrim(s.bodega,'0') in ('9','10','11') and s.existen > 0 and s.fvence < hoy;
      u := coalesce((usados->>cod)::numeric,0); us := coalesce((usadosS->>cod)::numeric,0);
      for l in
        with v as (select nullif(nullif(trim(k.lote),''),'(sin lote)') lote, k.fvence, sum(k.cantidad) c from farm_kardex k where k.origen = 'FP' and k.ref = f.id::text and not k.revertido and k.tipo = 'SALIDA' and k.bodega <> 'SIN' and k.codigo = cod group by 1,2),
             s as (select nullif(nullif(trim(s.lote),''),'(sin lote)') lote, s.fvence, sum(s.existen) e from farm_stock s where s.codigo = cod and ltrim(s.bodega,'0') in ('9','10','11') and s.existen > 0 and (s.fvence is null or s.fvence >= hoy) group by 1,2)
        select coalesce(v.lote, s.lote) lote, coalesce(v.fvence, s.fvence) fvence, coalesce(v.c,0) c, coalesce(s.e,0) e
        from v full join s on coalesce(v.lote,'') = coalesce(s.lote,'') and coalesce(v.fvence,'1900-01-01'::date) = coalesce(s.fvence,'1900-01-01'::date)
        order by (v.c is null), coalesce(v.fvence, s.fvence) nulls last, 1
      loop
        t := least(l.c, u); u := u - t; vc := l.c - t;
        if floor(vc + l.e) <= 0 then continue; end if;
        op := op || jsonb_build_object('lote', l.lote, 'vence', l.fvence, 'hay', floor(vc + l.e), 'ya', vc);
        if q > 0 and vc > 0 then t := least(vc, q); q := q - t; cons := cons + t; a := a || jsonb_build_object('lote', l.lote, 'vence', l.fvence, 'cant', t, 'ya', true); end if;
      end loop;
      /* lo que la factura vendió sin existencia: si ya entró algo al inventario, se ofrece, primero el que vence primero */
      if q > 0 then
        for l in select nullif(nullif(trim(s.lote),''),'(sin lote)') lote, s.fvence, sum(s.existen) e from farm_stock s where s.codigo = cod and ltrim(s.bodega,'0') in ('9','10','11') and s.existen > 0 and (s.fvence is null or s.fvence >= hoy) group by 1,2 order by 2 nulls last, 1 loop
          t := least(l.e, us); us := us - t; vc := floor(l.e - t);
          if vc <= 0 or q <= 0 then continue; end if;
          t := least(vc, q); q := q - t; consS := consS + t; a := a || jsonb_build_object('lote', l.lote, 'vence', l.fvence, 'cant', t);
        end loop;
      end if;
      usados := usados || jsonb_build_object(cod, coalesce((usados->>cod)::numeric,0) + cons);
      usadosS := usadosS || jsonb_build_object(cod, coalesce((usadosS->>cod)::numeric,0) + consS);
    end if;
    if q > 0 then a := a || jsonb_build_object('lote', null, 'vence', null, 'cant', q); end if;
    r := r || jsonb_build_array(jsonb_build_object('codigo', cod, 'asig', a, 'op', op, 'vencidos', ven));
  end loop;
  return r;
end $f$;
