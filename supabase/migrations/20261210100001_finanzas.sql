-- ============================================================
-- Estadísticas y gastos de la empresa.
--
-- Acceso (datos sensibles: sueldos, resultados):
--   - superadmin: siempre.
--   - "dueño" (finance_access.role = 'dueno'): lo asigna el superadmin.
--   - "invitado": lo agrega o quita un dueño.
--   Nadie más (ni empleados ni administradores de una tienda/sucursal).
--
-- Gastos (expenses): generales de la empresa (catalog_id null) o de una
-- tienda/sucursal. No se borran: se anulan con motivo. Cada alta, cambio y
-- anulación queda en finance_log (quién, cuándo, valor anterior → nuevo).
--
-- finanzas_datos(desde, hasta): junta ventas, cobros, gastos, cajas, deuda
-- y stock de TODAS las tiendas y sucursales para armar estadísticas e
-- informes (la cuenta se hace en el servidor del panel, lib/finanzas).
-- ============================================================

-- ------------------------------------------------------------
-- Acceso
-- ------------------------------------------------------------
create table public.finance_access (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  role       text not null check (role in ('dueno', 'invitado')),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create or replace function public.tiene_finanzas()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_superadmin()
      or exists (select 1 from public.finance_access f where f.user_id = auth.uid());
$$;

create or replace function public.es_dueno_finanzas()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_superadmin()
      or exists (select 1 from public.finance_access f
                 where f.user_id = auth.uid() and f.role = 'dueno');
$$;

grant execute on function public.tiene_finanzas() to authenticated;
grant execute on function public.es_dueno_finanzas() to authenticated;
revoke execute on function public.tiene_finanzas() from anon;
revoke execute on function public.es_dueno_finanzas() from anon;

alter table public.finance_access enable row level security;

create policy "finance_access: con acceso lee" on public.finance_access
  for select to authenticated using (public.tiene_finanzas());
-- el superadmin designa dueños e invitados; un dueño, solo invitados
create policy "finance_access: alta" on public.finance_access
  for insert to authenticated
  with check (public.is_superadmin() or (public.es_dueno_finanzas() and role = 'invitado'));
create policy "finance_access: baja" on public.finance_access
  for delete to authenticated
  using (
    public.is_superadmin()
    or (public.es_dueno_finanzas() and role = 'invitado' and user_id <> auth.uid())
  );

-- ------------------------------------------------------------
-- Gastos
-- ------------------------------------------------------------
create table public.expenses (
  id             uuid primary key default gen_random_uuid(),
  catalog_id     uuid references public.catalogs(id) on delete cascade,
  category       text not null check (category in (
                   'sueldos', 'alquiler', 'servicios', 'impuestos', 'mercaderia',
                   'fletes', 'publicidad', 'mantenimiento', 'honorarios',
                   'comisiones', 'insumos', 'otros')),
  description    text not null check (length(btrim(description)) >= 2),
  amount         numeric(14, 2) not null check (amount > 0),
  expense_date   date not null,
  payment_method text check (payment_method in (
                   'efectivo', 'transferencia', 'tarjeta', 'debito_automatico', 'cheque', 'otro')),
  supplier_name  text,
  receipt_ref    text,
  is_recurring   boolean not null default false,
  is_deleted     boolean not null default false,
  deleted_at     timestamptz,
  deleted_by     uuid references auth.users(id),
  delete_reason  text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  created_by     uuid not null references auth.users(id),
  updated_by     uuid references auth.users(id),
  check (not is_deleted or length(btrim(coalesce(delete_reason, ''))) >= 3)
);

comment on table public.expenses is
  'Gastos de la empresa. catalog_id null = general de la empresa; si no, de esa tienda/sucursal. Se anulan (is_deleted) con motivo, nunca se borran.';

create index expenses_fecha_idx on public.expenses (expense_date desc);
create index expenses_catalogo_idx on public.expenses (catalog_id, expense_date desc);

alter table public.expenses enable row level security;

create policy "expenses: con acceso lee" on public.expenses
  for select to authenticated using (public.tiene_finanzas());
create policy "expenses: con acceso carga" on public.expenses
  for insert to authenticated
  with check (public.tiene_finanzas() and created_by = auth.uid());
-- editar o anular: quien lo cargó, o un dueño
create policy "expenses: edita quien cargó o dueño" on public.expenses
  for update to authenticated
  using (public.tiene_finanzas() and (created_by = auth.uid() or public.es_dueno_finanzas()))
  with check (public.tiene_finanzas());

create trigger touch_expenses before update on public.expenses
  for each row execute function public.touch_updated_at();

-- ------------------------------------------------------------
-- Registro de cambios (los gastos generales no tienen catálogo, por eso
-- no van al audit_log de cada tienda)
-- ------------------------------------------------------------
create table public.finance_log (
  id          uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('gasto', 'acceso')),
  entity_id   uuid not null,
  action      text not null check (action in ('create', 'update', 'delete', 'restore')),
  changes     jsonb not null default '[]'::jsonb,
  reason      text,
  actor_id    uuid references auth.users(id),
  actor_email text,
  created_at  timestamptz not null default now()
);

