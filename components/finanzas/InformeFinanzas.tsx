import type { ReactNode } from "react";
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Ban, BadgePercent, Info, Minus, ReceiptText, Tag, Wallet } from "lucide-react";
import { cn } from "@/lib/cn";
import type { Estadisticas, Kpis } from "@/lib/finanzas/estadisticas";
import { variacion } from "@/lib/finanzas/estadisticas";
import { ETIQUETA_CORTA_CATEGORIA } from "@/lib/finanzas/constantes";
import { ETIQUETA_CANAL, ETIQUETA_METODO_PAGO, type CanalPedido, type MetodoPago } from "@/lib/ventas";
import { COLOR, pesos, porcentaje } from "@/components/finanzas/formato";
import { GraficoSerie } from "@/components/finanzas/GraficoSerie";
import { BarrasRanking } from "@/components/finanzas/BarrasRanking";

function Seccion({ titulo, extra, children, className }: { titulo: string; extra?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("break-inside-avoid rounded-comp border border-linea bg-superficie p-5", className)}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[15px] font-semibold tracking-tight text-texto">{titulo}</h2>
        {extra}
      </div>
      {children}
    </section>
  );
}

/** Indicador con variación contra el período anterior. `subeEsBueno=false` para gastos. */
function Kpi({
  titulo,
  valor,
  actual,
  anterior,
  subeEsBueno = true,
  detalle,
  destacado,
}: {
  titulo: string;
  valor: string;
  actual: number;
  anterior: number | null;
  subeEsBueno?: boolean;
  detalle?: ReactNode;
  destacado?: boolean;
}) {
  const v = anterior == null ? null : variacion(actual, anterior);
  const bueno = v == null || v === 0 ? null : v > 0 === subeEsBueno;
  const Icono = v == null || v === 0 ? Minus : v > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <div className={cn("break-inside-avoid rounded-comp border bg-superficie p-4", destacado ? "border-primario/40" : "border-linea")}>
      <p className="text-xs text-texto-sec">{titulo}</p>
      <p className={cn("mt-1 text-[22px] font-semibold tracking-tight tabular-nums", actual < 0 ? "text-error" : "text-texto")}>{valor}</p>
      <p
        className={cn(
          "mt-1 flex items-center gap-1 text-xs",
          bueno == null ? "text-texto-tenue" : bueno ? "text-exito" : "text-error",
        )}
      >
        <Icono size={13} aria-hidden />
        {v == null ? "sin datos para comparar" : `${v > 0 ? "+" : ""}${porcentaje(v)} vs período anterior`}
      </p>
      {detalle && <p className="mt-1 text-xs text-texto-tenue">{detalle}</p>}
    </div>
  );
}

function Alerta({ icono, titulo, valor, detalle, nivel }: { icono: ReactNode; titulo: string; valor: string; detalle: string; nivel: "ok" | "atencion" }) {
  return (
    <div className="flex gap-3 rounded-comp-sm border border-linea p-3">
      <span className={cn("mt-0.5 shrink-0", nivel === "ok" ? "text-texto-tenue" : "text-alerta")}>{icono}</span>
      <div className="min-w-0">
        <p className="text-sm font-medium text-texto">
          {titulo}: <span className="tabular-nums">{valor}</span>
        </p>
        <p className="text-xs text-texto-sec">{detalle}</p>
      </div>
    </div>
  );
}

