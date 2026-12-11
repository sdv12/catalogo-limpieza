import "server-only";
import { cargarDatosFinanzas } from "@/lib/finanzas/acceso";
import { calcularEstadisticas, calcularKpis, filtrarDatos } from "@/lib/finanzas/estadisticas";
import { resolverPeriodo } from "@/lib/finanzas/periodos";
import { AMBITO_GENERAL } from "@/lib/finanzas/constantes";

export type ParamsInforme = { p?: string; desde?: string; hasta?: string; ag?: string; lugar?: string };

/** Arma el informe completo (período actual + comparación) a partir de la URL. Lo usan pantalla, PDF y Excel. */
export async function armarInforme(sp: ParamsInforme) {
  const periodo = resolverPeriodo(sp);
  const [datos, previos] = await Promise.all([
    cargarDatosFinanzas(periodo.desde, periodo.hasta),
    cargarDatosFinanzas(periodo.anterior.desde, periodo.anterior.hasta),
  ]);
  const lugares = datos.catalogos;
  const lugar = sp.lugar && (sp.lugar === AMBITO_GENERAL || lugares.some((l) => l.id === sp.lugar)) ? sp.lugar : "";
  const estadisticas = calcularEstadisticas(filtrarDatos(datos, lugar || null), periodo);
  const anterior = calcularKpis(filtrarDatos(previos, lugar || null), periodo.anterior.desde, periodo.anterior.hasta);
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
