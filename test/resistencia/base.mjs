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
