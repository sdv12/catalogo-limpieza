/** Levanta un Postgres local descartable con todas las migraciones del repo. */
import EmbeddedPostgres from "embedded-postgres";
import pg from "pg";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = dirname(fileURLToPath(import.meta.url));
const MIGRACIONES = join(AQUI, "../../supabase/migrations");
const PUERTO = Number(process.env.PUERTO_PG ?? 55432);

export async function levantar({ hasta } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "resistencia-"));
  const server = new EmbeddedPostgres({
    databaseDir: dir, user: "postgres", password: "local", port: PUERTO, persistent: false,
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
    postgresFlags: ["-c", "max_connections=200"],
    onLog: (m) => process.env.VER_LOG && console.log(String(m)), onError: (m) => process.env.VER_LOG && console.error(String(m)),
  });
  await server.initialise();
  await server.start();
  const pool = new pg.Pool({ host: "localhost", port: PUERTO, user: "postgres", password: "local", database: "postgres", max: 60 });
  pool.on("error", () => {}); // al apagar el servidor se cortan las conexiones ociosas
  const cerrar = async () => {
    await pool.end().catch(() => {});
    await server.stop().catch(() => {});
    rmSync(dir, { recursive: true, force: true });
  };
  try {
    await pool.query(readFileSync(join(AQUI, "supabase-local.sql"), "utf8"));
    for (const f of readdirSync(MIGRACIONES).filter((x) => x.endsWith(".sql")).sort()) {
      if (hasta && f.slice(0, 14) > hasta) break;
      await pool.query(readFileSync(join(MIGRACIONES, f), "utf8")).catch((e) => {
        throw new Error(`${f}: ${e.message}`);
      });
    }
  } catch (e) {
    await cerrar();
    throw e;
  }

  const tx = async (preparar, sql, params) => {
    const c = await pool.connect();
    try {
      await c.query("begin");
      await preparar(c);
      const r = await c.query(sql, params);
      await c.query("commit");
      return r.rows;
    } catch (e) {
      await c.query("rollback");
      throw e;
    } finally {
      c.release();
    }
  };
  /** Como lo hace la API de Supabase: una transacción por pedido, con el rol y el usuario. */
  const como = (uid, sql, params) =>
    tx(async (c) => {
      await c.query("set local role authenticated");
      await c.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]);
    }, sql, params);
  const servicio = (sql, params) => tx((c) => c.query("set local role service_role"), sql, params);
  /** Carga de datos de prueba, sin auditoría. */
  const sistema = (sql, params) => tx((c) => c.query("set local app.allow_system_write = 'on'"), sql, params);
  return { pool, como, servicio, sistema, cerrar };
}

export const USUARIOS = {
  admin: "00000000-0000-4000-8000-0000000000a1",
  empleado: "00000000-0000-4000-8000-0000000000a2",
};

/** Catálogo Aromas con un administrador, un empleado, una categoría y sus niveles. */
export async function escenario({ sistema }) {
  for (const [n, id] of Object.entries(USUARIOS)) {
    await sistema("insert into auth.users (id, email) values ($1, $2)", [id, `${n}@prueba.local`]);
  }
  const [{ id: cat }] = await sistema("select id from catalogs where slug = 'aromas'");
  await sistema("insert into catalog_members (catalog_id, user_id, role) values ($1,$2,'admin'),($1,$3,'empleado')", [cat, USUARIOS.admin, USUARIOS.empleado]);
  await sistema("insert into finance_access (user_id, role) values ($1,'dueno')", [USUARIOS.admin]);
  const [{ id: categoria }] = await sistema("insert into categories (catalog_id, name, slug) values ($1,'Prueba','prueba') returning id", [cat]);
  const [{ id: nivel }] = await sistema("select id from price_tiers where catalog_id = $1 and is_default", [cat]);
  const producto = async (n, { stock = 0, precio = 100, costo = 50 } = {}) => {
    const [{ id: p }] = await sistema("insert into products (catalog_id, name, base_sku, primary_category_id) values ($1,$2,$3,$4) returning id", [cat, `Producto ${n}`, `P-${n}`, categoria]);
    const [{ id: v }] = await sistema("insert into product_variants (catalog_id, product_id, name, sku, stock, cost) values ($1,$2,'Única',$3,$4,$5) returning id", [cat, p, `V-${n}`, stock, costo]);
    await sistema("insert into variant_prices (catalog_id, variant_id, price_tier_id, price) values ($1,$2,$3,$4)", [cat, v, nivel, precio]);
    return v;
  };
  const cliente = async (n, limite = 0) =>
    (await sistema("insert into customers (catalog_id, name, credit_limit) values ($1,$2,$3) returning id", [cat, n, limite]))[0].id;
  return { cat, categoria, nivel, producto, cliente };
}

