import { describe, expect, it } from "vitest";
import { advertencias, formatoBytes, limites, medidores, type EstadoSistema } from "@/lib/sistema";

const MB = 1024 * 1024;
const base: EstadoSistema = {
  db_bytes: 15 * MB, storage_bytes: 20 * MB, conexiones: 10, conexiones_max: 60,
  consulta_mas_larga_s: 0, tablas: [], alertas_24h: 0, alertas_7d: 0, ultimas_alertas: [],
};

describe("estado del sistema", () => {
  it("sin problemas no advierte nada", () => {
    expect(advertencias(base)).toEqual([]);
    expect(medidores(base).every((m) => m.nivel === "ok")).toBe(true);
  });

  it("límites por defecto del plan gratuito y configurables", () => {
    expect(limites({})).toEqual({ dbBytes: 500 * MB, storageBytes: 1024 * MB });
    expect(limites({ DB_LIMITE_MB: "8192", STORAGE_LIMITE_MB: "x" })).toEqual({ dbBytes: 8192 * MB, storageBytes: 1024 * MB });
  });

  it("la base al 75 % es alerta y al 92 % crítico", () => {
    const lim = limites({});
    expect(advertencias({ ...base, db_bytes: 375 * MB }, lim)[0].nivel).toBe("alerta");
    const c = advertencias({ ...base, db_bytes: 460 * MB }, lim)[0];
    expect(c.nivel).toBe("critico");
    expect(c.mensaje).toMatch(/Base de datos: 92 %/);
  });

  it("conexiones al 85 % y lentitud registrada", () => {
    const a = advertencias({ ...base, conexiones: 51, alertas_24h: 3 });
    expect(a.map((x) => x.nivel)).toEqual(["alerta", "alerta"]);
    expect(a[1].mensaje).toMatch(/3 veces/);
    expect(advertencias({ ...base, alertas_24h: 25 })[0].nivel).toBe("critico");
  });

  it("formato de tamaños", () => {
    expect(formatoBytes(15 * MB)).toBe("15 MB");
    expect(formatoBytes(1536 * MB)).toBe("1,5 GB");
    expect(formatoBytes(100)).toBe("1 KB");
  });
});
