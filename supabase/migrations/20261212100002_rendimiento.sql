-- ============================================================
-- Rendimiento con años de datos (medido con test/resistencia/volumen.mjs).
-- La regla "el usuario es miembro del catálogo" se evaluaba una vez POR FILA
-- en cada lectura. Ahora se calcula la lista de catálogos del usuario una sola
-- vez por consulta. Nadie ve ni deja de ver nada distinto.
-- (catalogs queda como estaba: son pocas filas.)
-- ============================================================
create or replace function public.mis_catalogos()
returns uuid[]
language sql
stable
security definer
set search_path = public
as $$
  select case when public.is_superadmin()
    then array(select c.id from public.catalogs c)
    else array(select m.catalog_id from public.catalog_members m where m.user_id = auth.uid())
  end;
$$;

grant execute on function public.mis_catalogos() to authenticated;
revoke execute on function public.mis_catalogos() from public, anon;

alter policy "audit: miembro lee" on public.audit_log
  using (catalog_id = any ((select public.mis_catalogos())::uuid[]));
alter policy "categories: miembro lee" on public.categories
  using (catalog_id = any ((select public.mis_catalogos())::uuid[]));
alter policy "customer_prices: miembro lee" on public.customer_prices
  using (catalog_id = any ((select public.mis_catalogos())::uuid[]));
alter policy "customer_transactions: miembro lee" on public.customer_transactions
  using (catalog_id = any ((select public.mis_catalogos())::uuid[]));
alter policy "customers: miembro lee" on public.customers
  using (catalog_id = any ((select public.mis_catalogos())::uuid[]));
alter policy "debt_notifications: miembro lee" on public.debt_notifications
  using (catalog_id = any ((select public.mis_catalogos())::uuid[]));
alter policy "import_batches: miembro lee" on public.import_batches
  using (catalog_id = any ((select public.mis_catalogos())::uuid[]));
alter policy "order_items: miembro lee" on public.order_items
  using (catalog_id = any ((select public.mis_catalogos())::uuid[]));
alter policy "orders: miembro lee" on public.orders
  using (catalog_id = any ((select public.mis_catalogos())::uuid[]));
alter policy "price_tiers: miembro lee" on public.price_tiers
  using (catalog_id = any ((select public.mis_catalogos())::uuid[]));
alter policy "product_categories: miembro lee" on public.product_categories
  using (catalog_id = any ((select public.mis_catalogos())::uuid[]));
alter policy "product_images: miembro lee" on public.product_images
  using (catalog_id = any ((select public.mis_catalogos())::uuid[]));
alter policy "product_suppliers: miembro lee" on public.product_suppliers
  using (catalog_id = any ((select public.mis_catalogos())::uuid[]));
alter policy "product_variants: miembro lee" on public.product_variants
  using (catalog_id = any ((select public.mis_catalogos())::uuid[]));
alter policy "products: miembro lee" on public.products
  using (catalog_id = any ((select public.mis_catalogos())::uuid[]));
alter policy "promotions: miembro lee" on public.promotions
  using (catalog_id = any ((select public.mis_catalogos())::uuid[]));
alter policy "receipt_lines: miembro lee" on public.receipt_lines
  using (catalog_id = any ((select public.mis_catalogos())::uuid[]));
alter policy "receipts: miembro lee" on public.receipts
  using (catalog_id = any ((select public.mis_catalogos())::uuid[]));
alter policy "stock_movements: miembro lee" on public.stock_movements
  using (catalog_id = any ((select public.mis_catalogos())::uuid[]));
alter policy "suppliers: miembro lee" on public.suppliers
  using (catalog_id = any ((select public.mis_catalogos())::uuid[]));
alter policy "variant_prices: miembro lee" on public.variant_prices
  using (catalog_id = any ((select public.mis_catalogos())::uuid[]));

-- Personas con actividad: salta de una a otra por índice en vez de leer toda
-- la historia.
create index if not exists audit_log_catalog_actor_idx
  on public.audit_log (catalog_id, actor_id, created_at desc);

create or replace function public.catalog_actors(p_catalog_id uuid)
returns table (actor_id uuid, actor_email text)
language sql
stable
set search_path = public
as $$
  with recursive personas as (
    (select a.actor_id from public.audit_log a
      where a.catalog_id = p_catalog_id order by a.actor_id limit 1)
    union all
    select (select a.actor_id from public.audit_log a
             where a.catalog_id = p_catalog_id and a.actor_id > p.actor_id
             order by a.actor_id limit 1)
      from personas p where p.actor_id is not null
  )
  select p.actor_id,
         (select a.actor_email from public.audit_log a
           where a.catalog_id = p_catalog_id and a.actor_id = p.actor_id
           order by a.created_at desc limit 1)
    from personas p
   where p.actor_id is not null
   order by 2;
$$;

-- Bandeja de ventas y estadísticas por fecha.
create index if not exists orders_catalog_creado_idx on public.orders (catalog_id, created_at desc);

-- Orden estable: las tiendas piden el catálogo de a 200 y dos productos con el
-- mismo nombre no pueden repetirse ni saltearse entre páginas.
create or replace function public.storefront_products(
  p_catalog_slug text,
  p_q            text default null,
  p_category     text default null,   -- slug de categoría
  p_sku          text default null,   -- sku_base para el detalle
  p_limit        integer default 60,
  p_offset       integer default 0
)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with c as (
    select id from public.catalogs where slug = p_catalog_slug and is_active and kind = 'ecommerce'
  ),
  base as (
    select p.*
    from public.products p, c
    where p.catalog_id = c.id
      and p.is_deleted = false
      and p.status = 'active'
      and (p_sku is null or p.base_sku = p_sku)
      and (p_category is null or exists (
        select 1 from public.categories cat
        where cat.id = p.primary_category_id and cat.slug = p_category))
      and (p_q is null
        or p.name ilike '%' || p_q || '%'
        or p.base_sku ilike '%' || p_q || '%'
        or exists (select 1 from public.product_variants v
                   where v.product_id = p.id and v.sku ilike '%' || p_q || '%'))
    order by p.name, p.id
    limit least(greatest(p_limit, 1), 200)
    offset greatest(p_offset, 0)
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', b.id,
    'sku_base', b.base_sku,
    'nombre', b.name,
    'descripcion', b.description,
    'marca', b.brand,
    'categoria', (select cat.name from public.categories cat where cat.id = b.primary_category_id),
    'categoria_slug', (select cat.slug from public.categories cat where cat.id = b.primary_category_id),
    'atributos', b.attributes,
    'actualizado', b.updated_at,
    'imagenes', (
      select coalesce(jsonb_agg(i.storage_path order by i.is_primary desc, i.position), '[]'::jsonb)
      from public.product_images i where i.product_id = b.id
    ),
    'presentaciones', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'sku', v.sku,
        'nombre', v.name,
        'tamano', v.size_value,
        'unidad', v.size_unit,
        'codigo_barras', v.barcode,
        'stock', v.stock,
        'disponible', v.stock > 0,
        'precios', (
          select coalesce(jsonb_object_agg(pt.code, jsonb_build_object(
            'nombre', pt.name, 'precio', vp.price, 'moneda', vp.currency
          )), '{}'::jsonb)
          from public.variant_prices vp
          join public.price_tiers pt on pt.id = vp.price_tier_id
          where vp.variant_id = v.id and pt.is_active
        )
      ) order by v.position), '[]'::jsonb)
      from public.product_variants v
      where v.product_id = b.id and v.is_deleted = false and v.is_active
    )
  )), '[]'::jsonb)
  from base b;
$$;