create index finance_log_entidad_idx on public.finance_log (entity_type, entity_id, created_at desc);

alter table public.finance_log enable row level security;
create policy "finance_log: con acceso lee" on public.finance_log
  for select to authenticated using (public.tiene_finanzas());
revoke insert, update, delete on public.finance_log from anon, authenticated;

create or replace function public.fn_log_finanzas()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_entidad text := tg_argv[0];
  v_new     jsonb := case when tg_op = 'DELETE' then '{}'::jsonb else to_jsonb(new) end;
  v_old     jsonb := case when tg_op = 'INSERT' then '{}'::jsonb else to_jsonb(old) end;
  v_changes jsonb := '[]'::jsonb;
  v_key     text;
  v_action  text;
  v_reason  text;
begin
  for v_key in
    select k from (select jsonb_object_keys(v_new) as k union select jsonb_object_keys(v_old)) s
    where k not in ('id', 'created_at', 'updated_at', 'created_by', 'updated_by', 'user_id')
  loop
    if (v_new->v_key) is distinct from (v_old->v_key) then
      v_changes := v_changes || jsonb_build_object('field', v_key, 'old', v_old->v_key, 'new', v_new->v_key);
    end if;
  end loop;

  if tg_op = 'INSERT' then
    v_action := 'create';
  elsif tg_op = 'DELETE' then
    v_action := 'delete';
  elsif (v_old->>'is_deleted') = 'false' and (v_new->>'is_deleted') = 'true' then
    v_action := 'delete';
    v_reason := v_new->>'delete_reason';
  elsif (v_old->>'is_deleted') = 'true' and (v_new->>'is_deleted') = 'false' then
    v_action := 'restore';
  else
    if v_changes = '[]'::jsonb then
      return null;
    end if;
    v_action := 'update';
  end if;

  insert into public.finance_log (entity_type, entity_id, action, changes, reason, actor_id, actor_email)
  values (
    v_entidad,
    coalesce((v_new->>'id')::uuid, (v_old->>'id')::uuid, (v_new->>'user_id')::uuid, (v_old->>'user_id')::uuid),
    v_action, v_changes, v_reason, auth.uid(),
    (select p.email from public.profiles p where p.id = auth.uid())
  );
  return null;
end;
$$;

create trigger log_expenses after insert or update on public.expenses
  for each row execute function public.fn_log_finanzas('gasto');
create trigger log_finance_access after insert or delete on public.finance_access
  for each row execute function public.fn_log_finanzas('acceso');

