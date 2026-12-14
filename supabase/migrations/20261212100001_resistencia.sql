-- ============================================================
-- Resistencia: muchas personas operando a la vez.
-- Encontrado con test/resistencia (Postgres local, conexiones simultáneas):
--   1. Ventas a crédito simultáneas pasaban juntas el límite del cliente.
--   2. Un cobro que entraba mientras se cerraba la caja la descuadraba.
--   3. Un pedido web reenviado al mismo tiempo respondía error.
--   4. El saldo del cliente podía quedar viejo con movimientos simultáneos.
-- Además, una deuda vencida desaparecía de "en mora" al registrar cualquier
-- movimiento: ahora el vencimiento es el del cargo impago más viejo (los
-- pagos cancelan primero lo más antiguo).
-- Las funciones son las mismas de antes con los cambios comentados.
-- ============================================================

create or replace function public.fn_recalcular_cuenta_cliente()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_customer uuid := coalesce(new.customer_id, old.customer_id);
  v_balance  numeric;
  v_creditos numeric;
  v_next     date;
begin
  -- primero se bloquea el cliente y después se suma: así cada movimiento ve
  -- los que ya terminaron ("no key": no choca con el alta simultánea de otro)
  perform 1 from public.customers where id = v_customer for no key update;

  select coalesce(sum(amount), 0), coalesce(-sum(amount) filter (where amount < 0), 0)
    into v_balance, v_creditos
    from public.customer_transactions
    where customer_id = v_customer and is_deleted = false;

  select t.due_date into v_next
    from (
      select due_date, sum(amount) over (order by due_date nulls last, created_at, id) as acumulado
        from public.customer_transactions
        where customer_id = v_customer and is_deleted = false and amount > 0
    ) t
    where t.acumulado > v_creditos
    order by t.acumulado
    limit 1;

  update public.customers
    set balance = v_balance,
        next_due_date = case when v_balance > 0 then v_next else null end
    where id = v_customer;

  return null;
end;
$$;

