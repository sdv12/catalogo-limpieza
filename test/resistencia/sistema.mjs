/**
 * Resistencia de lo agregado el 15/12/2026: alertas de lentitud, índice de
 * las tiendas, estadísticas sumadas en la base y cuentas protegidas, todo
 * con mucha gente a la vez. Base local descartable: no toca producción.
 */
import { levantar, escenario, USUARIOS } from "./base.mjs";

const db = await levantar({ hasta: process.env.HASTA });
let fallas = 0;
const informe = (ok, nombre, detalle) => {
  if (!ok) fallas++;
  console.log(`${ok ? "✓" : "✗"} ${nombre} — ${detalle}`);
};
const errores = (rs) => {
  const m = {};
  for (const r of rs) if (r.status === "rejected") { const k = r.reason.message.split("\n")[0].slice(0, 60); m[k] = (m[k] ?? 0) + 1; }
  return JSON.stringify(m);
};
const oks = (rs) => rs.filter((r) => r.status === "fulfilled").length;

try {
  const { como, sistema } = db;
  const { cat, producto } = await escenario(db);
  const A = USUARIOS.admin, E = USUARIOS.empleado;
  const MATI = "00000000-0000-4000-8000-0000000000e1", AGUS = "00000000-0000-4000-8000-0000000000e2";
  await sistema("insert into auth.users (id, email) values ($1,'mati@x'),($2,'agus@x')", [MATI, AGUS]);
  await sistema("update profiles set is_superadmin = true where id = any($1::uuid[])", [[MATI, AGUS]]);
  await sistema("update profiles set is_titular = true where id = $1", [MATI]);

  // 1. alertas: la misma pantalla 200 veces a la vez → 1 sola
  {
    const rs = await Promise.allSettled(Array.from({ length: 200 }, () => como(E, "select registrar_alerta_lenta('/panel/aromas/ventas', 6500)")));
    const [{ n }] = await sistema("select count(*)::int n from system_alerts where user_id = $1 and path = '/panel/aromas/ventas'", [E]);
    informe(oks(rs) === 200 && n === 1, "La misma espera reportada 200 veces a la vez", `${n} registrada, ${oks(rs)}/200 respondidas ${errores(rs)}`);
  }
  // 2. alertas: 150 pantallas distintas a la vez → máximo 30 por hora
  {
    const rs = await Promise.allSettled(Array.from({ length: 150 }, (_, i) => como(E, "select registrar_alerta_lenta($1, 5200)", [`/p/${i}`])));
    const [{ n }] = await sistema("select count(*)::int n from system_alerts where user_id = $1", [E]);
    informe(oks(rs) === 150 && n <= 30, "150 esperas distintas de una persona a la vez", `${n} registradas (tope 30), ${oks(rs)}/150 respondidas ${errores(rs)}`);
  }
  // 3. índice de la tienda leído mientras se editan precios
  {
    const vs = [];
    for (let i = 0; i < 120; i++) vs.push(await producto(`ix${i}`, { stock: 10, precio: 100 + i }));
    const antes = (await sistema("select storefront_indice('aromas') j"))[0].j;
    const t = performance.now();
    const lecturas = Array.from({ length: 150 }, () => como(E, "select storefront_indice('aromas') j"));
    const cambios = vs.slice(0, 40).map((v) => sistema("update variant_prices set price = price + 1 where variant_id = $1", [v]));
    const rs = await Promise.allSettled([...lecturas, ...cambios]);
    const ms = Math.round(performance.now() - t);
    const despues = (await sistema("select storefront_indice('aromas') j"))[0].j;
    const h0 = new Map(antes.productos), cambiaron = despues.productos.filter(([id, h]) => h0.get(id) !== h).length;
    const validas = rs.slice(0, 150).every((r) => r.status === "fulfilled" && typeof r.value[0].j.version === "string");
    informe(oks(rs) === 190 && validas && cambiaron === 40, "150 tiendas leyendo el índice mientras se editan 40 precios",
      `${oks(rs)}/190 ok en ${ms} ms, ${cambiaron} huellas cambiaron (esperadas 40) ${errores(rs)}`);
  }
  // 4. estadísticas sumadas mientras entran y se confirman ventas
  {
    const v = await producto("ventas", { stock: 1000, precio: 500, costo: 200 });
    const ids = [];
    for (let i = 0; i < 80; i++) ids.push((await como(E, "select guardar_pedido($1,null,null,'contado',null,null,$2) id", [cat, JSON.stringify([{ variant_id: v, quantity: 2 }])]))[0].id);
    const t = performance.now();
    const rs = await Promise.allSettled([
      ...ids.map((id) => como(E, "select confirmar_pedido($1, null, true)", [id])),
      ...Array.from({ length: 30 }, () => como(A, "select finanzas_resumen(current_date - 30, current_date)")),
    ]);
    const ms = Math.round(performance.now() - t);
    const [{ j }] = await como(A, "select finanzas_resumen(current_date, current_date) j");
    const [{ stock }] = await sistema("select stock from product_variants where id = $1", [v]);
    informe(oks(rs) === 110 && Number(stock) === 1000 - 160 && Number(j.ventas.pedidos) >= 80,
      "80 ventas confirmándose mientras 30 personas miran estadísticas",
      `${oks(rs)}/110 ok en ${ms} ms, stock ${stock} (esperado 840), ${j.ventas.pedidos} ventas hoy ${errores(rs)}`);
  }
  // 5. estado del sistema consultado por muchos a la vez
  {
    const t = performance.now();
    const rs = await Promise.allSettled(Array.from({ length: 60 }, () => como(MATI, "select estado_sistema()")));
    informe(oks(rs) === 60, "60 consultas del estado del sistema a la vez", `${oks(rs)}/60 en ${Math.round(performance.now() - t)} ms ${errores(rs)}`);
  }
  // 6. cuentas protegidas: Agus intenta 30 veces a la vez bajar a Matías mientras Matías lo da de baja
  {
    const ataques = Array.from({ length: 30 }, (_, i) =>
      como(AGUS, i % 3 === 0 ? "update profiles set is_superadmin = false where id = $1"
        : i % 3 === 1 ? "update profiles set is_active = false where id = $1" : "delete from profiles where id = $1", [MATI]));
    const rs = await Promise.allSettled([...ataques, como(MATI, "update profiles set is_superadmin = false, is_active = false where id = $1", [AGUS])]);
    const [m] = await sistema("select is_superadmin, is_active, is_titular from profiles where id = $1", [MATI]);
    const [a] = await sistema("select is_superadmin, is_active from profiles where id = $1", [AGUS]);
    informe(m && m.is_superadmin && m.is_active && m.is_titular && !a.is_superadmin && !a.is_active && rs[30].status === "fulfilled",
      "30 intentos simultáneos de Agus contra Matías mientras Matías lo da de baja",
      `Matías intacto: ${!!(m && m.is_superadmin && m.is_active)}, Agus dado de baja: ${!a.is_active}, ataques rechazados: ${rs.slice(0, 30).filter((r) => r.status === "rejected").length}/30`);
  }
} finally {
  await db.cerrar();
}
console.log(fallas ? `\n${fallas} prueba(s) fallaron` : "\nTodo resistió");
if (fallas) process.exitCode = 1;
