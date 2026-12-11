/**
 * Cálculo de estadísticas e informes a partir de lo que devuelve
 * finanzas_datos (base real) o su versión del demo. Funciones puras: las usan
 * el panel, el imprimible y el Excel, y tienen tests.
 *
 * Definiciones (las mismas que se muestran en pantalla):
 * - Ventas: total de los pedidos confirmados en el período (no cancelados).
 * - Costo de lo vendido: cantidad × costo de cada renglón (si tiene costo cargado).
 * - Margen bruto: ventas − costo de lo vendido.
 * - Gastos operativos: gastos del período SIN "compra de mercadería" (la
 *   mercadería ya entra como costo de lo vendido; sumarla sería contarla 2 veces).
 * - Resultado: margen bruto − gastos operativos.
 * - Cobrado: recibos válidos del período (por medio de pago).
 * - Flujo de caja: cobrado − todos los gastos (incluida mercadería).
 */
import { claveGrupo, etiquetaGrupo, gruposDelPeriodo, type Agrupacion } from "@/lib/finanzas/periodos";
import { AMBITO_GENERAL, CATEGORIAS_GASTO, type CategoriaGasto } from "@/lib/finanzas/constantes";

// ------------------------------------------------------------
// Datos de entrada (forma de finanzas_datos)
// ------------------------------------------------------------
export type DatosFinanzas = {
  catalogos: { id: string; name: string; slug: string; kind: "ecommerce" | "sucursal" }[];
  pedidos: {
    id: string; catalog_id: string; number: number; status: string; channel: string;
    payment_terms: string; total: number; customer_id: string | null; cliente: string | null;
    confirmed_at: string | null; cancelled_at: string | null; cancel_reason: string | null;
  }[];
  items: {
    order_id: string; catalog_id: string; variant_id: string; product_name: string; variant_name: string;
    sku: string; quantity: number; unit_price: number; list_price: number | null; unit_cost: number | null;
    price_source: string; price_reason: string | null; line_total: number;
  }[];
  cobros: {
    receipt_id: string; catalog_id: string; number: number; status: string; order_id: string | null;
    customer_id: string | null; method: string; amount: number; created_at: string;
  }[];
  gastos: {
    id: string; catalog_id: string | null; category: CategoriaGasto; description: string; amount: number;
    expense_date: string; payment_method: string | null; supplier_name: string | null; is_recurring: boolean;
  }[];
  cajas: { id: string; catalog_id: string; usuario: string | null; difference: number | null; closed_at: string }[];
  deuda: { catalog_id: string; total: number; en_mora: number | null; clientes: number; clientes_mora: number }[];
  stock: { catalog_id: string; valor_costo: number; unidades: number; sin_stock: number }[];
};

export type Kpis = {
  ventas: number;
  pedidos: number;
  ticketPromedio: number;
  unidades: number;
  costoVendido: number;
  margenBruto: number;
  margenBrutoPct: number | null;
  gastos: number;
  gastosOperativos: number;
  comprasMercaderia: number;
  resultado: number;
  resultadoPct: number | null;
  cobrado: number;
  flujoCaja: number;
  /** % de lo vendido que tiene costo cargado (si es bajo, el margen es estimado). */
  coberturaCosto: number | null;
};

