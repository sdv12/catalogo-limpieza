// @vitest-environment node
/**
 * finanzas_resumen (sumado en la base) tiene que dar EXACTAMENTE lo mismo que
 * el cálculo de referencia sobre los datos crudos (finanzas_datos), con muchas
 * sucursales y datos variados. Tarda: solo corre con RESISTENCIA=1
 *   RESISTENCIA=1 npx vitest run test/resistencia
 */
import { describe, it, expect } from "vitest";
import { calcularKpis, filtrarDatos, type DatosFinanzas, type Estadisticas } from "@/lib/finanzas/estadisticas";
import { estadisticasDeResumen, kpisDeResumen, resumirDatos, type ResumenFinanzas } from "@/lib/finanzas/resumen";
import type { Agrupacion } from "@/lib/finanzas/periodos";

const activo = process.env.RESISTENCIA === "1";

/** Listas que la base devuelve sin orden fijo: se ordenan para comparar. */
function normalizar(e: Estadisticas) {
  const orden = <T,>(xs: T[]) => [...xs].sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1));
  return {
    ...e,
    gastosDetalle: orden(e.gastosDetalle),
    transparencia: {
      ...e.transparencia,
      cancelados: { ...e.transparencia.cancelados, detalle: orden(e.transparencia.cancelados.detalle) },
      cajas: { ...e.transparencia.cajas, detalle: orden(e.transparencia.cajas.detalle) },
    },
  };
}

describe.skipIf(!activo)("finanzas_resumen en la base = referencia", () => {
  it("mismos números en cada período y lugar, y mucho más rápido", async () => {
    const { levantar, cargarSucursales, SUPER } = await import("./base.mjs");
    const db = await levantar();
    try {
      const { suc, sucs } = await cargarSucursales(db, {
        sucursales: Number(process.env.SUCURSALES ?? 12),
        productos: 200,
        pedidos: Number(process.env.PEDIDOS ?? 2500),
      });
      const [{ hoy }] = await db.sistema("select (now() at time zone 'America/Argentina/Cordoba')::date::text hoy");
      const dia = (n: number) => {
        const f = new Date(`${hoy}T12:00:00Z`);
        f.setUTCDate(f.getUTCDate() - n);
        return f.toISOString().slice(0, 10);
      };
      const casos: [number, number, Agrupacion][] = [[30, 0, "dia"], [0, 0, "dia"], [9, 3, "dia"], [90, 0, "semana"], [365, 0, "mes"], [729, 0, "mes"]];
      const lugares: (string | null)[] = [null, suc, sucs[0], "general"];
      let tNueva = 0;
      let tVieja = 0;
      for (const [d, h, agrupacion] of casos) {
        const desde = dia(d);
        const hasta = dia(h);
        let t = performance.now();
        const [{ j: crudo }] = await db.como(SUPER, "select finanzas_datos($1, $2) j", [desde, hasta]);
        tVieja += performance.now() - t;
        for (const lugar of lugares) {
          t = performance.now();
          const [{ j: resumen }] = await db.como(SUPER, "select finanzas_resumen($1, $2, $3) j", [desde, hasta, lugar]);
          tNueva += performance.now() - t;
          const ref = filtrarDatos(crudo as DatosFinanzas, lugar);
          const opts = { desde, hasta, agrupacion };
          expect(normalizar(estadisticasDeResumen(resumen as ResumenFinanzas, opts)), `${desde}..${hasta} ${lugar ?? "todo"}`)
            .toEqual(normalizar(estadisticasDeResumen(resumirDatos(ref, desde, hasta), opts)));
          expect(kpisDeResumen(resumen as ResumenFinanzas)).toEqual(calcularKpis(ref, desde, hasta));
        }
      }
      console.log(`finanzas_datos + cálculo: ${Math.round(tVieja)} ms por ${casos.length} períodos; finanzas_resumen: ${Math.round(tNueva / lugares.length)} ms`);
      expect(tNueva / lugares.length).toBeLessThan(tVieja);
    } finally {
      await db.cerrar();
    }
  }, 1_800_000);
});
