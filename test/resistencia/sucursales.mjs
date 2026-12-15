/**
 * Muchas sucursales con años de datos: cada pantalla tiene que ir igual de
 * rápido para el empleado de una sucursal (que no ve las demás) y para el
 * administrador general (que ve todo), y las tiendas web no se tienen que
 * enterar de cuántas sucursales hay.
 */
import { levantar, cargarSucursales, SUPER, EMPLEADO_SUC } from "./base.mjs";

const SUCURSALES = Number(process.env.SUCURSALES ?? 30);
const PRODUCTOS = Number(process.env.PRODUCTOS ?? 400); // por sucursal
const PEDIDOS = Number(process.env.PEDIDOS ?? 4000); // por sucursal
const db = await levantar({ hasta: process.env.HASTA });
try {
  const { como, sistema } = db;
  const { suc, todos } = await cargarSucursales(db, { sucursales: SUCURSALES, productos: PRODUCTOS, pedidos: PEDIDOS });
  const [{ n: nPed }] = await sistema("select count(*)::int n from orders");
  console.log(`${SUCURSALES} sucursales + Aromas, ${PRODUCTOS} productos y ${PEDIDOS} pedidos en cada una (${nPed} pedidos en total)\n`);

  const medir = async (nombre, limite, fn) => {
    const ts = [];
    let r;
    for (let i = 0; i < 5; i++) { const t = performance.now(); r = await fn(); ts.push(performance.now() - t); }
    const ms = Math.round(ts.sort((a, b) => a - b)[2]);
    if (ms > limite) process.exitCode = 1;
    console.log(`${ms > limite ? "✗" : "✓"} ${nombre.padEnd(52)} ${String(ms).padStart(6)} ms  (${Array.isArray(r) ? r.length + " filas" : "ok"})`);
    return r;
  };

  console.log("Empleado de una sucursal:");
  const E = EMPLEADO_SUC;
  const ajenos = await medir("no ve pedidos de otras sucursales", 150, () => como(E, "select 1 from orders where catalog_id <> $1 limit 1", [suc]));
  if (ajenos.length) { process.exitCode = 1; console.log("✗ ¡VE DATOS DE OTRA SUCURSAL!"); }
  await medir("Ventas: primera página", 150, () => como(E, "select o.*, count(*) over () from orders o where catalog_id = $1 order by created_at desc limit 30", [suc]));
  await medir("Productos: listado", 300, () => como(E, "select * from search_products(p_catalog_id => $1, p_limit => 50)", [suc]));
  await medir("Productos: búsqueda", 300, () => como(E, "select * from search_products(p_catalog_id => $1, p_q => 'producto 19', p_limit => 50)", [suc]));
  await medir("Inicio de la sucursal: indicadores", 300, () => como(E, "select catalog_stats($1)", [suc]));
  await medir("Clientes", 150, () => como(E, "select * from customers where catalog_id = $1 order by name limit 50", [suc]));
  await medir("Selector: sus lugares", 100, () => como(E, "select id, slug, name, kind from catalogs where is_active order by name"));

  console.log("\nAdministrador general:");
  const S = SUPER;
  await medir("Inicio: lugares", 100, () => como(S, "select id, slug, name, logo_path, is_active, kind from catalogs order by name"));
  await medir("Inicio: pedidos nuevos de todos los lugares", 150, () => como(S, "select catalog_id from orders where status = 'nuevo' and catalog_id = any($1::uuid[])", [todos]));
  await medir("Ventas de una sucursal", 150, () => como(S, "select o.*, count(*) over () from orders o where catalog_id = $1 order by created_at desc limit 30", [suc]));
  await medir("Productos de una sucursal", 300, () => como(S, "select * from search_products(p_catalog_id => $1, p_limit => 50)", [suc]));
  await medir("Actividad de una sucursal", 200, () => como(S, "select * from audit_log where catalog_id = $1 order by created_at desc limit 50", [suc]));
  await medir("Estadísticas: un mes, todos los lugares", 300, () => como(S, "select finanzas_resumen(current_date - 30, current_date)"));
  await medir("Estadísticas: un año, todos los lugares", 3000, () => como(S, "select finanzas_resumen(current_date - 365, current_date)"));
  await medir("Estadísticas: un año, una sucursal", 300, () => como(S, "select finanzas_resumen(current_date - 365, current_date, $1)", [suc]));

  console.log("\nTiendas web (no dependen de las sucursales):");
  await medir("Tienda: 200 productos", 400, () => sistema("select storefront_products('aromas', null, null, null, 200, 0)"));
  await medir("Tienda: búsqueda", 400, () => sistema("select storefront_products('aromas', 'producto 1', null, null, 48, 0)"));
} finally {
  await db.cerrar();
}
