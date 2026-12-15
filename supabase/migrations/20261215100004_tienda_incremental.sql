-- ============================================================
-- Tiendas: carga incremental del catálogo
-- Antes cada visita bajaba el catálogo entero. Ahora la tienda guarda una
-- copia (respaldo) en el navegador y consulta storefront_indice: la huella
-- de cada producto y una versión general. Si la versión no cambió no baja
-- nada; si cambió, pide solo los productos con huella distinta
-- (storefront_products con p_ids).
-- La huella se calcula sobre el MISMO JSON que recibe la tienda, así que
-- cualquier cambio (precio, stock, fotos, nombre, presentaciones, nivel de
-- precio) cambia la huella. Los órdenes internos llevan desempate por id
-- para que el JSON (y la huella) sea estable entre consultas.
-- ============================================================

drop function if exists public.storefront_products(text, text, text, text, integer, integer);

create function public.storefront_products(
  p_catalog_slug text,
  p_q            text default null,
  p_category     text default null,   -- slug de categoría
  p_sku          text default null,   -- sku_base para el detalle
  p_limit        integer default 60,
  p_offset       integer default 0,
  p_ids          uuid[]  default null    -- solo estos productos (carga incremental)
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
      and (p_ids is null or p.id = any(p_ids))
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
      select coalesce(jsonb_agg(i.storage_path order by i.is_primary desc, i.position, i.id), '[]'::jsonb)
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
      ) order by v.position, v.id), '[]'::jsonb)
      from public.product_variants v
      where v.product_id = b.id and v.is_deleted = false and v.is_active
    )
  )), '[]'::jsonb)
  from base b;
$$;

revoke all on function public.storefront_products(text, text, text, text, integer, integer, uuid[]) from public;
grant execute on function public.storefront_products(text, text, text, text, integer, integer, uuid[]) to anon, authenticated, service_role;

create or replace function public.storefront_indice(p_catalog_slug text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with n as (
    select count(*)::int as c
      from public.products p
      join public.catalogs c on c.id = p.catalog_id
     where c.slug = p_catalog_slug and c.is_active and c.kind = 'ecommerce'
       and p.is_deleted = false and p.status = 'active'
  ),
  todos as (
    select e.value as prod, o.off, e.ord
      from n,
           generate_series(0, greatest(n.c - 1, 0), 200) as o(off),
           jsonb_array_elements(public.storefront_products(p_catalog_slug, null, null, null, 200, o.off)) with ordinality as e(value, ord)
  ),
  h as (
    select prod ->> 'id' as id, left(md5(prod::text), 12) as h, off, ord from todos
  )
  select jsonb_build_object(
    'version', md5(coalesce(string_agg(id || ':' || h, ',' order by off, ord), '')),
    'total', count(*),
    'productos', coalesce(jsonb_agg(jsonb_build_array(id, h) order by off, ord), '[]'::jsonb)
  )
  from h;
$$;

revoke all on function public.storefront_indice(text) from public;
grant execute on function public.storefront_indice(text) to anon, authenticated, service_role;
