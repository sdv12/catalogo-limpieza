-- ============================================================
-- Estadísticas rápidas con muchas sucursales
-- finanzas_datos mandaba cada pedido y cada renglón al panel, que sumaba
-- todo: con 30 sucursales y 2 años eran 200.000 renglones por informe
-- (10 s un año, 0,9 s el mes del inicio). finanzas_resumen suma en la base
-- y manda solo totales; el panel arma lo mismo (lib/finanzas/resumen.ts).
-- El período se convierte una sola vez a instantes de Córdoba
-- [desde 00:00, hasta+1 00:00) para que cada tabla use su índice de fecha.
-- finanzas_datos queda igual (lo usa el modo demo y las pruebas de
-- equivalencia).
-- ============================================================

create index if not exists orders_confirmado_idx on public.orders (confirmed_at) where confirmed_at is not null;
create index if not exists orders_cancelado_idx on public.orders (cancelled_at) where cancelled_at is not null;
create index if not exists receipts_creado_idx on public.receipts (created_at);
create index if not exists cash_sessions_cerrada_idx on public.cash_sessions (closed_at) where status = 'cerrada';

create or replace function public.finanzas_resumen(p_desde date, p_hasta date, p_lugar text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_tz constant text := 'America/Argentina/Cordoba';
  v_ini timestamptz;
  v_fin timestamptz;
  v_general boolean := coalesce(p_lugar = 'general', false);
  v_cat uuid;
  v_out jsonb;
begin
  if auth.uid() is null or not public.tiene_finanzas() then
    raise exception 'Sin acceso a estadísticas' using errcode = '42501';
  end if;
  if p_desde is null or p_hasta is null or p_hasta < p_desde then
    raise exception 'Período inválido';
  end if;
  if p_hasta - p_desde > 731 then
    raise exception 'El período no puede superar los 2 años';
  end if;
  if p_lugar is not null and not v_general then
    begin
      v_cat := p_lugar::uuid;
    exception when invalid_text_representation then
      raise exception 'Lugar inválido';
    end;
  end if;
  v_ini := p_desde::timestamp at time zone v_tz;
  v_fin := (p_hasta + 1)::timestamp at time zone v_tz;

  with
  vendidos as materialized (
    select o.id, o.catalog_id, o.total, o.channel, o.payment_terms,
           coalesce(c.name, o.contact_name) as cliente,
           (o.confirmed_at at time zone v_tz)::date as fecha
      from public.orders o
      left join public.customers c on c.id = o.customer_id
     where o.confirmed_at >= v_ini and o.confirmed_at < v_fin
       and o.status not in ('cancelado', 'nuevo')
       and not v_general
       and (v_cat is null or o.catalog_id = v_cat)
  ),
  renglones as materialized (
    select i.order_id, i.quantity, i.unit_price, i.list_price, i.unit_cost, i.price_source,
           i.line_total, i.sku, i.product_name, i.variant_name
      from public.order_items i
      join vendidos p on p.id = i.order_id
  ),
  ped as materialized (
    select p.*,
           coalesce(x.costo, 0) as costo
      from vendidos p
      left join (
        select order_id, sum(quantity * unit_cost) filter (where unit_cost is not null) as costo
          from renglones group by order_id
      ) x on x.order_id = p.id
  ),
  cobros as materialized (
    select r.id, r.catalog_id, r.status, (r.created_at at time zone v_tz)::date as fecha, l.method, l.amount
      from public.receipts r
      join public.receipt_lines l on l.receipt_id = r.id
     where r.created_at >= v_ini and r.created_at < v_fin
       and not v_general
       and (v_cat is null or r.catalog_id = v_cat)
  )
  select jsonb_build_object(
    'catalogos', (
      select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'slug', slug, 'kind', kind)
                                order by kind, name), '[]'::jsonb)
        from public.catalogs where is_active),
    'ventas', (
      select jsonb_build_object(
               'pedidos', (select count(*) from ped),
               'ventas', (select coalesce(sum(total), 0) from ped),
               'costo', (select coalesce(sum(costo), 0) from ped),
               'ventas_con_costo', coalesce(sum(line_total) filter (where unit_cost is not null), 0),
               'unidades', coalesce(sum(quantity), 0))
        from renglones),
    'ventas_dia', (
      select coalesce(jsonb_agg(jsonb_build_object('fecha', fecha, 'ventas', v, 'costo', c)), '[]'::jsonb)
        from (select fecha, sum(total) v, sum(costo) c from ped group by fecha) x),
    'ventas_lugar', (
      select coalesce(jsonb_agg(jsonb_build_object('catalog_id', catalog_id, 'pedidos', n, 'ventas', v, 'costo', c)), '[]'::jsonb)
        from (select catalog_id, count(*) n, sum(total) v, sum(costo) c from ped group by catalog_id) x),
    'ventas_canal', (
      select coalesce(jsonb_agg(jsonb_build_object('channel', channel, 'pedidos', n, 'ventas', v)), '[]'::jsonb)
        from (select channel, count(*) n, sum(total) v from ped group by channel) x),
    'ventas_condicion', (
      select coalesce(jsonb_agg(jsonb_build_object('payment_terms', payment_terms, 'ventas', v)), '[]'::jsonb)
        from (select payment_terms, sum(total) v from ped group by payment_terms) x),
    'cobrado', (select coalesce(sum(amount), 0) from cobros where status = 'valido'),
    'cobros_dia', (
      select coalesce(jsonb_agg(jsonb_build_object('fecha', fecha, 'total', t)), '[]'::jsonb)
        from (select fecha, sum(amount) t from cobros where status = 'valido' group by fecha) x),
    'cobros_lugar', (
      select coalesce(jsonb_agg(jsonb_build_object('catalog_id', catalog_id, 'total', t)), '[]'::jsonb)
        from (select catalog_id, sum(amount) t from cobros where status = 'valido' group by catalog_id) x),
    'cobros_medio', (
      select coalesce(jsonb_agg(jsonb_build_object('method', method, 'total', t)), '[]'::jsonb)
        from (select method, sum(amount) t from cobros where status = 'valido' group by method) x),
    'anulados', (
      select jsonb_build_object('cantidad', count(distinct id), 'total', coalesce(sum(amount), 0))
        from cobros where status = 'anulado'),
    'gastos', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', e.id, 'catalog_id', e.catalog_id, 'category', e.category,
               'description', e.description, 'amount', e.amount, 'expense_date', e.expense_date,
               'payment_method', e.payment_method, 'supplier_name', e.supplier_name,
               'is_recurring', e.is_recurring)), '[]'::jsonb)
        from public.expenses e
       where not e.is_deleted and e.expense_date between p_desde and p_hasta
         and (p_lugar is null or (v_general and e.catalog_id is null) or e.catalog_id = v_cat)),
    'cajas', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', s.id, 'catalog_id', s.catalog_id, 'usuario', coalesce(pr.full_name, pr.email),
               'difference', s.difference, 'closed_at', s.closed_at)), '[]'::jsonb)
        from public.cash_sessions s left join public.profiles pr on pr.id = s.user_id
       where s.status = 'cerrada' and s.closed_at >= v_ini and s.closed_at < v_fin
         and not v_general and (v_cat is null or s.catalog_id = v_cat)),
    'top_productos', (
      select coalesce(jsonb_agg(jsonb_build_object('nombre', nombre, 'sku', sku, 'unidades', u,
                                                   'facturado', f, 'margen', m) order by f desc, clave), '[]'::jsonb)
        from (
          select lower(sku || '|' || product_name || '|' || variant_name) as clave,
                 min(product_name || ' · ' || variant_name) as nombre, min(sku) as sku,
                 sum(u) u, sum(f) f,
                 case when bool_and(cc) then sum(f) - sum(costo) end as m
            from (
              -- primero por presentación (pocas filas), después se unifica el texto
              select sku, product_name, variant_name, sum(quantity) u, sum(line_total) f,
                     bool_and(unit_cost is not null) cc, sum(quantity * unit_cost) costo
                from renglones
               group by sku, product_name, variant_name) g
           group by 1
           order by f desc, clave
           limit 10) x),
    'top_clientes', (
      select coalesce(jsonb_agg(jsonb_build_object('nombre', nombre, 'pedidos', n, 'facturado', f) order by f desc, clave), '[]'::jsonb)
        from (
          select lower(btrim(coalesce(cliente, 'Consumidor final'))) as clave,
                 min(coalesce(cliente, 'Consumidor final')) as nombre, count(*) n, sum(total) f
            from ped
           group by 1
           order by f desc, clave
           limit 10) x),
    'cancelados', (
      select jsonb_build_object(
               'cantidad', count(*),
               'total', coalesce(sum(o.total), 0),
               'detalle', coalesce(jsonb_agg(jsonb_build_object('numero', o.number, 'catalog_id', o.catalog_id,
                                                                'total', o.total, 'motivo', o.cancel_reason)
                                             order by o.cancelled_at), '[]'::jsonb))
        from public.orders o
       where o.status = 'cancelado' and o.cancelled_at >= v_ini and o.cancelled_at < v_fin
         and not v_general and (v_cat is null or o.catalog_id = v_cat)),
    'precios', (
      select jsonb_build_object(
               'manuales', count(*) filter (where price_source = 'manual' and list_price is not null),
               'manual_descuento', coalesce(sum(greatest(0, list_price - unit_price) * quantity)
                                     filter (where price_source = 'manual' and list_price is not null), 0),
               'manual_recargo', coalesce(sum(greatest(0, unit_price - list_price) * quantity)
                                   filter (where price_source = 'manual' and list_price is not null), 0),
               'especiales', count(*) filter (where price_source = 'especial' and list_price is not null),
               'especial_descuento', coalesce(sum(greatest(0, list_price - unit_price) * quantity)
                                       filter (where price_source = 'especial' and list_price is not null), 0),
               'bajo_costo', count(*) filter (where unit_cost is not null and unit_price < unit_cost),
               'perdida', coalesce(sum((unit_cost - unit_price) * quantity)
                            filter (where unit_cost is not null and unit_price < unit_cost), 0))
        from renglones),
    'deuda', (
      select jsonb_build_object(
               'total', coalesce(sum(c.balance), 0),
               'en_mora', coalesce(sum(c.balance) filter (where c.next_due_date < (now() at time zone v_tz)::date), 0),
               'clientes', count(*),
               'clientes_mora', count(*) filter (where c.next_due_date < (now() at time zone v_tz)::date))
        from public.customers c
       where not c.is_deleted and c.balance > 0
         and not v_general and (v_cat is null or c.catalog_id = v_cat)),
    'stock', (
      select jsonb_build_object(
               'valor_costo', coalesce(sum(greatest(v.stock, 0) * coalesce(v.cost, 0)), 0),
               'sin_stock', count(*) filter (where v.stock <= 0))
        from public.product_variants v
        join public.products p on p.id = v.product_id
       where not v.is_deleted and not p.is_deleted
         and not v_general and (v_cat is null or v.catalog_id = v_cat))
  ) into v_out;
  return v_out;
end;
$$;

revoke execute on function public.finanzas_resumen(date, date, text) from public, anon;
grant execute on function public.finanzas_resumen(date, date, text) to authenticated;
