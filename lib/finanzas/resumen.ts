/**
 * Estadísticas a partir de un RESUMEN ya agregado en la base
 * (finanzas_resumen). Antes la base mandaba cada pedido y cada renglón y se
 * sumaba acá: con muchas sucursales eran cientos de miles de filas por
 * informe (10 s para un año). Ahora llegan solo totales.
 *
 * - `resumirDatos` arma el mismo resumen desde los datos crudos: es la
 *   referencia (los tests verifican que coincide con calcularEstadisticas) y
 *   lo usa el modo demo.
 * - `estadisticasDeResumen` / `kpisDeResumen` arman lo que muestra el panel.
 */
import { claveGrupo, etiquetaGrupo, gruposDelPeriodo, type Agrupacion } from "@/lib/finanzas/periodos";
import { AMBITO_GENERAL, CATEGORIAS_GASTO, type CategoriaGasto } from "@/lib/finanzas/constantes";
import { fechaLocal, type DatosFinanzas, type Estadisticas, type Kpis } from "@/lib/finanzas/estadisticas";

export type ResumenFinanzas = {
  catalogos: DatosFinanzas["catalogos"];
  ventas: { pedidos: number; ventas: number; costo: number; ventas_con_costo: number; unidades: number };
  ventas_dia: { fecha: string; ventas: number; costo: number }[];
  ventas_lugar: { catalog_id: string; pedidos: number; ventas: number; costo: number }[];
  ventas_canal: { channel: string; pedidos: number; ventas: number }[];
  ventas_condicion: { payment_terms: string; ventas: number }[];
  cobrado: number;
  cobros_dia: { fecha: string; total: number }[];
  cobros_lugar: { catalog_id: string; total: number }[];
  cobros_medio: { method: string; total: number }[];
  anulados: { cantidad: number; total: number };
  gastos: DatosFinanzas["gastos"];
  cajas: DatosFinanzas["cajas"];
  top_productos: { nombre: string; sku: string; unidades: number; facturado: number; margen: number | null }[];
  top_clientes: { nombre: string; pedidos: number; facturado: number }[];
  cancelados: { cantidad: number; total: number; detalle: { numero: number; catalog_id: string; total: number; motivo: string | null }[] };
  precios: {
    manuales: number; manual_descuento: number; manual_recargo: number;
    especiales: number; especial_descuento: number;
    bajo_costo: number; perdida: number;
  };
  deuda: { total: number; en_mora: number; clientes: number; clientes_mora: number };
  stock: { valor_costo: number; sin_stock: number };
};

const r2 = (n: number) => Math.round(n * 100) / 100;
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);
const N = Number;
/** Orden de los rankings: mayor facturado primero; empate → por clave. */
const porFacturado = <T extends { facturado: number; clave: string }>(a: T, b: T) =>
  b.facturado - a.facturado || (a.clave < b.clave ? -1 : a.clave > b.clave ? 1 : 0);