/**
 * Muchas sucursales con años de datos variados (canales, cuenta corriente,
 * precios manuales/especiales, ventas bajo costo, renglones sin costo,
 * recibos anulados, diferencias de caja, deudas en mora). Carga directa,
 * sin triggers: lo que se mide es la lectura.
 */
export const SUPER = "00000000-0000-4000-8000-0000000000c1";
export const EMPLEADO_SUC = "00000000-0000-4000-8000-0000000000c2";
export async function cargarSucursales(db, { sucursales = 30, productos = 400, pedidos = 4000 } = {}) {
  const { sistema, pool } = db;
  const { cat: aromas, categoria } = await escenario(db);
  await sistema("insert into auth.users (id, email) values ($1,'super@prueba.local'),($2,'suc@prueba.local')", [SUPER, EMPLEADO_SUC]);
  await sistema("update profiles set is_superadmin = true where id = $1", [SUPER]);
  const c = await pool.connect();
  let sucs;
  try {
    await c.query("set session_replication_role = replica");
    await c.query("insert into catalogs (name, slug, kind) select 'Sucursal ' || i, 'suc-' || i, 'sucursal' from generate_series(1, $1::int) i", [sucursales]);
    ({ rows: sucs } = await c.query("select id from catalogs where kind = 'sucursal' order by slug"));
    await c.query("insert into price_tiers (catalog_id, name, code, is_default) select id, 'Minorista', 'minorista', true from catalogs where kind = 'sucursal'");
    await c.query("insert into categories (catalog_id, name, slug) select id, 'General', 'general' from catalogs where kind = 'sucursal'");
    await c.query(`insert into products (catalog_id, name, base_sku, primary_category_id, brand)
      select c.id, 'Producto ' || i, 'B-' || i, coalesce((select id from categories where catalog_id = c.id limit 1), $3), 'Marca ' || (i % 40)
      from catalogs c, generate_series(1, $1::int) i where c.kind = 'sucursal' or c.id = $2`, [productos, aromas, categoria]);
    await c.query(`insert into product_variants (catalog_id, product_id, name, sku, stock, cost)
      select p.catalog_id, p.id, n || ' L', p.base_sku || '-' || n, (length(p.base_sku) * 7 + n) % 60 - 5, case when n = 2 and length(p.base_sku) % 3 = 0 then null else 500 end
      from products p, generate_series(1,2) n where p.base_sku like 'B-%'`);
    await c.query(`insert into variant_prices (catalog_id, variant_id, price_tier_id, price)
      select v.catalog_id, v.id, t.id, 1000 from product_variants v join price_tiers t on t.catalog_id = v.catalog_id
      where v.sku like 'B-%' and not exists (select 1 from variant_prices x where x.variant_id = v.id)`);
    await c.query(`insert into customers (catalog_id, name, balance, next_due_date)
      select c.id, 'Cliente ' || i, case when i % 4 = 0 then 1000 * (1 + i % 3) else 0 end,
             case when i % 4 = 0 then current_date - (i % 20) + 10 end
      from catalogs c, generate_series(1, 300) i`);
    await c.query(`insert into orders (catalog_id, number, status, channel, payment_terms, customer_id, contact_name, total, paid_total, confirmed_at, cancelled_at, cancel_reason, created_at)
      select c.id, i,
        case when i % 97 = 0 then 'nuevo' when i % 50 = 0 then 'cancelado' when i % 13 = 0 then 'confirmado' else 'entregado' end,
        (array['panel','tienda','whatsapp','otro'])[1 + i % 4],
        case when i % 3 = 0 and cu.id is not null then 'cuenta_corriente' else 'contado' end,
        cu.id, case when cu.id is null then 'Mostrador ' || (i % 7) end,
        1000 + (i % 17) * 150, 0,
        case when i % 97 = 0 then null else now() - (i % 730) * interval '1 day' - (i % 24) * interval '1 hour' end,
        case when i % 50 = 0 and i % 97 <> 0 then now() - (i % 730) * interval '1 day' - (i % 24) * interval '1 hour' + interval '20 hours' end,
        case when i % 50 = 0 then 'duplicado' end,
        now() - (i % 730) * interval '1 day'
      from catalogs c cross join generate_series(1, $1::int) i
      left join customers cu on cu.catalog_id = c.id and i % 5 <> 0 and cu.name = 'Cliente ' || (1 + i % 300)`, [pedidos]);
    await c.query(`with v as (select id, catalog_id, sku, row_number() over (partition by catalog_id) n from product_variants where sku like 'B-%')
      insert into order_items (catalog_id, order_id, variant_id, position, product_name, variant_name, sku, quantity, list_price, unit_price, price_source, price_reason, unit_cost, line_total)
      select o.catalog_id, o.id, v.id, x, 'Producto ' || split_part(v.sku, '-', 2), split_part(v.sku, '-', 3) || ' L', v.sku, q.q, 1000, q.p, q.s,
             case when q.s = 'manual' then 'volumen' end,
             case when (o.number + x) % 11 = 0 then null else 500 end, q.q * q.p
      from orders o cross join generate_series(1,3) x
      join v on v.catalog_id = o.catalog_id and v.n = 1 + (o.number * 7 + x) % ($1::int * 2)
      cross join lateral (select 1 + (o.number + x) % 4 as q,
        case (o.number + x) % 10 when 0 then 'manual' when 1 then 'especial' else 'lista' end as s,
        case when (o.number + x) % 37 = 0 then 400 when (o.number + x) % 10 = 0 then (case when o.number % 2 = 0 then 900 else 1100 end)
             when (o.number + x) % 10 = 1 then 850 else 1000 end as p) q`, [productos]);
    await c.query(`insert into cash_sessions (catalog_id, user_id, status, opened_at, closed_at, difference)
      select c.id, $1, 'cerrada', now() - d * interval '1 day' - interval '9 hours', now() - d * interval '1 day', (d % 5 - 2) * 100
      from catalogs c, generate_series(1, 120) d`, [USUARIOS.admin]);
    await c.query(`insert into receipts (catalog_id, number, session_id, order_id, customer_id, total, status, created_by, created_at)
      select o.catalog_id, o.number, (select s.id from cash_sessions s where s.catalog_id = o.catalog_id limit 1), o.id, o.customer_id, o.total,
             case when o.number % 40 = 0 then 'anulado' else 'valido' end, $1, o.confirmed_at + interval '5 minutes'
      from orders o where o.status not in ('cancelado', 'nuevo')`, [USUARIOS.admin]);
    await c.query(`insert into receipt_lines (catalog_id, receipt_id, method, amount)
      select catalog_id, id, (array['efectivo','transferencia','mercado_pago','debito','credito'])[1 + number % 5], total * 0.6 from receipts
      union all select catalog_id, id, 'efectivo', total * 0.4 from receipts`);
    await c.query(`insert into audit_log (catalog_id, entity_type, entity_id, action, actor_id, actor_email, created_at)
      select c.id, 'order', gen_random_uuid(), 'update', $1, 'x', now() - i * interval '7 minutes' from catalogs c, generate_series(1, 10000) i`, [USUARIOS.admin]);
    await c.query(`insert into expenses (catalog_id, category, description, amount, expense_date, created_by)
      select case when m % 4 = 0 then null else c.id end, (array['alquiler','sueldos','mercaderia','servicios'])[1 + m % 4], 'Gasto ' || m, 50000 + m * 100, current_date - m * 7, $1
      from catalogs c, generate_series(0, 100) m`, [USUARIOS.admin]);
    await c.query("set session_replication_role = default");
  } finally {
    c.release();
  }
  const suc = sucs[Math.floor(sucs.length / 2)].id;
  await sistema("insert into catalog_members (catalog_id, user_id, role, permissions) values ($1,$2,'empleado','{}')", [suc, EMPLEADO_SUC]);
  await pool.query("analyze");
  return { aromas, sucs: sucs.map((s) => s.id), todos: [aromas, ...sucs.map((s) => s.id)], suc };
}
