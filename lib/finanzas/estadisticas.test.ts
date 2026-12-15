import { describe, it, expect } from "vitest";
import { calcularEstadisticas, calcularKpis, filtrarDatos, variacion, type DatosFinanzas } from "@/lib/finanzas/estadisticas";
import { resolverPeriodo, gruposDelPeriodo } from "@/lib/finanzas/periodos";

const A = "cat-a";
const B = "cat-b";
// mediodía en Argentina (15:00 UTC) para no cruzar de día por la zona horaria
const ts = (d: string) => `${d}T15:00:00.000Z`;

function datos(): DatosFinanzas {
  return {
    catalogos: [
      { id: A, name: "Aromas", slug: "aromas", kind: "ecommerce" },
      { id: B, name: "Sucursal Centro", slug: "centro", kind: "sucursal" },
    ],
    pedidos: [
      { id: "p1", catalog_id: A, number: 1, status: "entregado", channel: "panel", payment_terms: "contado", total: 1000, customer_id: "c1", cliente: "Trébol", confirmed_at: ts("2026-12-01"), cancelled_at: null, cancel_reason: null },
      { id: "p2", catalog_id: B, number: 1, status: "confirmado", channel: "tienda", payment_terms: "cuenta_corriente", total: 500, customer_id: null, cliente: "Juana", confirmed_at: ts("2026-12-02"), cancelled_at: null, cancel_reason: null },
      { id: "p3", catalog_id: A, number: 2, status: "cancelado", channel: "panel", payment_terms: "contado", total: 300, customer_id: null, cliente: null, confirmed_at: ts("2026-12-02"), cancelled_at: ts("2026-12-03"), cancel_reason: "duplicado" },
    ],
    items: [
      { order_id: "p1", catalog_id: A, variant_id: "v1", product_name: "Lavandina", variant_name: "1 L", sku: "LAV", quantity: 10, unit_price: 100, list_price: 120, unit_cost: 60, price_source: "manual", price_reason: "volumen", line_total: 1000 },
      { order_id: "p2", catalog_id: B, variant_id: "v2", product_name: "Detergente", variant_name: "750", sku: "DET", quantity: 5, unit_price: 100, list_price: 100, unit_cost: 110, price_source: "lista", price_reason: null, line_total: 500 },
      { order_id: "p3", catalog_id: A, variant_id: "v1", product_name: "Lavandina", variant_name: "1 L", sku: "LAV", quantity: 3, unit_price: 100, list_price: 100, unit_cost: 60, price_source: "lista", price_reason: null, line_total: 300 },
    ],
    cobros: [
      { receipt_id: "r1", catalog_id: A, number: 1, status: "valido", order_id: "p1", customer_id: "c1", method: "efectivo", amount: 600, created_at: ts("2026-12-01") },
      { receipt_id: "r1", catalog_id: A, number: 1, status: "valido", order_id: "p1", customer_id: "c1", method: "transferencia", amount: 400, created_at: ts("2026-12-01") },
      { receipt_id: "r2", catalog_id: A, number: 2, status: "anulado", order_id: null, customer_id: "c1", method: "efectivo", amount: 50, created_at: ts("2026-12-02") },
    ],
    gastos: [
      { id: "g1", catalog_id: null, category: "sueldos", description: "Sueldo", amount: 200, expense_date: "2026-12-01", payment_method: "transferencia", supplier_name: null, is_recurring: true },
      { id: "g2", catalog_id: B, category: "alquiler", description: "Alquiler Centro", amount: 100, expense_date: "2026-12-02", payment_method: "transferencia", supplier_name: null, is_recurring: true },
      { id: "g3", catalog_id: A, category: "mercaderia", description: "Compra", amount: 400, expense_date: "2026-12-02", payment_method: "efectivo", supplier_name: "Químicos", is_recurring: false },
    ],
    cajas: [{ id: "s1", catalog_id: A, usuario: "Lucía", difference: -50, closed_at: ts("2026-12-01") }],
    deuda: [{ catalog_id: A, total: 900, en_mora: 300, clientes: 2, clientes_mora: 1 }],
    stock: [{ catalog_id: A, valor_costo: 5000, unidades: 80, sin_stock: 1 }],
  };
}

const OPTS = { desde: "2026-12-01", hasta: "2026-12-07", agrupacion: "dia" as const };