// ------------------------------------------------------------
// Referencia: resumen desde datos crudos (ya filtrados por lugar)
// ------------------------------------------------------------
export function resumirDatos(d: DatosFinanzas, desde: string, hasta: string): ResumenFinanzas {
  const enPeriodo = (ts: string | null) => {
    if (!ts) return false;
    const f = fechaLocal(ts);
    return f >= desde && f <= hasta;
  };
  const vendidos = d.pedidos.filter((p) => p.status !== "cancelado" && p.status !== "nuevo" && enPeriodo(p.confirmed_at));
  const ids = new Set(vendidos.map((p) => p.id));
  const items = d.items.filter((i) => ids.has(i.order_id));
  const costoPed = new Map<string, number>();
  for (const i of items) if (i.unit_cost != null) costoPed.set(i.order_id, (costoPed.get(i.order_id) ?? 0) + N(i.quantity) * N(i.unit_cost));

  const agrupar = <K extends string>(clave: (p: (typeof vendidos)[number]) => K) => {
    const m = new Map<K, { pedidos: number; ventas: number; costo: number }>();
    for (const p of vendidos) {
      const g = m.get(clave(p)) ?? { pedidos: 0, ventas: 0, costo: 0 };
      g.pedidos += 1;
      g.ventas += N(p.total);
      g.costo += costoPed.get(p.id) ?? 0;
      m.set(clave(p), g);
    }
    return [...m];
  };
  const sumarPor = <T,>(xs: T[], clave: (x: T) => string, valor: (x: T) => number) => {
    const m = new Map<string, number>();
    for (const x of xs) m.set(clave(x), (m.get(clave(x)) ?? 0) + valor(x));
    return [...m];
  };
  const validos = d.cobros.filter((c) => c.status === "valido");
  const anulados = d.cobros.filter((c) => c.status === "anulado");

  const prods = new Map<string, { clave: string; nombre: string; sku: string; unidades: number; facturado: number; costo: number; conCosto: boolean }>();
  for (const i of items) {
    const k = `${i.sku}|${i.product_name}|${i.variant_name}`.toLowerCase();
    const p = prods.get(k) ?? { clave: k, nombre: `${i.product_name} · ${i.variant_name}`, sku: i.sku, unidades: 0, facturado: 0, costo: 0, conCosto: true };
    p.unidades += N(i.quantity);
    p.facturado += N(i.line_total);
    if (i.unit_cost == null) p.conCosto = false;
    else p.costo += N(i.quantity) * N(i.unit_cost);
    prods.set(k, p);
  }
  const clis = new Map<string, { clave: string; nombre: string; pedidos: number; facturado: number }>();
  for (const p of vendidos) {
    const k = (p.cliente ?? "Consumidor final").trim().toLowerCase();
    const c = clis.get(k) ?? { clave: k, nombre: p.cliente ?? "Consumidor final", pedidos: 0, facturado: 0 };
    c.pedidos += 1;
    c.facturado += N(p.total);
    clis.set(k, c);
  }
  const cancelados = d.pedidos.filter((p) => p.status === "cancelado" && enPeriodo(p.cancelled_at));
  const manuales = items.filter((i) => i.price_source === "manual" && i.list_price != null);
  const especiales = items.filter((i) => i.price_source === "especial" && i.list_price != null);
  const bajo = items.filter((i) => i.unit_cost != null && N(i.unit_price) < N(i.unit_cost));

  return {
    catalogos: d.catalogos,
    ventas: {
      pedidos: vendidos.length,
      ventas: vendidos.reduce((t, p) => t + N(p.total), 0),
      costo: [...costoPed.values()].reduce((t, v) => t + v, 0),
      ventas_con_costo: items.filter((i) => i.unit_cost != null).reduce((t, i) => t + N(i.line_total), 0),
      unidades: items.reduce((t, i) => t + N(i.quantity), 0),
    },
    ventas_dia: agrupar((p) => fechaLocal(p.confirmed_at!)).map(([fecha, g]) => ({ fecha, ventas: g.ventas, costo: g.costo })),
    ventas_lugar: agrupar((p) => p.catalog_id).map(([catalog_id, g]) => ({ catalog_id, ...g })),
    ventas_canal: agrupar((p) => p.channel).map(([channel, g]) => ({ channel, pedidos: g.pedidos, ventas: g.ventas })),
    ventas_condicion: agrupar((p) => p.payment_terms).map(([payment_terms, g]) => ({ payment_terms, ventas: g.ventas })),
    cobrado: validos.reduce((t, c) => t + N(c.amount), 0),
    cobros_dia: sumarPor(validos, (c) => fechaLocal(c.created_at), (c) => N(c.amount)).map(([fecha, total]) => ({ fecha, total })),
    cobros_lugar: sumarPor(validos, (c) => c.catalog_id, (c) => N(c.amount)).map(([catalog_id, total]) => ({ catalog_id, total })),
    cobros_medio: sumarPor(validos, (c) => c.method, (c) => N(c.amount)).map(([method, total]) => ({ method, total })),
    anulados: { cantidad: new Set(anulados.map((c) => c.receipt_id)).size, total: anulados.reduce((t, c) => t + N(c.amount), 0) },
    gastos: d.gastos,
    cajas: d.cajas,
    top_productos: [...prods.values()].sort(porFacturado).slice(0, 10)
      .map((p) => ({ nombre: p.nombre, sku: p.sku, unidades: p.unidades, facturado: p.facturado, margen: p.conCosto ? p.facturado - p.costo : null })),
    top_clientes: [...clis.values()].sort(porFacturado).slice(0, 10).map(({ nombre, pedidos, facturado }) => ({ nombre, pedidos, facturado })),
    cancelados: {
      cantidad: cancelados.length,
      total: cancelados.reduce((t, p) => t + N(p.total), 0),
      detalle: cancelados.map((p) => ({ numero: p.number, catalog_id: p.catalog_id, total: N(p.total), motivo: p.cancel_reason })),
    },
    precios: {
      manuales: manuales.length,
      manual_descuento: manuales.reduce((t, i) => t + Math.max(0, N(i.list_price) - N(i.unit_price)) * N(i.quantity), 0),
      manual_recargo: manuales.reduce((t, i) => t + Math.max(0, N(i.unit_price) - N(i.list_price)) * N(i.quantity), 0),
      especiales: especiales.length,
      especial_descuento: especiales.reduce((t, i) => t + Math.max(0, N(i.list_price) - N(i.unit_price)) * N(i.quantity), 0),
      bajo_costo: bajo.length,
      perdida: bajo.reduce((t, i) => t + (N(i.unit_cost) - N(i.unit_price)) * N(i.quantity), 0),
    },
    deuda: {
      total: d.deuda.reduce((t, x) => t + N(x.total), 0),
      en_mora: d.deuda.reduce((t, x) => t + N(x.en_mora ?? 0), 0),
      clientes: d.deuda.reduce((t, x) => t + N(x.clientes), 0),
      clientes_mora: d.deuda.reduce((t, x) => t + N(x.clientes_mora), 0),
    },
    stock: {
      valor_costo: d.stock.reduce((t, x) => t + N(x.valor_costo), 0),
      sin_stock: d.stock.reduce((t, x) => t + N(x.sin_stock), 0),
    },
  };
}