-- ------------------------------------------------------------
-- finanzas_datos: todo lo necesario para estadísticas e informes de un
-- período (fechas locales de Argentina). Máximo 2 años por consulta.
-- ------------------------------------------------------------
create or replace function public.finanzas_datos(p_desde date, p_hasta date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_tz constant text := 'America/Argentina/Cordoba';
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

  return (
    with pedidos as (
      select o.*, coalesce(c.name, o.contact_name) as cliente
        from public.orders o
        left join public.customers c on c.id = o.customer_id
       where ((o.confirmed_at at time zone v_tz)::date between p_desde and p_hasta)
          or ((o.cancelled_at at time zone v_tz)::date between p_desde and p_hasta)
    )
    select jsonb_build_object(
      'catalogos', (
        select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'slug', slug, 'kind', kind)
                                  order by kind, name), '[]'::jsonb)
          from public.catalogs where is_active),
      'pedidos', (
        select coalesce(jsonb_agg(jsonb_build_object(
                 'id', p.id, 'catalog_id', p.catalog_id, 'number', p.number, 'status', p.status,
                 'channel', p.channel, 'payment_terms', p.payment_terms, 'total', p.total,
                 'customer_id', p.customer_id, 'cliente', p.cliente,
                 'confirmed_at', p.confirmed_at, 'cancelled_at', p.cancelled_at,
                 'cancel_reason', p.cancel_reason)), '[]'::jsonb)
          from pedidos p),
      'items', (
        select coalesce(jsonb_agg(jsonb_build_object(
                 'order_id', i.order_id, 'catalog_id', i.catalog_id, 'variant_id', i.variant_id,
                 'product_name', i.product_name, 'variant_name', i.variant_name, 'sku', i.sku,
                 'quantity', i.quantity, 'unit_price', i.unit_price, 'list_price', i.list_price,
                 'unit_cost', i.unit_cost, 'price_source', i.price_source,
                 'price_reason', i.price_reason, 'line_total', i.line_total)), '[]'::jsonb)
          from public.order_items i join pedidos p on p.id = i.order_id),
      'cobros', (
        select coalesce(jsonb_agg(jsonb_build_object(
                 'receipt_id', r.id, 'catalog_id', r.catalog_id, 'number', r.number,
                 'status', r.status, 'order_id', r.order_id, 'customer_id', r.customer_id,
                 'method', l.method, 'amount', l.amount, 'created_at', r.created_at)), '[]'::jsonb)
          from public.receipts r join public.receipt_lines l on l.receipt_id = r.id
         where (r.created_at at time zone v_tz)::date between p_desde and p_hasta),
      'gastos', (
        select coalesce(jsonb_agg(jsonb_build_object(
                 'id', e.id, 'catalog_id', e.catalog_id, 'category', e.category,
                 'description', e.description, 'amount', e.amount, 'expense_date', e.expense_date,
                 'payment_method', e.payment_method, 'supplier_name', e.supplier_name,
                 'is_recurring', e.is_recurring)), '[]'::jsonb)
          from public.expenses e
         where not e.is_deleted and e.expense_date between p_desde and p_hasta),
      'cajas', (
        select coalesce(jsonb_agg(jsonb_build_object(
                 'id', s.id, 'catalog_id', s.catalog_id, 'usuario', coalesce(pr.full_name, pr.email),
                 'difference', s.difference, 'closed_at', s.closed_at)), '[]'::jsonb)
          from public.cash_sessions s left join public.profiles pr on pr.id = s.user_id
         where s.status = 'cerrada'
           and (s.closed_at at time zone v_tz)::date between p_desde and p_hasta),
      'deuda', (
        select coalesce(jsonb_agg(jsonb_build_object(
                 'catalog_id', d.catalog_id, 'total', d.total, 'en_mora', d.en_mora,
                 'clientes', d.clientes, 'clientes_mora', d.clientes_mora)), '[]'::jsonb)
          from (
            select c.catalog_id,
                   sum(c.balance) as total,
                   sum(c.balance) filter (where c.next_due_date < (now() at time zone v_tz)::date) as en_mora,
                   count(*) as clientes,
                   count(*) filter (where c.next_due_date < (now() at time zone v_tz)::date) as clientes_mora
              from public.customers c
             where not c.is_deleted and c.balance > 0
             group by c.catalog_id) d),
      'stock', (
        select coalesce(jsonb_agg(jsonb_build_object(
                 'catalog_id', s.catalog_id, 'valor_costo', s.valor_costo,
                 'unidades', s.unidades, 'sin_stock', s.sin_stock)), '[]'::jsonb)
          from (
            select v.catalog_id,
                   sum(greatest(v.stock, 0) * coalesce(v.cost, 0)) as valor_costo,
                   sum(greatest(v.stock, 0)) as unidades,
                   count(*) filter (where v.stock <= 0) as sin_stock
              from public.product_variants v
              join public.products p on p.id = v.product_id
             where not v.is_deleted and not p.is_deleted
             group by v.catalog_id) s)
    )
  );
end;
$$;

grant execute on function public.finanzas_datos(date, date) to authenticated;
revoke execute on function public.finanzas_datos(date, date) from anon;

-- Tiendas y sucursales para los filtros (un invitado puede no ser miembro de todas)
create or replace function public.finanzas_lugares()
returns table (id uuid, name text, kind text)
language sql
stable
security definer
set search_path = public
as $$
  select c.id, c.name, c.kind from public.catalogs c
   where c.is_active and public.tiene_finanzas()
   order by c.kind, c.name;
$$;

grant execute on function public.finanzas_lugares() to authenticated;
revoke execute on function public.finanzas_lugares() from anon;
