import "server-only";
import { cargarResumenFinanzas } from "@/lib/finanzas/acceso";
import { estadisticasDeResumen, kpisDeResumen } from "@/lib/finanzas/resumen";
import { resolverPeriodo } from "@/lib/finanzas/periodos";
import { AMBITO_GENERAL } from "@/lib/finanzas/constantes";

export type ParamsInforme = { p?: string; desde?: string; hasta?: string; ag?: string; lugar?: string };

/** Arma el informe completo (período actual + comparación) a partir de la URL. Lo usan pantalla, PDF y Excel. */
export async function armarInforme(sp: ParamsInforme) {
  const periodo = resolverPeriodo(sp);
  const pedido = sp.lugar === AMBITO_GENERAL || /^[0-9a-f-]{36}$/i.test(sp.lugar ?? "") ? sp.lugar! : "";
  const cargar = (l: string) =>
    Promise.all([
      cargarResumenFinanzas(periodo.desde, periodo.hasta, l || null),
      cargarResumenFinanzas(periodo.anterior.desde, periodo.anterior.hasta, l || null),
    ]);
  let lugar = pedido;
  let [datos, previos] = await cargar(lugar);
  const lugares = datos.catalogos;
  // Un id que no es de ninguna tienda/sucursal activa → toda la empresa.
  if (lugar && lugar !== AMBITO_GENERAL && !lugares.some((l) => l.id === lugar)) {
    lugar = "";
    [datos, previos] = await cargar(lugar);
  }
  const estadisticas = estadisticasDeResumen(datos, periodo);
  const anterior = kpisDeResumen(previos);
  const lugarEtiqueta =
    lugar === AMBITO_GENERAL
      ? "Solo gastos generales de la empresa"
      : lugar
        ? (lugares.find((l) => l.id === lugar)?.name ?? "")
        : "Toda la empresa";
  return { periodo, lugares, lugar, lugarEtiqueta, estadisticas, anterior };
}

export function queryInforme(sp: ParamsInforme): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) if (v && ["p", "desde", "hasta", "ag", "lugar"].includes(k)) q.set(k, v);
  return q.toString();
}
