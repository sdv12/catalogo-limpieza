import { type NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { accesoFinanzas } from "@/lib/finanzas/acceso";
import { armarInforme } from "@/lib/finanzas/informe";
import { ETIQUETA_CATEGORIA_GASTO, ETIQUETA_MEDIO_PAGO_GASTO, type MedioPagoGasto } from "@/lib/finanzas/constantes";
import { ETIQUETA_CANAL, ETIQUETA_METODO_PAGO, type CanalPedido, type MetodoPago } from "@/lib/ventas";
import { variacion } from "@/lib/finanzas/estadisticas";

/** Informe de estadísticas en Excel (una hoja por sección), para el contador. */
export async function GET(req: NextRequest) {
  const acceso = await accesoFinanzas();
  if (!acceso.tiene) return new NextResponse(null, { status: 404 });

  const sp = Object.fromEntries(req.nextUrl.searchParams);
  const { periodo, lugares, lugarEtiqueta, estadisticas: e, anterior: a } = await armarInforme(sp);
  const k = e.kpis;
  const nombreLugar = new Map(lugares.map((l) => [l.id, l.name]));
  const wb = XLSX.utils.book_new();
  const hoja = (nombre: string, filas: (string | number | null)[][], anchos: number[]) => {
    const ws = XLSX.utils.aoa_to_sheet(filas);
    ws["!cols"] = anchos.map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(wb, ws, nombre);
  };

  const fila = (n: string, v: number, ant: number | undefined) => [n, v, ant ?? null, ant == null ? null : variacion(v, ant)];
  hoja(
    "Resumen",
    [
      ["Informe de estadísticas"],
      ["Período", `${periodo.desde} a ${periodo.hasta}`],
      ["Alcance", lugarEtiqueta],
      ["Comparado con", `${periodo.anterior.desde} a ${periodo.anterior.hasta}`],
      [],
      ["Indicador", "Período", "Período anterior", "Variación %"],
      fila("Ventas", k.ventas, a?.ventas),
      fila("Pedidos", k.pedidos, a?.pedidos),
      fila("Ticket promedio", k.ticketPromedio, a?.ticketPromedio),
      fila("Unidades vendidas", k.unidades, a?.unidades),
      fila("Costo de lo vendido", k.costoVendido, a?.costoVendido),
      fila("Margen bruto", k.margenBruto, a?.margenBruto),
      fila("Gastos (todos)", k.gastos, a?.gastos),
      fila("Gastos operativos", k.gastosOperativos, a?.gastosOperativos),
      fila("Compra de mercadería", k.comprasMercaderia, a?.comprasMercaderia),
      fila("Resultado", k.resultado, a?.resultado),
      fila("Cobrado", k.cobrado, a?.cobrado),
      fila("Flujo de caja", k.flujoCaja, a?.flujoCaja),
      [],
      ["Deuda de clientes (hoy)", e.foto.deuda],
      ["Deuda en mora (hoy)", e.foto.deudaMora],
      ["Stock valorizado al costo (hoy)", e.foto.stockCosto],
      [],
      ["Resultado = margen bruto − gastos operativos (la mercadería ya está en el costo de lo vendido)."],
    ],
    [34, 18, 18, 14],
  );
  hoja(
    "Por período",
    [["Período", "Ventas", "Cobrado", "Gastos", "Resultado"], ...e.serie.map((s) => [s.clave, s.ventas, s.cobrado, s.gastos, s.resultado])],
    [14, 16, 16, 16, 16],
  );
  hoja(
    "Por lugar",
    [
      ["Lugar", "Tipo", "Ventas", "Pedidos", "Margen bruto", "Gastos", "Resultado", "Cobrado"],
      ...e.porLugar.map((l) => [l.nombre, l.tipo === "general" ? "empresa" : l.tipo, l.ventas, l.pedidos, l.margenBruto, l.gastos, l.resultado, l.cobrado]),
    ],
    [26, 12, 16, 10, 16, 16, 16, 16],
  );
  hoja(
    "Gastos",
    [
      ["Fecha", "Lugar", "Categoría", "Descripción", "Proveedor / a quién", "Medio", "Fijo", "Importe"],
      ...[...e.gastosDetalle]
        .sort((x, y) => x.expense_date.localeCompare(y.expense_date))
        .map((g) => [
          g.expense_date,
          g.catalog_id ? (nombreLugar.get(g.catalog_id) ?? "") : "General de la empresa",
          ETIQUETA_CATEGORIA_GASTO[g.category],
          g.description,
          g.supplier_name,
          g.payment_method ? ETIQUETA_MEDIO_PAGO_GASTO[g.payment_method as MedioPagoGasto] : null,
          g.is_recurring ? "Sí" : "",
          g.amount,
        ]),
      [],
      ["", "", "", "", "", "", "Total", k.gastos],
    ],
    [12, 24, 30, 36, 22, 16, 6, 14],
  );
  hoja(
    "Gastos por categoría",
    [["Categoría", "Total", "%"], ...e.gastosPorCategoria.map((g) => [ETIQUETA_CATEGORIA_GASTO[g.categoria], g.total, g.pct])],
    [34, 16, 8],
  );
  hoja(
    "Productos",
    [["Producto", "SKU", "Unidades", "Vendido", "Margen"], ...e.topProductos.map((p) => [p.nombre, p.sku, p.unidades, p.facturado, p.margen])],
    [40, 14, 10, 16, 16],
  );
  hoja(
    "Clientes",
    [["Cliente", "Pedidos", "Compró"], ...e.topClientes.map((c) => [c.nombre, c.pedidos, c.facturado])],
    [34, 10, 16],
  );
  hoja(
    "Cobros y canales",
    [
      ["Medio de cobro", "Total", "%"],
      ...e.mediosCobro.map((m) => [ETIQUETA_METODO_PAGO[m.medio as MetodoPago] ?? m.medio, m.total, m.pct]),
      [],
      ["Canal de venta", "Ventas", "Pedidos"],
      ...e.canales.map((c) => [ETIQUETA_CANAL[c.canal as CanalPedido] ?? c.canal, c.ventas, c.pedidos]),
      [],
      ["Ventas de contado", e.condiciones.contado],
      ["Ventas a cuenta corriente", e.condiciones.cuentaCorriente],
    ],
    [26, 16, 10],
  );
  const t = e.transparencia;
  hoja(
    "Control",
    [
      ["Control y transparencia", "Cantidad", "Importe"],
      ["Pedidos cancelados", t.cancelados.cantidad, t.cancelados.total],
      ["Descuentos dados (precio cambiado a mano)", t.preciosCambiados.renglones, t.preciosCambiados.descuento],
      ["Recargos (precio cambiado a mano)", null, t.preciosCambiados.recargo],
      ["Vendido por debajo del costo (pérdida)", t.bajoCosto.renglones, t.bajoCosto.perdida],
      ["Precios especiales de clientes", t.especiales.renglones, t.especiales.descuento],
      ["Cajas cerradas con diferencia", t.cajas.conDiferencia, null],
      ["Faltante de caja", null, t.cajas.faltante],
      ["Sobrante de caja", null, t.cajas.sobrante],
      ["Recibos anulados", t.recibosAnulados.cantidad, t.recibosAnulados.total],
      [],
      ["Cancelaciones", "Lugar", "Importe", "Motivo"],
      ...t.cancelados.detalle.map((c) => [`#${c.numero}`, c.lugar, c.total, c.motivo]),
      [],
      ["Diferencias de caja", "Lugar", "Diferencia", "Fecha"],
      ...t.cajas.detalle.map((c) => [c.usuario, c.lugar, c.diferencia, c.fecha]),
    ],
    [42, 22, 14, 30],
  );

  const buf: Buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  const nombre = `estadisticas_${periodo.desde}_a_${periodo.hasta}.xlsx`;
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${nombre}"`,
      "Cache-Control": "no-store",
    },
  });
}
