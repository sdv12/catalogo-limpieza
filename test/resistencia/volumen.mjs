/** Años de datos: cuánto tardan las pantallas más pesadas. */
import { levantar, escenario, USUARIOS } from "./base.mjs";

const PRODUCTOS = Number(process.env.PRODUCTOS ?? 2000);
const PEDIDOS = Number(process.env.PEDIDOS ?? 60000);
const db = await levantar({ hasta: process.env.HASTA });
try {
  const { como, sistema, pool } = db;
  const { cat, categoria } = await escenario(db);
  // carga directa, sin triggers: acá interesa la lectura
  const c = await pool.connect();
  await c.query("set session_replication_role = replica");
  await c.query("insert into products (catalog_id, name, base_sku, primary_category_id, brand) select $1, 'Producto ' || i, 'B-' || i, $2, 'Marca ' || (i % 40) from generate_series(1, $3::int) i", [cat, categoria, PRODUCTOS]);
  await c.query("insert into product_variants (catalog_id, product_id, name, sku, stock, cost) select $1, p.id, n || ' L', p.base_sku || '-' || n, 100, 500 from products p, generate_series(1,2) n where p.catalog_id = $1", [cat]);
  await c.query("insert into variant_prices (catalog_id, variant_id, price_tier_id, price) select $1, v.id, t.id, 1000 from product_variants v, price_tiers t where v.catalog_id = $1 and t.catalog_id = $1", [cat]);
  await c.query("insert into customers (catalog_id, name) select $1, 'Cliente ' || i from generate_series(1, 3000) i", [cat]);
  await c.query(`insert into orders (catalog_id, number, status, customer_id, total, paid_total, confirmed_at, created_at)
    select $1, i, case when i % 50 = 0 then 'cancelado' else 'entregado' end, (array(select id from customers where catalog_id = $1 limit 500))[1 + i % 500], 3000, 3000, now() - (i % 730) * interval '1 day', now() - (i % 730) * interval '1 day'
    from generate_series(1, $2::int) i`, [cat, PEDIDOS]);
  await c.query(`with v as (select id, sku, row_number() over () n from product_variants where catalog_id = $1), k as (select count(*) t from v)
    insert into order_items (catalog_id, order_id, variant_id, position, product_name, variant_name, sku, quantity, list_price, unit_price, price_source, unit_cost, line_total)
    select $1, o.id, v.id, x, 'Producto', 'L', v.sku, 1, 1000, 1000, 'lista', 500, 1000 from orders o cross join generate_series(1,3) x cross join k join v on v.n = 1 + (o.number * 7 + x) % k.t where o.catalog_id = $1`, [cat]);
  await c.query("insert into cash_sessions (catalog_id, user_id, status, closed_at) values ($1,$2,'cerrada',now())", [cat, USUARIOS.admin]);
  await c.query("insert into receipts (catalog_id, number, session_id, order_id, total, created_by, created_at) select $1, o.number, (select id from cash_sessions limit 1), o.id, 3000, $2, o.confirmed_at from orders o where o.catalog_id = $1", [cat, USUARIOS.admin]);
  await c.query("insert into receipt_lines (catalog_id, receipt_id, method, amount) select catalog_id, id, 'efectivo', total from receipts");
  await c.query("insert into audit_log (catalog_id, entity_type, entity_id, action, actor_id, actor_email, created_at) select $1, 'order', gen_random_uuid(), 'update', $2, 'x', now() - i * interval '3 minutes' from generate_series(1, 300000) i", [cat, USUARIOS.admin]);
  await c.query("set session_replication_role = default");
  c.release();
  await pool.query("analyze");
  console.log(`${PRODUCTOS} productos, ${PEDIDOS} pedidos en 2 años, ${PEDIDOS * 3} renglones, 300.000 registros de actividad\n`);

  const U = USUARIOS.admin;
  const medir = async (nombre, limite, fn) => {
    const ts = [];
    let r;
    for (let i = 0; i < 5; i++) { const t = performance.now(); r = await fn(); ts.push(performance.now() - t); }
    const ms = Math.round(ts.sort((a, b) => a - b)[2]);
    const kb = Math.round(JSON.stringify(r).length / 1024);
    if (ms > limite) process.exitCode = 1;
    console.log(`${ms > limite ? "✗" : "✓"} ${nombre.padEnd(44)} ${String(ms).padStart(6)} ms  ${kb} KB`);
  };
  await medir("Inicio: pedidos nuevos", 100, () => como(U, "select catalog_id from orders where catalog_id = $1 and status = 'nuevo'", [cat]));
  await medir("Ventas: primera página", 150, () => como(U, "select o.*, count(*) over () from orders o where catalog_id = $1 and status = any('{entregado}') order by created_at desc limit 30", [cat]));
  await medir("Productos: listado", 400, () => como(U, "select * from search_products(p_catalog_id => $1, p_limit => 50)", [cat]));
  await medir("Productos: búsqueda", 400, () => como(U, "select * from search_products(p_catalog_id => $1, p_q => 'producto 19', p_limit => 50)", [cat]));
  await medir("Inicio de la tienda: indicadores", 400, () => como(U, "select catalog_stats($1)", [cat]));
  await medir("Actividad: primera página", 200, () => como(U, "select * from audit_log where catalog_id = $1 order by created_at desc limit 50", [cat]));
  await medir("Actividad: lista de personas", 400, () => como(U, "select * from catalog_actors($1)", [cat]));
  await medir("Tienda web: 200 productos", 500, () => sistema("select storefront_products('aromas', null, null, null, 200, 0)"));
  await medir("Estadísticas: un mes", 800, () => como(U, "select finanzas_datos(current_date - 30, current_date)"));
  await medir("Estadísticas: un año", 3000, () => como(U, "select finanzas_datos(current_date - 365, current_date)"));
} finally {
  await db.cerrar();
}