export function InformeFinanzas({
  e,
  anterior,
  lugarEtiqueta,
}: {
  e: Estadisticas;
  anterior: Kpis | null;
  lugarEtiqueta: string;
}) {
  const k = e.kpis;
  const a = anterior;
  const t = e.transparencia;
  return (
    <div className="space-y-5">
      {/* --- Indicadores */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi titulo="Ventas" valor={pesos(k.ventas)} actual={k.ventas} anterior={a?.ventas ?? null} detalle={`${k.pedidos} pedidos · ticket promedio ${pesos(k.ticketPromedio)}`} destacado />
        <Kpi
          titulo="Resultado"
          valor={pesos(k.resultado)}
          actual={k.resultado}
          anterior={a?.resultado ?? null}
          detalle={k.resultadoPct != null ? `${porcentaje(k.resultadoPct)} de las ventas` : "margen bruto − gastos operativos"}
          destacado
        />
        <Kpi titulo="Margen bruto" valor={pesos(k.margenBruto)} actual={k.margenBruto} anterior={a?.margenBruto ?? null} detalle={k.margenBrutoPct != null ? `${porcentaje(k.margenBrutoPct)} sobre ventas · costo ${pesos(k.costoVendido)}` : undefined} />
        <Kpi
          titulo="Gastos"
          valor={pesos(k.gastos)}
          actual={k.gastos}
          anterior={a?.gastos ?? null}
          subeEsBueno={false}
          detalle={k.comprasMercaderia > 0 ? `operativos ${pesos(k.gastosOperativos)} · mercadería ${pesos(k.comprasMercaderia)}` : undefined}
        />
        <Kpi titulo="Cobrado" valor={pesos(k.cobrado)} actual={k.cobrado} anterior={a?.cobrado ?? null} />
        <Kpi titulo="Flujo de caja" valor={pesos(k.flujoCaja)} actual={k.flujoCaja} anterior={a?.flujoCaja ?? null} detalle="cobrado − todos los gastos" />
        <Kpi titulo="Pedidos" valor={k.pedidos.toLocaleString("es-AR")} actual={k.pedidos} anterior={a?.pedidos ?? null} />
        <Kpi titulo="Unidades vendidas" valor={k.unidades.toLocaleString("es-AR")} actual={k.unidades} anterior={a?.unidades ?? null} />
      </div>

      {k.coberturaCosto != null && k.coberturaCosto < 90 && (
        <p className="flex items-start gap-2 rounded-comp-sm bg-alerta-suave px-3 py-2 text-sm text-alerta">
          <Info size={16} className="mt-0.5 shrink-0" />
          El margen y el resultado son estimados: solo el {porcentaje(k.coberturaCosto)} de lo vendido tiene costo
          cargado. Cargá el costo de las presentaciones para que sean exactos.
        </p>
      )}

      {/* --- Evolución */}
      <Seccion titulo="Ventas y gastos en el tiempo" extra={<span className="text-xs text-texto-tenue">{lugarEtiqueta}</span>}>
        <GraficoSerie datos={e.serie} />
      </Seccion>

      {/* --- Por tienda / sucursal */}
      <Seccion titulo="Resultado por tienda y sucursal">
        {e.porLugar.length === 0 ? (
          <p className="text-sm text-texto-tenue">Sin movimientos en el período.</p>
        ) : (
          <div className="tabla-scroll">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-linea text-left text-[11px] uppercase tracking-wide text-texto-sec">
                  <th className="py-2 pr-3">Lugar</th>
                  <th className="py-2 pr-3 text-right">Ventas</th>
                  <th className="py-2 pr-3 text-right">Pedidos</th>
                  <th className="py-2 pr-3 text-right">Margen bruto</th>
                  <th className="py-2 pr-3 text-right">Gastos</th>
                  <th className="py-2 pr-3 text-right">Resultado</th>
                  <th className="py-2 text-right">Cobrado</th>
                </tr>
              </thead>
              <tbody>
                {e.porLugar.map((l) => (
                  <tr key={l.id} className="border-b border-linea tabular-nums">
                    <td className="py-2 pr-3">
                      <span className="text-texto">{l.nombre}</span>
                      <span className="ml-1.5 text-xs text-texto-tenue">
                        {l.tipo === "sucursal" ? "sucursal" : l.tipo === "general" ? "empresa" : "tienda online"}
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-right">{l.tipo === "general" ? "—" : pesos(l.ventas)}</td>
                    <td className="py-2 pr-3 text-right">{l.tipo === "general" ? "—" : l.pedidos}</td>
                    <td className="py-2 pr-3 text-right">{l.tipo === "general" ? "—" : pesos(l.margenBruto)}</td>
                    <td className="py-2 pr-3 text-right">{pesos(l.gastos)}</td>
                    <td className={cn("py-2 pr-3 text-right font-semibold", l.resultado < 0 ? "text-error" : "text-texto")}>{pesos(l.resultado)}</td>
                    <td className="py-2 text-right">{l.tipo === "general" ? "—" : pesos(l.cobrado)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="tabular-nums">
                  <td className="pt-3 pr-3 font-semibold text-texto">Total</td>
                  <td className="pt-3 pr-3 text-right font-semibold">{pesos(k.ventas)}</td>
                  <td className="pt-3 pr-3 text-right font-semibold">{k.pedidos}</td>
                  <td className="pt-3 pr-3 text-right font-semibold">{pesos(k.margenBruto)}</td>
                  <td className="pt-3 pr-3 text-right font-semibold">{pesos(k.gastos)}</td>
                  <td className={cn("pt-3 pr-3 text-right font-semibold", k.resultado < 0 ? "text-error" : "text-texto")}>{pesos(k.resultado)}</td>
                  <td className="pt-3 text-right font-semibold">{pesos(k.cobrado)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Seccion>

      {/* --- Gastos y cobros */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Seccion titulo="Gastos por categoría" extra={<span className="text-xs tabular-nums text-texto-tenue">{pesos(k.gastos)}</span>}>
          <BarrasRanking
            color={COLOR.gastos}
            vacio="No hay gastos cargados en el período."
            filas={e.gastosPorCategoria.map((g) => ({ nombre: ETIQUETA_CORTA_CATEGORIA[g.categoria], valor: g.total, pct: g.pct }))}
          />
        </Seccion>
        <Seccion titulo="Cómo cobraron" extra={<span className="text-xs tabular-nums text-texto-tenue">{pesos(k.cobrado)}</span>}>
          <BarrasRanking
            vacio="No hubo cobros en el período."
            filas={e.mediosCobro.map((m) => ({ nombre: ETIQUETA_METODO_PAGO[m.medio as MetodoPago] ?? m.medio, valor: m.total, pct: m.pct }))}
          />
          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-linea pt-4 text-sm">
            <div>
              <p className="text-xs text-texto-sec">Ventas de contado</p>
              <p className="font-medium tabular-nums text-texto">{pesos(e.condiciones.contado)}</p>
            </div>
            <div>
              <p className="text-xs text-texto-sec">Ventas a cuenta corriente</p>
              <p className="font-medium tabular-nums text-texto">{pesos(e.condiciones.cuentaCorriente)}</p>
            </div>
          </div>
        </Seccion>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Seccion titulo="Productos más vendidos">
          {e.topProductos.length === 0 ? (
            <p className="text-sm text-texto-tenue">Sin ventas en el período.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-linea text-left text-[11px] uppercase tracking-wide text-texto-sec">
                  <th className="py-2 pr-2">Producto</th>
                  <th className="py-2 pr-2 text-right">Unid.</th>
                  <th className="py-2 pr-2 text-right">Vendido</th>
                  <th className="py-2 text-right">Margen</th>
                </tr>
              </thead>
              <tbody>
                {e.topProductos.map((p) => (
                  <tr key={p.sku + p.nombre} className="border-b border-linea tabular-nums">
                    <td className="py-1.5 pr-2 text-texto">{p.nombre}</td>
                    <td className="py-1.5 pr-2 text-right">{p.unidades.toLocaleString("es-AR")}</td>
                    <td className="py-1.5 pr-2 text-right">{pesos(p.facturado)}</td>
                    <td className={cn("py-1.5 text-right", p.margen != null && p.margen < 0 && "text-error")}>
                      {p.margen == null ? "—" : pesos(p.margen)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Seccion>
        <Seccion titulo="Mejores clientes">
          {e.topClientes.length === 0 ? (
            <p className="text-sm text-texto-tenue">Sin ventas en el período.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-linea text-left text-[11px] uppercase tracking-wide text-texto-sec">
                  <th className="py-2 pr-2">Cliente</th>
                  <th className="py-2 pr-2 text-right">Pedidos</th>
                  <th className="py-2 text-right">Compró</th>
                </tr>
              </thead>
              <tbody>
                {e.topClientes.map((c) => (
                  <tr key={c.nombre} className="border-b border-linea tabular-nums">
                    <td className="py-1.5 pr-2 text-texto">{c.nombre}</td>
                    <td className="py-1.5 pr-2 text-right">{c.pedidos}</td>
                    <td className="py-1.5 text-right">{pesos(c.facturado)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {e.canales.length > 0 && (
            <div className="mt-5 border-t border-linea pt-4">
              <p className="mb-2 text-xs text-texto-sec">Por canal</p>
              <BarrasRanking
                vacio=""
                filas={e.canales.map((c) => ({
                  nombre: ETIQUETA_CANAL[c.canal as CanalPedido] ?? c.canal,
                  valor: c.ventas,
                  detalle: `${c.pedidos} ${c.pedidos === 1 ? "pedido" : "pedidos"}`,
                }))}
              />
            </div>
          )}
        </Seccion>
      </div>

      {/* --- Transparencia */}
      <Seccion titulo="Control y transparencia" extra={<span className="text-xs text-texto-tenue">lo que conviene revisar</span>}>
        <div className="grid gap-3 md:grid-cols-2">
          <Alerta
            icono={<Ban size={18} />}
            titulo="Pedidos cancelados"
            valor={`${t.cancelados.cantidad} · ${pesos(t.cancelados.total)}`}
            detalle={t.cancelados.detalle.slice(0, 3).map((c) => `#${c.numero} ${c.lugar}${c.motivo ? ` (${c.motivo})` : ""}`).join(" · ") || "Ninguno"}
            nivel={t.cancelados.cantidad ? "atencion" : "ok"}
          />
          <Alerta
            icono={<BadgePercent size={18} />}
            titulo="Descuentos dados en ventas"
            valor={pesos(t.preciosCambiados.descuento)}
            detalle={`${t.preciosCambiados.renglones} renglones con precio cambiado a mano${t.preciosCambiados.recargo ? ` · recargos ${pesos(t.preciosCambiados.recargo)}` : ""}`}
            nivel={t.preciosCambiados.renglones ? "atencion" : "ok"}
          />
          <Alerta
            icono={<AlertTriangle size={18} />}
            titulo="Vendido por debajo del costo"
            valor={pesos(t.bajoCosto.perdida)}
            detalle={`${t.bajoCosto.renglones} renglones vendidos más barato que su costo`}
            nivel={t.bajoCosto.renglones ? "atencion" : "ok"}
          />
          <Alerta
            icono={<Tag size={18} />}
            titulo="Precios especiales aplicados"
            valor={pesos(t.especiales.descuento)}
            detalle={`${t.especiales.renglones} renglones con precio especial de cliente`}
            nivel="ok"
          />
          <Alerta
            icono={<Wallet size={18} />}
            titulo="Diferencias de caja"
            valor={`faltante ${pesos(t.cajas.faltante)} · sobrante ${pesos(t.cajas.sobrante)}`}
            detalle={
              t.cajas.detalle.length
                ? t.cajas.detalle.slice(0, 3).map((c) => `${c.usuario} (${c.lugar}) ${pesos(c.diferencia)}`).join(" · ")
                : `${t.cajas.cerradas} cajas cerradas, todas sin diferencia`
            }
            nivel={t.cajas.conDiferencia ? "atencion" : "ok"}
          />
          <Alerta
            icono={<ReceiptText size={18} />}
            titulo="Recibos anulados"
            valor={`${t.recibosAnulados.cantidad} · ${pesos(t.recibosAnulados.total)}`}
            detalle="Cobros que se registraron y después se anularon"
            nivel={t.recibosAnulados.cantidad ? "atencion" : "ok"}
          />
        </div>
      </Seccion>

      {/* --- Foto de hoy */}
      <Seccion titulo="Cómo está hoy" extra={<span className="text-xs text-texto-tenue">no depende del período</span>}>
        <div className="grid grid-cols-2 gap-4 text-sm md:grid-cols-4">
          <div>
            <p className="text-xs text-texto-sec">Deuda de clientes</p>
            <p className="text-lg font-semibold tabular-nums text-texto">{pesos(e.foto.deuda)}</p>
            <p className="text-xs text-texto-tenue">{e.foto.clientesDeuda} clientes</p>
          </div>
          <div>
            <p className="text-xs text-texto-sec">En mora (vencida)</p>
            <p className={cn("text-lg font-semibold tabular-nums", e.foto.deudaMora > 0 ? "text-error" : "text-texto")}>{pesos(e.foto.deudaMora)}</p>
            <p className="text-xs text-texto-tenue">{e.foto.clientesMora} clientes</p>
          </div>
          <div>
            <p className="text-xs text-texto-sec">Stock valorizado al costo</p>
            <p className="text-lg font-semibold tabular-nums text-texto">{pesos(e.foto.stockCosto)}</p>
          </div>
          <div>
            <p className="text-xs text-texto-sec">Presentaciones sin stock</p>
            <p className={cn("text-lg font-semibold tabular-nums", e.foto.sinStock > 0 ? "text-alerta" : "text-texto")}>{e.foto.sinStock}</p>
          </div>
        </div>
      </Seccion>

      <details className="rounded-comp border border-linea bg-superficie p-5 text-sm text-texto-sec print:open">
        <summary className="cursor-pointer font-medium text-texto">Cómo se calcula cada número</summary>
        <ul className="mt-3 list-disc space-y-1.5 pl-5">
          <li><strong className="text-texto">Ventas:</strong> total de los pedidos confirmados en el período (los cancelados no cuentan).</li>
          <li><strong className="text-texto">Margen bruto:</strong> ventas menos el costo de lo vendido (cantidad × costo de cada presentación).</li>
          <li><strong className="text-texto">Gastos operativos:</strong> todos los gastos menos la compra de mercadería, que ya está en el costo de lo vendido (si no, se contaría dos veces).</li>
          <li><strong className="text-texto">Resultado:</strong> margen bruto menos gastos operativos. Es la ganancia (o pérdida) del período.</li>
          <li><strong className="text-texto">Cobrado:</strong> lo que entró con recibo (sin los anulados). <strong className="text-texto">Flujo de caja:</strong> cobrado menos todos los gastos, incluida la mercadería.</li>
          <li>La comparación es contra un período del mismo largo inmediatamente anterior.</li>
        </ul>
      </details>
    </div>
  );
}