describe("estadísticas de finanzas", () => {
  it("ventas, costo, margen, gastos y resultado con las definiciones del panel", () => {
    const k = calcularEstadisticas(datos(), OPTS).kpis;
    expect(k.ventas).toBe(1500); // p3 cancelado no cuenta
    expect(k.pedidos).toBe(2);
    expect(k.ticketPromedio).toBe(750);
    expect(k.costoVendido).toBe(600 + 550);
    expect(k.margenBruto).toBe(350);
    expect(k.gastos).toBe(700);
    expect(k.comprasMercaderia).toBe(400);
    expect(k.gastosOperativos).toBe(300); // la mercadería no se cuenta 2 veces
    expect(k.resultado).toBe(50);
    expect(k.cobrado).toBe(1000); // el recibo anulado no suma
    expect(k.flujoCaja).toBe(300);
    expect(k.coberturaCosto).toBe(100);
  });

  it("serie por día sin huecos", () => {
    const e = calcularEstadisticas(datos(), OPTS);
    expect(e.serie).toHaveLength(7);
    expect(e.serie[0]).toMatchObject({ ventas: 1000, cobrado: 1000, gastos: 200 });
    expect(e.serie[1]).toMatchObject({ ventas: 500, gastos: 500 });
  });

  it("resultado por tienda/sucursal y gastos generales aparte", () => {
    const e = calcularEstadisticas(datos(), OPTS);
    const a = e.porLugar.find((l) => l.id === A)!;
    const b = e.porLugar.find((l) => l.id === B)!;
    const g = e.porLugar.find((l) => l.id === "general")!;
    expect(a).toMatchObject({ ventas: 1000, margenBruto: 400, gastos: 400, resultado: 400 });
    expect(b).toMatchObject({ ventas: 500, margenBruto: -50, gastos: 100, resultado: -150 });
    expect(g).toMatchObject({ gastos: 200, resultado: -200 });
    // la suma de los lugares da el resultado total
    expect(e.porLugar.reduce((t, l) => t + l.resultado, 0)).toBe(e.kpis.resultado);
  });

  it("transparencia: cancelados, precios cambiados, bajo costo, cajas y recibos anulados", () => {
    const t = calcularEstadisticas(datos(), OPTS).transparencia;
    expect(t.cancelados).toMatchObject({ cantidad: 1, total: 300 });
    expect(t.preciosCambiados).toMatchObject({ renglones: 1, descuento: 200, recargo: 0 });
    expect(t.bajoCosto).toMatchObject({ renglones: 1, perdida: 50 });
    expect(t.cajas).toMatchObject({ cerradas: 1, conDiferencia: 1, faltante: 50, sobrante: 0 });
    expect(t.recibosAnulados).toMatchObject({ cantidad: 1, total: 50 });
  });

  it("rankings, canales y medios de cobro", () => {
    const e = calcularEstadisticas(datos(), OPTS);
    expect(e.topProductos[0]).toMatchObject({ sku: "LAV", unidades: 10, facturado: 1000, margen: 400 });
    expect(e.topClientes[0]).toMatchObject({ nombre: "Trébol", facturado: 1000 });
    expect(e.canales.map((c) => c.canal)).toEqual(["panel", "tienda"]);
    expect(e.mediosCobro[0]).toMatchObject({ medio: "efectivo", total: 600, pct: 60 });
    expect(e.condiciones).toEqual({ contado: 1000, cuentaCorriente: 500 });
    expect(e.gastosPorCategoria[0].categoria).toBe("mercaderia");
  });

  it("filtrar por lugar y solo gastos generales", () => {
    const soloB = calcularKpis(filtrarDatos(datos(), B), OPTS.desde, OPTS.hasta);
    expect(soloB).toMatchObject({ ventas: 500, gastos: 100 });
    const general = calcularKpis(filtrarDatos(datos(), "general"), OPTS.desde, OPTS.hasta);
    expect(general).toMatchObject({ ventas: 0, gastos: 200, resultado: -200 });
  });

  it("variación contra el período anterior", () => {
    expect(variacion(150, 100)).toBe(50);
    expect(variacion(50, 100)).toBe(-50);
    expect(variacion(10, 0)).toBeNull();
  });
});

describe("períodos", () => {
  const HOY = "2026-12-10"; // jueves
  it("este mes / mes anterior / semana con su período de comparación", () => {
    expect(resolverPeriodo({ p: "mes" }, HOY)).toMatchObject({ desde: "2026-12-01", hasta: HOY, agrupacion: "dia", anterior: { desde: "2026-11-01", hasta: "2026-11-10" } });
    expect(resolverPeriodo({ p: "mes_anterior" }, HOY)).toMatchObject({ desde: "2026-11-01", hasta: "2026-11-30", anterior: { desde: "2026-10-01", hasta: "2026-10-31" } });
    expect(resolverPeriodo({ p: "mes" }, "2026-03-31")).toMatchObject({ anterior: { desde: "2026-02-01", hasta: "2026-02-28" } });
    expect(resolverPeriodo({ p: "semana" }, HOY)).toMatchObject({ desde: "2026-12-07", hasta: HOY, anterior: { desde: "2026-11-30", hasta: "2026-12-03" } });
    expect(resolverPeriodo({ p: "anio" }, HOY)).toMatchObject({ desde: "2026-01-01", agrupacion: "mes" });
  });
  it("personalizado: ordena las fechas y respeta la agrupación pedida", () => {
    expect(resolverPeriodo({ p: "personalizado", desde: "2026-12-05", hasta: "2026-11-01", ag: "semana" }, HOY))
      .toMatchObject({ desde: "2026-11-01", hasta: "2026-12-05", agrupacion: "semana" });
  });
  it("grupos semanales empiezan en lunes y mensuales cubren el año", () => {
    expect(gruposDelPeriodo("2026-12-03", "2026-12-17", "semana")).toEqual(["2026-11-30", "2026-12-07", "2026-12-14"]);
    expect(gruposDelPeriodo("2026-01-01", "2026-12-10", "mes")).toHaveLength(12);
  });
});

describe("resumen agregado (finanzas_resumen)", () => {
  it("da exactamente lo mismo que el cálculo completo, en cada lugar y agrupación", async () => {
    const { resumirDatos, estadisticasDeResumen, kpisDeResumen } = await import("@/lib/finanzas/resumen");
    for (const lugar of [null, A, B, "general"]) {
      for (const agrupacion of ["dia", "semana", "mes"] as const) {
        const o = { ...OPTS, agrupacion };
        const crudo = filtrarDatos(datos(), lugar);
        const resumen = resumirDatos(crudo, o.desde, o.hasta);
        expect(estadisticasDeResumen(resumen, o)).toEqual(calcularEstadisticas(crudo, o));
        expect(kpisDeResumen(resumen)).toEqual(calcularKpis(crudo, o.desde, o.hasta));
      }
    }
  });
});
