-- v380 (29 dic 2026): medio de pago DATAFONO en pagos TTP (pedido de recepción).
-- Aplicado en Supabase: lista de ttp_registrar_pago + check ttp_pagos_medio_check. Respaldo: ami360.bk_funciones_20261229datafono.
alter table ami360.ttp_pagos drop constraint if exists ttp_pagos_medio_check;
alter table ami360.ttp_pagos add constraint ttp_pagos_medio_check check (medio = any (array['EFECTIVO','TRANSFERENCIA','NEQUI','EN_LINEA','MIXTO','DATAFONO']));