-- La caja no se puede cerrar mientras hay un cobro en curso (y viceversa).
create or replace function public._caja_abierta(p_catalog uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  select id into v_id from public.cash_sessions
    where catalog_id = p_catalog and user_id = auth.uid() and status = 'abierta'
    for share;
  if v_id is null then
    raise exception 'Primero abrí tu caja (sección Caja)' using errcode = 'P0001';
  end if;
  return v_id;
end;
$$;

create or replace function public.confirmar_pedido(
  p_order              uuid,
  p_pagos              jsonb default null,
  p_cobrar_al_entregar boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order    public.orders;
  v_customer public.customers;
  v_item     record;
  v_prev     numeric;
  v_falta    text := '';
  v_rec      public.receipts;
begin
  select * into v_order from public.orders where id = p_order for update;
  if not found then
    raise exception 'El pedido no existe';
  end if;
  if auth.uid() is null or not public.can_edit_catalog(v_order.catalog_id) then
    raise exception 'Sin permiso para confirmar ventas en este catálogo' using errcode = '42501';
  end if;
  if v_order.status <> 'nuevo' then
    raise exception 'El pedido ya no está en estado Nuevo';
  end if;
  if not exists (select 1 from public.order_items where order_id = p_order) then
    raise exception 'El pedido no tiene productos';
  end if;

  -- contado: o se cobra ahora (total exacto) o queda a cobrar al entregar
  if v_order.payment_terms = 'contado' and v_order.total > 0 and not p_cobrar_al_entregar then
    if p_pagos is null or jsonb_typeof(p_pagos) <> 'array' or jsonb_array_length(p_pagos) = 0 then
      raise exception 'Indicá cómo paga (o marcá "cobrar al entregar")';
    end if;
    perform public._caja_abierta(v_order.catalog_id);
  end if;

  -- límite de cuenta corriente
  if v_order.payment_terms = 'cuenta_corriente' then
    -- se bloquea el cliente: dos ventas a la vez no pueden pasar el límite juntas
    select * into v_customer from public.customers where id = v_order.customer_id for no key update;
    if v_customer.credit_limit > 0
       and v_customer.balance + v_order.total > v_customer.credit_limit
       and not public.is_catalog_admin(v_order.catalog_id) then
      raise exception 'Con esta venta el cliente supera su límite de cuenta corriente (%): solo un administrador puede confirmarla',
        v_customer.credit_limit using errcode = '42501';
    end if;
  end if;

  -- stock suficiente
  for v_item in
    select oi.variant_id, sum(oi.quantity) as qty, min(oi.product_name) as product_name,
           min(oi.variant_name) as variant_name
      from public.order_items oi where oi.order_id = p_order
      group by oi.variant_id order by oi.variant_id
  loop
    select stock into v_prev from public.product_variants
      where id = v_item.variant_id for update;
    if v_prev < v_item.qty then
      v_falta := v_falta || format(E'\n- %s %s: hay %s, pide %s',
        v_item.product_name, v_item.variant_name, v_prev, v_item.qty);
    end if;
  end loop;
  if v_falta <> '' then
    raise exception 'No hay stock suficiente:%', v_falta;
  end if;

  -- descontar stock
  perform set_config('app.audit_action', 'stock_adjust', true);
  perform set_config('app.stock_reason', 'venta', true);
  for v_item in
    select oi.variant_id, sum(oi.quantity) as qty
      from public.order_items oi where oi.order_id = p_order
      group by oi.variant_id order by oi.variant_id
  loop
    update public.product_variants
      set stock = stock - v_item.qty, updated_by = auth.uid()
      where id = v_item.variant_id
      returning stock + v_item.qty into v_prev;
    insert into public.stock_movements (
      catalog_id, variant_id, delta, reason, note, previous_stock, new_stock,
      created_by, order_id
    ) values (
      v_order.catalog_id, v_item.variant_id, -v_item.qty, 'venta',
      'Pedido #' || v_order.number, v_prev, v_prev - v_item.qty, auth.uid(), p_order
    );
  end loop;
  perform set_config('app.audit_action', '', true);
  perform set_config('app.stock_reason', '', true);

  -- deuda en cuenta corriente
  if v_order.payment_terms = 'cuenta_corriente' and v_order.total > 0 then
    insert into public.customer_transactions (
      catalog_id, customer_id, kind, amount, due_date, note, order_id,
      created_by, updated_by
    ) values (
      v_order.catalog_id, v_order.customer_id, 'cargo', v_order.total,
      coalesce(v_order.due_date, public.hoy_ar() + 30),
      'Pedido #' || v_order.number, p_order, auth.uid(), auth.uid()
    );
  end if;

  -- precios que se pidió dejar fijos para el cliente
  insert into public.customer_prices (
    catalog_id, customer_id, variant_id, price, reason, created_by, updated_by
  )
  select distinct on (oi.variant_id)
         v_order.catalog_id, v_order.customer_id, oi.variant_id, oi.unit_price,
         oi.price_reason || ' (pedido #' || v_order.number || ')', auth.uid(), auth.uid()
    from public.order_items oi
    where oi.order_id = p_order and oi.save_special and v_order.customer_id is not null
    order by oi.variant_id, oi.position desc
  on conflict (customer_id, variant_id) do update
    set price = excluded.price, reason = excluded.reason,
        ends_on = null, updated_by = excluded.updated_by;

  update public.orders set
    status = 'confirmado', confirmed_at = now(), confirmed_by = auth.uid(),
    collect_on_delivery = (payment_terms = 'contado' and p_cobrar_al_entregar),
    updated_by = auth.uid()
    where id = p_order;

  -- cobro en el acto (contado)
  if v_order.payment_terms = 'contado' and v_order.total > 0 and not p_cobrar_al_entregar then
    v_rec := public._emitir_recibo(v_order.catalog_id, v_order.customer_id, p_order, p_pagos, null);
    if v_rec.total <> v_order.total then
      raise exception 'Lo cobrado (%) no coincide con el total del pedido (%)',
        v_rec.total, v_order.total;
    end if;
    update public.orders set paid_total = v_rec.total where id = p_order;
    return v_rec.id;
  end if;
  return null;
end;
$$;

create or replace function public.cancelar_pedido(p_order uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders;
  v_item  record;
  v_prev  numeric;
begin
  select * into v_order from public.orders where id = p_order for update;
  if not found then
    raise exception 'El pedido no existe';
  end if;
  if auth.uid() is null or not public.can_edit_catalog(v_order.catalog_id) then
    raise exception 'Sin permiso en este catálogo' using errcode = '42501';
  end if;
  if length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'Escribí el motivo de la cancelación';
  end if;
  if v_order.status in ('cancelado', 'entregado') then
    raise exception 'Un pedido % no se puede cancelar', v_order.status;
  end if;

  if v_order.status <> 'nuevo' then
    if not public.is_catalog_admin(v_order.catalog_id) then
      raise exception 'Cancelar un pedido ya confirmado es solo para administradores'
        using errcode = '42501';
    end if;

    -- mismo orden de bloqueo que confirmar_pedido (cliente, después stock)
    perform 1 from public.customers where id = v_order.customer_id for no key update;

    -- devolver stock
    perform set_config('app.audit_action', 'stock_adjust', true);
    perform set_config('app.stock_reason', 'ajuste', true);
    for v_item in
      select oi.variant_id, sum(oi.quantity) as qty
        from public.order_items oi where oi.order_id = p_order
        group by oi.variant_id order by oi.variant_id
    loop
      update public.product_variants
        set stock = stock + v_item.qty, updated_by = auth.uid()
        where id = v_item.variant_id
        returning stock - v_item.qty into v_prev;
      insert into public.stock_movements (
        catalog_id, variant_id, delta, reason, note, previous_stock, new_stock,
        created_by, order_id
      ) values (
        v_order.catalog_id, v_item.variant_id, v_item.qty, 'ajuste',
        'Cancelación pedido #' || v_order.number, v_prev, v_prev + v_item.qty,
        auth.uid(), p_order
      );
    end loop;
    perform set_config('app.audit_action', '', true);
    perform set_config('app.stock_reason', '', true);

    -- anular el cargo de cuenta corriente
    update public.customer_transactions set
      is_deleted = true, deleted_at = now(), deleted_by = auth.uid(), updated_by = auth.uid()
      where order_id = p_order and is_deleted = false;

    -- anular los cobros del pedido (el efectivo devuelto sale de la caja)
    update public.receipts set
      status = 'anulado', voided_at = now(), voided_by = auth.uid(),
      void_reason = 'Cancelación del pedido: ' || btrim(p_reason)
      where order_id = p_order and status = 'valido';
    update public.orders set paid_total = 0 where id = p_order;
  end if;

  update public.orders set
    status = 'cancelado', cancelled_at = now(), cancelled_by = auth.uid(),
    cancel_reason = btrim(p_reason), updated_by = auth.uid()
    where id = p_order;
end;
$$;

create or replace function public.crear_pedido_externo(
  p_key_id  uuid,
  p_payload jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_key    public.channel_keys;
  v_ref    text := nullif(btrim(coalesce(p_payload->>'referencia', '')), '');
  v_order  public.orders;
  v_items  jsonb := '[]'::jsonb;
  v_it     jsonb;
  v_vid    uuid;
  v_total  numeric;
  v_nombre text := nullif(btrim(coalesce(p_payload#>>'{cliente,nombre}', '')), '');
begin
  select * into v_key from public.channel_keys where id = p_key_id and is_active;
  if not found then
    raise exception 'Clave de canal inválida' using errcode = '42501';
  end if;
  if v_nombre is null then
    raise exception 'Falta cliente.nombre';
  end if;
  if jsonb_typeof(p_payload->'items') <> 'array' then
    raise exception 'Faltan los items';
  end if;

  -- idempotencia: el mismo pedido reenviado devuelve el existente
  -- (el bloqueo hace que los reenvíos simultáneos esperen al primero)
  if v_ref is not null then
    perform pg_advisory_xact_lock(hashtext('pedido-externo:' || v_key.catalog_id || ':' || v_key.channel || ':' || v_ref));
    select * into v_order from public.orders
      where catalog_id = v_key.catalog_id and channel = v_key.channel and external_ref = v_ref;
    if found then
      return jsonb_build_object('id', v_order.id, 'numero', v_order.number,
        'estado', v_order.status, 'total', v_order.total, 'duplicado', true);
    end if;
  end if;

  for v_it in select * from jsonb_array_elements(p_payload->'items') loop
    v_vid := null;
    select pv.id into v_vid from public.product_variants pv
      where pv.catalog_id = v_key.catalog_id and pv.sku = v_it->>'sku' and pv.is_deleted = false;
    if v_vid is null then
      raise exception 'SKU inexistente: %', coalesce(v_it->>'sku', '(vacío)');
    end if;
    v_items := v_items || jsonb_build_object('variant_id', v_vid, 'quantity', v_it->'cantidad');
  end loop;

  -- escritura de sistema: sin usuario del panel (no audita, queda el canal)
  perform set_config('app.allow_system_write', 'on', true);

  insert into public.orders (
    catalog_id, channel, channel_name, external_ref, contact_name, contact_phone,
    contact_email, delivery_address, notes
  ) values (
    v_key.catalog_id, v_key.channel, v_key.name, v_ref, left(v_nombre, 200),
    left(nullif(btrim(coalesce(p_payload#>>'{cliente,telefono}', '')), ''), 50),
    left(nullif(btrim(coalesce(p_payload#>>'{cliente,email}', '')), ''), 200),
    left(nullif(btrim(coalesce(p_payload#>>'{cliente,direccion}', '')), ''), 300),
    left(nullif(btrim(coalesce(p_payload->>'notas', '')), ''), 1000)
  ) returning * into v_order;

  v_total := public._cargar_items_pedido(v_order.id, v_key.catalog_id, null, v_items, true);
  update public.orders set total = v_total where id = v_order.id;
  update public.channel_keys set last_used_at = now() where id = v_key.id;

  perform set_config('app.allow_system_write', 'off', true);

  return jsonb_build_object('id', v_order.id, 'numero', v_order.number,
    'estado', 'nuevo', 'total', v_total, 'duplicado', false);
end;
$$;

-- Vencimientos actuales, con la regla nueva.
do $$
begin
  perform set_config('app.allow_system_write', 'on', true);
  update public.customers c
     set next_due_date = n.vence
    from (
      select c2.id, case when c2.balance > 0 then (
        select t.due_date from (
          select due_date, sum(amount) over (order by due_date nulls last, created_at, id) as acumulado
            from public.customer_transactions
            where customer_id = c2.id and is_deleted = false and amount > 0
        ) t
        where t.acumulado > (
          select coalesce(-sum(amount), 0) from public.customer_transactions
            where customer_id = c2.id and is_deleted = false and amount < 0)
        order by t.acumulado limit 1) end as vence
      from public.customers c2
    ) n
   where n.id = c.id and c.next_due_date is distinct from n.vence;
  perform set_config('app.allow_system_write', 'off', true);
end;
$$;