export type Estadisticas = {
  kpis: Kpis;
  serie: { clave: string; etiqueta: string; ventas: number; cobrado: number; gastos: number; resultado: number }[];
  porLugar: {
    id: string; nombre: string; tipo: "ecommerce" | "sucursal" | "general";
    ventas: number; pedidos: number; margenBruto: number; gastos: number; resultado: number; cobrado: number;
  }[];
  gastosPorCategoria: { categoria: CategoriaGasto; total: number; pct: number }[];
  gastosDetalle: DatosFinanzas["gastos"];
  topProductos: { nombre: string; sku: string; unidades: number; facturado: number; margen: number | null }[];
  topClientes: { nombre: string; pedidos: number; facturado: number }[];
  canales: { canal: string; ventas: number; pedidos: number }[];
  mediosCobro: { medio: string; total: number; pct: number }[];
  condiciones: { contado: number; cuentaCorriente: number };
  transparencia: {
    cancelados: { cantidad: number; total: number; detalle: { numero: number; lugar: string; total: number; motivo: string | null }[] };
    preciosCambiados: { renglones: number; descuento: number; recargo: number };
    bajoCosto: { renglones: number; perdida: number };
    especiales: { renglones: number; descuento: number };
    cajas: { cerradas: number; conDiferencia: number; faltante: number; sobrante: number;
      detalle: { usuario: string; lugar: string; diferencia: number; fecha: string }[] };
    recibosAnulados: { cantidad: number; total: number };
  };
  foto: { deuda: number; deudaMora: number; clientesDeuda: number; clientesMora: number; stockCosto: number; sinStock: number };
};

const r2 = (n: number) => Math.round(n * 100) / 100;
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);
const TZ = "America/Argentina/Cordoba";
export const fechaLocal = (ts: string) => new Date(ts).toLocaleDateString("en-CA", { timeZone: TZ });

/** Filtra los datos a un lugar: id de tienda/sucursal, o "general" (solo gastos de la empresa). */
export function filtrarDatos(d: DatosFinanzas, lugar: string | null): DatosFinanzas {
  if (!lugar) return d;
  const delLugar = <T extends { catalog_id: string | null }>(xs: T[]) =>
    xs.filter((x) => (lugar === AMBITO_GENERAL ? x.catalog_id == null : x.catalog_id === lugar));
  return {
    ...d,
    pedidos: delLugar(d.pedidos),
    items: delLugar(d.items),
    cobros: delLugar(d.cobros),
    gastos: delLugar(d.gastos),
    cajas: delLugar(d.cajas),
    deuda: delLugar(d.deuda),
    stock: delLugar(d.stock),
  };
}

function kpisDe(d: DatosFinanzas, desde: string, hasta: string) {
  const enPeriodo = (ts: string | null) => {
    if (!ts) return false;
    const f = fechaLocal(ts);
    return f >= desde && f <= hasta;
  };
  const vendidos = d.pedidos.filter((p) => p.status !== "cancelado" && p.status !== "nuevo" && enPeriodo(p.confirmed_at));
  const idsVendidos = new Set(vendidos.map((p) => p.id));
  const items = d.items.filter((i) => idsVendidos.has(i.order_id));
  const ventas = r2(vendidos.reduce((t, p) => t + Number(p.total), 0));
  const conCosto = items.filter((i) => i.unit_cost != null);
  const costoVendido = r2(conCosto.reduce((t, i) => t + Number(i.quantity) * Number(i.unit_cost), 0));
  const ventasConCosto = conCosto.reduce((t, i) => t + Number(i.line_total), 0);
  const margenBruto = r2(ventas - costoVendido);
  const gastos = r2(d.gastos.reduce((t, g) => t + Number(g.amount), 0));
  const comprasMercaderia = r2(d.gastos.filter((g) => g.category === "mercaderia").reduce((t, g) => t + Number(g.amount), 0));
  const gastosOperativos = r2(gastos - comprasMercaderia);
  const cobrado = r2(d.cobros.filter((c) => c.status === "valido").reduce((t, c) => t + Number(c.amount), 0));
  const resultado = r2(margenBruto - gastosOperativos);
  const kpis: Kpis = {
    ventas,
    pedidos: vendidos.length,
    ticketPromedio: vendidos.length ? r2(ventas / vendidos.length) : 0,
    unidades: r2(items.reduce((t, i) => t + Number(i.quantity), 0)),
    costoVendido,
    margenBruto,
    margenBrutoPct: pct(margenBruto, ventas),
    gastos,
    gastosOperativos,
    comprasMercaderia,
    resultado,
    resultadoPct: pct(resultado, ventas),
    cobrado,
    flujoCaja: r2(cobrado - gastos),
    coberturaCosto: ventas > 0 ? Math.min(100, Math.round((ventasConCosto / ventas) * 1000) / 10) : null,
  };
  return { kpis, vendidos, items, enPeriodo };
}