// ------------------------------------------------------------
// Lo que muestra el panel
// ------------------------------------------------------------
export function kpisDeResumen(r: ResumenFinanzas): Kpis {
  const ventas = r2(N(r.ventas.ventas));
  const pedidos = N(r.ventas.pedidos);
  const costoVendido = r2(N(r.ventas.costo));
  const margenBruto = r2(ventas - costoVendido);
  const gastos = r2(r.gastos.reduce((t, g) => t + N(g.amount), 0));
  const comprasMercaderia = r2(r.gastos.filter((g) => g.category === "mercaderia").reduce((t, g) => t + N(g.amount), 0));
  const gastosOperativos = r2(gastos - comprasMercaderia);
  const cobrado = r2(N(r.cobrado));
  const resultado = r2(margenBruto - gastosOperativos);
  return {
    ventas,
    pedidos,
    ticketPromedio: pedidos ? r2(ventas / pedidos) : 0,
    unidades: r2(N(r.ventas.unidades)),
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
    coberturaCosto: ventas > 0 ? Math.min(100, Math.round((N(r.ventas.ventas_con_costo) / ventas) * 1000) / 10) : null,
  };
}

export function estadisticasDeResumen(
  r: ResumenFinanzas,
  opts: { desde: string; hasta: string; agrupacion: Agrupacion },
): Estadisticas {
  const { desde, hasta, agrupacion } = opts;
  const kpis = kpisDeResumen(r);
  const nombreLugar = new Map(r.catalogos.map((c) => [c.id, c.name]));

  const grupos = new Map(
    gruposDelPeriodo(desde, hasta, agrupacion).map((k) => [k, { ventas: 0, costo: 0, cobrado: 0, gastos: 0, gastosOp: 0 }]),
  );
  const sumar = (fecha: string, campo: "ventas" | "costo" | "cobrado" | "gastos" | "gastosOp", v: number) => {
    const g = grupos.get(claveGrupo(fecha, agrupacion));
    if (g) g[campo] += v;
  };
  for (const v of r.ventas_dia) {
    sumar(v.fecha, "ventas", N(v.ventas));
    sumar(v.fecha, "costo", N(v.costo));
  }
  for (const c of r.cobros_dia) sumar(c.fecha, "cobrado", N(c.total));
  for (const g of r.gastos) {
    sumar(g.expense_date, "gastos", N(g.amount));
    if (g.category !== "mercaderia") sumar(g.expense_date, "gastosOp", N(g.amount));
  }
  const serie = [...grupos].map(([clave, g]) => ({
    clave,
    etiqueta: etiquetaGrupo(clave, agrupacion),
    ventas: r2(g.ventas),
    cobrado: r2(g.cobrado),
    gastos: r2(g.gastos),
    resultado: r2(g.ventas - g.costo - g.gastosOp),
  }));

  const ventasLugar = new Map(r.ventas_lugar.map((v) => [v.catalog_id, v]));
  const cobrosLugar = new Map(r.cobros_lugar.map((c) => [c.catalog_id, N(c.total)]));
  const porLugar: Estadisticas["porLugar"] = r.catalogos
    .map((c) => {
      const v = ventasLugar.get(c.id);
      const ventas = N(v?.ventas ?? 0);
      const costo = N(v?.costo ?? 0);
      const gastosOp = r.gastos.filter((g) => g.catalog_id === c.id && g.category !== "mercaderia").reduce((t, g) => t + N(g.amount), 0);
      const gastosTot = r.gastos.filter((g) => g.catalog_id === c.id).reduce((t, g) => t + N(g.amount), 0);
      return {
        id: c.id,
        nombre: c.name,
        tipo: c.kind,
        ventas: r2(ventas),
        pedidos: N(v?.pedidos ?? 0),
        margenBruto: r2(ventas - costo),
        gastos: r2(gastosTot),
        resultado: r2(ventas - costo - gastosOp),
        cobrado: r2(cobrosLugar.get(c.id) ?? 0),
      };
    })
    .filter((l) => l.ventas || l.gastos || l.cobrado || l.pedidos);
  const generales = r.gastos.filter((g) => g.catalog_id == null);
  if (generales.length) {
    const tot = generales.reduce((t, g) => t + N(g.amount), 0);
    const op = generales.filter((g) => g.category !== "mercaderia").reduce((t, g) => t + N(g.amount), 0);
    porLugar.push({ id: AMBITO_GENERAL, nombre: "General de la empresa", tipo: "general", ventas: 0, pedidos: 0, margenBruto: 0, gastos: r2(tot), resultado: r2(-op), cobrado: 0 });
  }

  const porCat = new Map<CategoriaGasto, number>();
  for (const g of r.gastos) porCat.set(g.category, (porCat.get(g.category) ?? 0) + N(g.amount));
  const gastosPorCategoria = CATEGORIAS_GASTO.filter((c) => porCat.get(c))
    .map((categoria) => ({ categoria, total: r2(porCat.get(categoria)!), pct: pct(porCat.get(categoria)!, kpis.gastos) ?? 0 }))
    .sort((a, b) => b.total - a.total);

  const canales = r.ventas_canal
    .map((c) => ({ canal: c.channel, ventas: r2(N(c.ventas)), pedidos: N(c.pedidos) }))
    .sort((a, b) => b.ventas - a.ventas);
  const mediosCobro = r.cobros_medio
    .map((m) => ({ medio: m.method, total: r2(N(m.total)), pct: pct(N(m.total), kpis.cobrado) ?? 0 }))
    .sort((a, b) => b.total - a.total);
  const cond = new Map(r.ventas_condicion.map((c) => [c.payment_terms, N(c.ventas)]));
  const conDif = r.cajas.filter((c) => c.difference != null && N(c.difference) !== 0);

  return {
    kpis,
    serie,
    porLugar,
    gastosPorCategoria,
    gastosDetalle: r.gastos,
    topProductos: r.top_productos.map((p) => ({
      nombre: p.nombre, sku: p.sku, unidades: r2(N(p.unidades)), facturado: r2(N(p.facturado)), margen: p.margen == null ? null : r2(N(p.margen)),
    })),
    topClientes: r.top_clientes.map((c) => ({ nombre: c.nombre, pedidos: N(c.pedidos), facturado: r2(N(c.facturado)) })),
    canales,
    mediosCobro,
    condiciones: { contado: r2(cond.get("contado") ?? 0), cuentaCorriente: r2(cond.get("cuenta_corriente") ?? 0) },
    transparencia: {
      cancelados: {
        cantidad: N(r.cancelados.cantidad),
        total: r2(N(r.cancelados.total)),
        detalle: r.cancelados.detalle.map((p) => ({ numero: N(p.numero), lugar: nombreLugar.get(p.catalog_id) ?? "", total: N(p.total), motivo: p.motivo })),
      },
      preciosCambiados: { renglones: N(r.precios.manuales), descuento: r2(N(r.precios.manual_descuento)), recargo: r2(N(r.precios.manual_recargo)) },
      bajoCosto: { renglones: N(r.precios.bajo_costo), perdida: r2(N(r.precios.perdida)) },
      especiales: { renglones: N(r.precios.especiales), descuento: r2(N(r.precios.especial_descuento)) },
      cajas: {
        cerradas: r.cajas.length,
        conDiferencia: conDif.length,
        faltante: r2(-conDif.filter((c) => N(c.difference) < 0).reduce((t, c) => t + N(c.difference), 0)),
        sobrante: r2(conDif.filter((c) => N(c.difference) > 0).reduce((t, c) => t + N(c.difference), 0)),
        detalle: conDif.map((c) => ({ usuario: c.usuario ?? "—", lugar: nombreLugar.get(c.catalog_id) ?? "", diferencia: N(c.difference), fecha: fechaLocal(c.closed_at) })),
      },
      recibosAnulados: { cantidad: N(r.anulados.cantidad), total: r2(N(r.anulados.total)) },
    },
    foto: {
      deuda: r2(N(r.deuda.total)),
      deudaMora: r2(N(r.deuda.en_mora)),
      clientesDeuda: N(r.deuda.clientes),
      clientesMora: N(r.deuda.clientes_mora),
      stockCosto: r2(N(r.stock.valor_costo)),
      sinStock: N(r.stock.sin_stock),
    },
  };
}
