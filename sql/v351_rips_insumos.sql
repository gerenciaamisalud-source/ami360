-- v351 · 28-dic-2026 · RIPS de la clínica: solo consultas y procedimientos; insumos sin CUM en «otros servicios»; marca MEDICAMENTO/INSUMO del catálogo. Ya aplicado.
-- Decisión de Edwin (28-dic-2026 15:51): en el RIPS van las consultas y los procedimientos de la clínica; lo que se vende por farmacia no va;
-- los insumos/dispositivos sin CUM usados en un procedimiento van como «otros servicios» (tipoOS 01, Doc. Técnico 1, campo S06: sin UDI/IDM va el código propio del facturador).

-- Respaldo (única tabla existente que se tocó: se le agregó una clave)
create table ami360.bk_rips_config_20261228ins as select * from ami360.rips_config;
alter table ami360.bk_rips_config_20261228ins enable row level security;
revoke all on ami360.bk_rips_config_20261228ins from anon, authenticated;

-- Marca de cada producto del inventario (farm_stock + med_codigos): MEDICAMENTO · INSUMO · OTRO (cosmético/alimento/suplemento) · DUDA
create table ami360.prod_tipo_rips (codigo text primary key, nombre text, tipo text not null check (tipo in ('MEDICAMENTO','INSUMO','OTRO','DUDA')), motivo text, registro text,
  fuente text not null default 'AUTO', creado timestamptz not null default now(), revisado_por text, revisado_en timestamptz);
alter table ami360.prod_tipo_rips enable row level security;
revoke all on ami360.prod_tipo_rips from anon;
grant select, update on ami360.prod_tipo_rips to authenticated;
create policy prod_tipo_rips_ver on ami360.prod_tipo_rips for select to authenticated using (ami360.es_rol('GERENCIA','ADMINISTRATIVO','CALIDAD'));
create policy prod_tipo_rips_cambiar on ami360.prod_tipo_rips for update to authenticated using (ami360.es_rol('GERENCIA')) with check (ami360.es_rol('GERENCIA'));
-- Reglas del llenado (sin inventar): INSUMO = registro INVIMA de dispositivo (####DM / ####RD) o nombre de dispositivo (jeringa, aguja, catéter, microgoteo,
--   guante, gasa, sonda, esparadrapo, lanceta, tiras, venda, bajalengua, espéculo, termómetro…) y SIN registro ni CUM de medicamento.
--   MEDICAMENTO = registro ####M / PFM / PFT / MH / VND o CUM cruzado en med_codigos. OTRO = NSOC / RSA / SD / RES. DUDA = lo demás o registros cruzados.
-- Ajustes a mano: 00300181 (kit micronebulización) y 00300195 (sutura) -> INSUMO; 00101818 (alimento en polvo) -> OTRO;
--   12 con principio activo en el nombre y sin registro -> MEDICAMENTO. Resultado: 68 INSUMO, 1131 MEDICAMENTO, 31 OTRO, 13 DUDA (lista para gerencia).
--   Consulta: select * from ami360.prod_tipo_rips where tipo in ('INSUMO','DUDA') order by tipo, nombre;
--   Cambiar uno: update ami360.prod_tipo_rips set tipo='INSUMO', fuente='GERENCIA', revisado_por='Edwin', revisado_en=now() where codigo='...';

-- Criterio de los medicamentos aplicados en un procedimiento de la clínica: INCLUIR (como estaba) o EXCLUIR
insert into ami360.rips_config (clave, valor) values ('med_clinica', '"INCLUIR"'::jsonb) on conflict (clave) do nothing;

-- rips_insumos: trae además 'tipos' = {codigo: {tipo, motivo}} de los productos de la factura
do $do$ declare d text; a text := $a$'lab_cc', (select max(r.firmado_cedula)$a$; begin d:=pg_get_functiondef('ami360.rips_insumos'::regproc); if position(a in d)=0 then raise exception 'no encontrado'; end if;
 d:=replace(d, a, $b$'tipos', (select coalesce(jsonb_object_agg(t.codigo, jsonb_build_object('tipo',t.tipo,'motivo',t.motivo)),'{}'::jsonb) from prod_tipo_rips t where t.codigo in (select x->>'codigo' from jsonb_array_elements(it) x where x->>'codigo' is not null)), 'lab_cc', (select max(r.firmado_cedula)$b$); execute d; end $do$;

-- No se cambió la edge function afacturar: la revisión del servidor (rips_pendientes) no genera el RIPS, solo envía los que el 360 dejó LISTO;
-- los CON_ERRORES no se envían ni se reintentan. Con las reglas nuevas los medicamentos de farmacia ya no generan errores de CUM/concentración,
-- salvo que estén cobrados dentro de una FEV de la clínica (ahí sale RVG08 para no mandar un RIPS que no cuadra con la factura).
-- AMI18 (fac 760) y AMI16 (fac 758) se regeneraron el 28-dic-2026 con estas reglas (eventos GENERAR por «Claude (reglas v351)»).
-- Respaldo antes de regenerar AMI18/AMI16: ami360.bk_rips_facturas_20261228ins (3 filas, RLS, sin acceso anon/authenticated).
create table if not exists ami360.bk_rips_facturas_20261228ins as select * from ami360.rips_facturas;
alter table ami360.bk_rips_facturas_20261228ins enable row level security;
revoke all on ami360.bk_rips_facturas_20261228ins from anon, authenticated;
-- (el upsert de las dos filas se hizo desde el navegador con el mismo generador del 360; no se tocaron filas ENVIADO ni VALIDADO)