export function calcularEstadisticas(
  d: DatosFinanzas,
  opts: { desde: string; hasta: string; agrupacion: Agrupacion },
): Estadisticas {
  const { desde, hasta, agrupacion } = opts;
  const { kpis, vendidos, items, enPeriodo } = kpisDe(d, desde, hasta);
  const nombreLugar = new Map(d.catalogos.map((c) => [c.id, c.name]));
  const costoPorPedido = new Map<string, number>();
  for (const i of items) {
    if (i.unit_cost == null) continue;
    costoPorPedido.set(i.order_id, (costoPorPedido.get(i.order_id) ?? 0) + Number(i.quantity) * Number(i.unit_cost));
  }

  // --- serie por día / semana / mes
  const grupos = new Map(
    gruposDelPeriodo(desde, hasta, agrupacion).map((k) => [k, { ventas: 0, costo: 0, cobrado: 0, gastos: 0, gastosOp: 0 }]),
  );
  const sumar = (fecha: string, campo: "ventas" | "costo" | "cobrado" | "gastos" | "gastosOp", v: number) => {
    const g = grupos.get(claveGrupo(fecha, agrupacion));
    if (g) g[campo] += v;
  };
  for (const p of vendidos) {
    const f = fechaLocal(p.confirmed_at!);
    sumar(f, "ventas", Number(p.total));
    sumar(f, "costo", costoPorPedido.get(p.id) ?? 0);
  }
  for (const c of d.cobros) if (c.status === "valido") sumar(fechaLocal(c.created_at), "cobrado", Number(c.amount));
  for (const g of d.gastos) {
    sumar(g.expense_date, "gastos", Number(g.amount));
    if (g.category !== "mercaderia") sumar(g.expense_date, "gastosOp", Number(g.amount));
  }
  const serie = [...grupos].map(([clave, g]) => ({
    clave,
    etiqueta: etiquetaGrupo(clave, agrupacion),
    ventas: r2(g.ventas),
    cobrado: r2(g.cobrado),
    gastos: r2(g.gastos),
    resultado: r2(g.ventas - g.costo - g.gastosOp),
  }));

  // --- por tienda / sucursal (+ gastos generales de la empresa)
  const porLugar: Estadisticas["porLugar"] = d.catalogos
    .map((c) => {
      const ps = vendidos.filter((p) => p.catalog_id === c.id);
      const ventas = ps.reduce((t, p) => t + Number(p.total), 0);
      const costo = ps.reduce((t, p) => t + (costoPorPedido.get(p.id) ?? 0), 0);
      const gastosOp = d.gastos.filter((g) => g.catalog_id === c.id && g.category !== "mercaderia").reduce((t, g) => t + Number(g.amount), 0);
      const gastosTot = d.gastos.filter((g) => g.catalog_id === c.id).reduce((t, g) => t + Number(g.amount), 0);
      return {
        id: c.id,
        nombre: c.name,
        tipo: c.kind,
        ventas: r2(ventas),
        pedidos: ps.length,
        margenBruto: r2(ventas - costo),
        gastos: r2(gastosTot),
        resultado: r2(ventas - costo - gastosOp),
        cobrado: r2(d.cobros.filter((x) => x.catalog_id === c.id && x.status === "valido").reduce((t, x) => t + Number(x.amount), 0)),
      };
    })
    .filter((l) => l.ventas || l.gastos || l.cobrado || l.pedidos);
  const generales = d.gastos.filter((g) => g.catalog_id == null);
  if (generales.length) {
    const tot = generales.reduce((t, g) => t + Number(g.amount), 0);
    const op = generales.filter((g) => g.category !== "mercaderia").reduce((t, g) => t + Number(g.amount), 0);
    porLugar.push({ id: AMBITO_GENERAL, nombre: "General de la empresa", tipo: "general", ventas: 0, pedidos: 0, margenBruto: 0, gastos: r2(tot), resultado: r2(-op), cobrado: 0 });
  }

  // --- gastos por categoría
  const porCat = new Map<CategoriaGasto, number>();
  for (const g of d.gastos) porCat.set(g.category, (porCat.get(g.category) ?? 0) + Number(g.amount));
  const gastosPorCategoria = CATEGORIAS_GASTO.filter((c) => porCat.get(c))
    .map((categoria) => ({ categoria, total: r2(porCat.get(categoria)!), pct: pct(porCat.get(categoria)!, kpis.gastos) ?? 0 }))
    .sort((a, b) => b.total - a.total);

  // --- productos y clientes
  const prods = new Map<string, { nombre: string; sku: string; unidades: number; facturado: number; costo: number; conCosto: boolean }>();
  // Por SKU + nombre: la misma presentación en distintas tiendas suma en una sola fila.
  for (const i of items) {
    const k = `${i.sku}|${i.product_name}|${i.variant_name}`.toLowerCase();
    const p = prods.get(k) ?? { nombre: `${i.product_name} · ${i.variant_name}`, sku: i.sku, unidades: 0, facturado: 0, costo: 0, conCosto: true };
    p.unidades += Number(i.quantity);
    p.facturado += Number(i.line_total);
    if (i.unit_cost == null) p.conCosto = false;
    else p.costo += Number(i.quantity) * Number(i.unit_cost);
    prods.set(k, p);
  }
  const topProductos = [...prods.values()]
    .sort((a, b) => b.facturado - a.facturado)
    .slice(0, 10)
    .map((p) => ({ nombre: p.nombre, sku: p.sku, unidades: r2(p.unidades), facturado: r2(p.facturado), margen: p.conCosto ? r2(p.facturado - p.costo) : null }));

  const clis = new Map<string, { nombre: string; pedidos: number; facturado: number }>();
  // Por nombre: el mismo cliente cargado en dos tiendas suma en una sola fila.
  for (const p of vendidos) {
    const k = (p.cliente ?? "Consumidor final").trim().toLowerCase();
    const c = clis.get(k) ?? { nombre: p.cliente ?? "Consumidor final", pedidos: 0, facturado: 0 };
    c.pedidos += 1;
    c.facturado += Number(p.total);
    clis.set(k, c);
  }
  const topClientes = [...clis.values()].sort((a, b) => b.facturado - a.facturado).slice(0, 10).map((c) => ({ ...c, facturado: r2(c.facturado) }));

  // --- canales, medios, condición de pago
  const can = new Map<string, { ventas: number; pedidos: number }>();
  for (const p of vendidos) {
    const c = can.get(p.channel) ?? { ventas: 0, pedidos: 0 };
    c.ventas += Number(p.total);
    c.pedidos += 1;
    can.set(p.channel, c);
  }
  const canales = [...can].map(([canal, c]) => ({ canal, ventas: r2(c.ventas), pedidos: c.pedidos })).sort((a, b) => b.ventas - a.ventas);
  const med = new Map<string, number>();
  for (const c of d.cobros) if (c.status === "valido") med.set(c.method, (med.get(c.method) ?? 0) + Number(c.amount));
  const mediosCobro = [...med].map(([medio, total]) => ({ medio, total: r2(total), pct: pct(total, kpis.cobrado) ?? 0 })).sort((a, b) => b.total - a.total);
  const condiciones = {
    contado: r2(vendidos.filter((p) => p.payment_terms === "contado").reduce((t, p) => t + Number(p.total), 0)),
    cuentaCorriente: r2(vendidos.filter((p) => p.payment_terms === "cuenta_corriente").reduce((t, p) => t + Number(p.total), 0)),
  };

  // --- transparencia
  const cancelados = d.pedidos.filter((p) => p.status === "cancelado" && enPeriodo(p.cancelled_at));
  const manuales = items.filter((i) => i.price_source === "manual" && i.list_price != null);
  const especiales = items.filter((i) => i.price_source === "especial" && i.list_price != null);
  const bajo = items.filter((i) => i.unit_cost != null && Number(i.unit_price) < Number(i.unit_cost));
  const cajas = d.cajas;
  const conDif = cajas.filter((c) => c.difference != null && Number(c.difference) !== 0);
  const anulados = new Map<string, number>();
  for (const c of d.cobros) if (c.status === "anulado") anulados.set(c.receipt_id, (anulados.get(c.receipt_id) ?? 0) + Number(c.amount));

  const transparencia: Estadisticas["transparencia"] = {
    cancelados: {
      cantidad: cancelados.length,
      total: r2(cancelados.reduce((t, p) => t + Number(p.total), 0)),
      detalle: cancelados.map((p) => ({ numero: p.number, lugar: nombreLugar.get(p.catalog_id) ?? "", total: Number(p.total), motivo: p.cancel_reason })),
    },
    preciosCambiados: {
      renglones: manuales.length,
      descuento: r2(manuales.reduce((t, i) => t + Math.max(0, Number(i.list_price) - Number(i.unit_price)) * Number(i.quantity), 0)),
      recargo: r2(manuales.reduce((t, i) => t + Math.max(0, Number(i.unit_price) - Number(i.list_price)) * Number(i.quantity), 0)),
    },
    bajoCosto: {
      renglones: bajo.length,
      perdida: r2(bajo.reduce((t, i) => t + (Number(i.unit_cost) - Number(i.unit_price)) * Number(i.quantity), 0)),
    },
    especiales: {
      renglones: especiales.length,
      descuento: r2(especiales.reduce((t, i) => t + Math.max(0, Number(i.list_price) - Number(i.unit_price)) * Number(i.quantity), 0)),
    },
    cajas: {
      cerradas: cajas.length,
      conDiferencia: conDif.length,
      faltante: r2(-conDif.filter((c) => Number(c.difference) < 0).reduce((t, c) => t + Number(c.difference), 0)),
      sobrante: r2(conDif.filter((c) => Number(c.difference) > 0).reduce((t, c) => t + Number(c.difference), 0)),
      detalle: conDif.map((c) => ({ usuario: c.usuario ?? "—", lugar: nombreLugar.get(c.catalog_id) ?? "", diferencia: Number(c.difference), fecha: fechaLocal(c.closed_at) })),
    },
    recibosAnulados: { cantidad: anulados.size, total: r2([...anulados.values()].reduce((t, v) => t + v, 0)) },
  };

  const foto = {
    deuda: r2(d.deuda.reduce((t, x) => t + Number(x.total), 0)),
    deudaMora: r2(d.deuda.reduce((t, x) => t + Number(x.en_mora ?? 0), 0)),
    clientesDeuda: d.deuda.reduce((t, x) => t + Number(x.clientes), 0),
    clientesMora: d.deuda.reduce((t, x) => t + Number(x.clientes_mora), 0),
    stockCosto: r2(d.stock.reduce((t, x) => t + Number(x.valor_costo), 0)),
    sinStock: d.stock.reduce((t, x) => t + Number(x.sin_stock), 0),
  };

  return {
    kpis, serie, porLugar, gastosPorCategoria, gastosDetalle: d.gastos, topProductos, topClientes,
    canales, mediosCobro, condiciones, transparencia, foto,
  };
}

/** Solo los indicadores (para comparar con el período anterior). */
export function calcularKpis(d: DatosFinanzas, desde: string, hasta: string): Kpis {
  return kpisDe(d, desde, hasta).kpis;
}

/** Variación % contra el período anterior (null si no hay base para comparar). */
export function variacion(actual: number, anterior: number): number | null {
  if (!anterior) return null;
  return Math.round(((actual - anterior) / Math.abs(anterior)) * 1000) / 10;
}
