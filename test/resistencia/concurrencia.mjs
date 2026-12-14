/** Muchas personas operando a la vez: nada se puede vender dos veces ni descuadrar. */
import { levantar, escenario, USUARIOS } from "./base.mjs";

const db = await levantar({ hasta: process.env.HASTA });
let fallas = 0;
const informe = (ok, nombre, detalle) => {
  if (!ok) fallas++;
  console.log(`${ok ? "✓" : "✗"} ${nombre} — ${detalle}`);
};
const mensajes = (rs) => {
  const m = {};
  for (const r of rs) if (r.status === "rejected") { const k = r.reason.message.split("\n")[0].slice(0, 70); m[k] = (m[k] ?? 0) + 1; }
  return JSON.stringify(m);
};
const oks = (rs) => rs.filter((r) => r.status === "fulfilled").length;

try {
  const { como, servicio, sistema } = db;
  const { cat, producto, cliente } = await escenario(db);
  const A = USUARIOS.admin, E = USUARIOS.empleado;
  const una = async (sql, p) => (await sistema(sql, p))[0];
  const pedido = async (u, items, cli = null) =>
    (await como(u, "select guardar_pedido($1,null,$2,$3,null,null,$4) id", [cat, cli, cli ? "cuenta_corriente" : "contado", JSON.stringify(items)]))[0].id;
  const confirmar = (u, id) => como(u, "select confirmar_pedido($1, null, true)", [id]);

  // 1. último stock
  {
    const v = await producto("stock", { stock: 30 });
    const ids = [];
    for (let i = 0; i < 50; i++) ids.push(await pedido(E, [{ variant_id: v, quantity: 1 }]));
    const rs = await Promise.allSettled(ids.map((id) => confirmar(E, id)));
    const { stock } = await una("select stock from product_variants where id=$1", [v]);
    informe(oks(rs) === 30 && Number(stock) === 0, "50 ventas a la vez con 30 en stock", `${oks(rs)} confirmadas, stock final ${stock}`);
  }
  // 2. doble clic
  {
    const v = await producto("doble", { stock: 10 });
    const id = await pedido(E, [{ variant_id: v, quantity: 1 }]);
    const rs = await Promise.allSettled(Array.from({ length: 10 }, () => confirmar(E, id)));
    const { stock } = await una("select stock from product_variants where id=$1", [v]);
    informe(oks(rs) === 1 && Number(stock) === 9, "Confirmar 10 veces el mismo pedido", `${oks(rs)} aceptada, stock ${stock}`);
  }
  // 3. mismos productos en distinto orden
  {
    const vs = [];
    for (let i = 0; i < 12; i++) vs.push(await producto(`cruce${i}`, { stock: 1000 }));
    const ids = [];
    for (let i = 0; i < 120; i++) {
      const orden = [...vs].sort(() => Math.random() - 0.5).slice(0, 8);
      ids.push(await pedido(E, orden.map((variant_id) => ({ variant_id, quantity: 1 }))));
    }
    const rs = await Promise.allSettled(ids.map((id) => confirmar(E, id)));
    informe(oks(rs) === 120, "120 ventas cruzadas con los mismos productos", `${oks(rs)} confirmadas ${mensajes(rs)}`);
  }
  // 4. saldo del cliente
  {
    const ids = [];
    for (let i = 0; i < 40; i++) ids.push(await cliente(`Saldo ${i}`));
    const mov = (c, monto) => como(A, "insert into customer_transactions (catalog_id, customer_id, kind, amount, due_date, created_by) values ($1,$2,$3,$4, current_date + 5, $5)", [cat, c, monto > 0 ? "cargo" : "pago", monto, A]);
    const rs = await Promise.allSettled(ids.flatMap((c) => [100, 100, -10, 100, -10, 100, -10, 100].map((m) => mov(c, m))));
    const { n } = await una("select count(*)::int n from customers c where c.id = any($1) and c.balance <> (select sum(amount) from customer_transactions t where t.customer_id=c.id)", [ids]);
    informe(oks(rs) === 320 && n === 0, "320 cargos y pagos a la vez en 40 clientes", `${n} saldos mal ${mensajes(rs)}`);
  }
  // 4b. deuda vencida
  {
    const c = await cliente("Mora");
    const mov = (kind, monto, dias) => como(A, "insert into customer_transactions (catalog_id, customer_id, kind, amount, due_date, created_by) values ($1,$2,$3,$4, current_date + $5::int, $6)", [cat, c, kind, monto, dias, A]);
    const vence = async () => (await una("select (next_due_date - current_date) d from customers where id=$1", [c])).d;
    await mov("cargo", 100, -10);
    await mov("cargo", 50, 20);
    await mov("pago", -30, null);
    const a = await vence();
    await mov("pago", -70, null);
    const b = await vence();
    informe(a === -10 && b === 20, "La deuda vencida sigue en mora hasta pagarla", `vence en ${a} días; pagada la vieja, en ${b}`);
  }
  // 5. límite de crédito
  {
    const c = await cliente("Limite", 1000);
    const ids = [];
    for (let i = 0; i < 25; i++) {
      const v = await producto(`lim${i}`, { stock: 10 });
      ids.push(await pedido(E, [{ variant_id: v, quantity: 1 }], c));
    }
    const rs = await Promise.allSettled(ids.map((id) => confirmar(E, id)));
    const r = await una("select sum(amount) s from customer_transactions where customer_id=$1 and not is_deleted", [c]);
    informe(Number(r.s) === 1000, "25 ventas a crédito con límite $1000", `deuda final $${r.s}, ${oks(rs)} confirmadas`);
  }
  // 6. pedido web reenviado
  {
    await producto("web", { stock: 100 });
    const { id: k } = await una("insert into channel_keys (catalog_id, channel, name, key_prefix, key_hash) values ($1,'tienda','Web','p','h') returning id", [cat]);
    const envio = (ref) => servicio("select crear_pedido_externo($1,$2::jsonb) r", [k, JSON.stringify({ referencia: ref, cliente: { nombre: "Web" }, items: [{ sku: "V-web", cantidad: 1 }] })]);
    const rs = await Promise.allSettled(Array.from({ length: 20 }, () => envio("W-1")));
    const { n } = await una("select count(*)::int n from orders where external_ref='W-1'");
    informe(n === 1 && oks(rs) === 20, "El mismo pedido web enviado 20 veces a la vez", `${n} creado, ${oks(rs)}/20 respondidos bien ${mensajes(rs)}`);
    const t = Date.now();
    const r2 = await Promise.allSettled(Array.from({ length: 300 }, (_, i) => envio(`M-${i}`)));
    const u = await una("select count(*)::int n, count(distinct number)::int d from orders where catalog_id=$1", [cat]);
    informe(oks(r2) === 300 && u.n === u.d, "300 pedidos web de golpe", `${oks(r2)} entraron en ${Date.now() - t} ms, sin números repetidos ${mensajes(r2)}`);
  }
  // 7. cerrar caja mientras se cobra
  {
    let mal = 0, vueltas = 25;
    const c = await cliente("Caja");
    await como(E, "select abrir_caja($1,0)", [cat]).catch(() => {});
    for (let i = 0; i < vueltas; i++) {
      const { id: s } = await una("select id from cash_sessions where user_id=$1 and status='abierta'", [E]);
      const cobro = () => como(E, "select registrar_cobro($1,$2,null,$3::jsonb,null)", [cat, c, JSON.stringify([{ method: "efectivo", amount: 10 }])]);
      await Promise.allSettled([cobro(), cobro(), cobro(), como(E, "select cerrar_caja($1, 0, 'prueba de cierre')", [s]), cobro(), cobro(), cobro()]);
      const r = await una("select expected_cash e, efectivo_esperado(id) real from cash_sessions where id=$1", [s]);
      if (Number(r.e) !== Number(r.real)) mal++;
      await como(E, "select abrir_caja($1,0)", [cat]);
    }
    informe(mal === 0, "Cerrar la caja mientras entran cobros", `${mal} de ${vueltas} cierres descuadrados`);
  }
} finally {
  await db.cerrar();
}
console.log(fallas ? `\n${fallas} con problemas` : "\nTodo resistió");
process.exitCode = fallas ? 1 : 0;
