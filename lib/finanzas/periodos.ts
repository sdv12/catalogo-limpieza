/** Períodos de las estadísticas. Fechas locales "AAAA-MM-DD" (Argentina). */

export const PRESETS = [
  "hoy",
  "ayer",
  "semana",
  "mes",
  "mes_anterior",
  "30d",
  "trimestre",
  "anio",
  "personalizado",
] as const;
export type Preset = (typeof PRESETS)[number];

export const ETIQUETA_PRESET: Record<Preset, string> = {
  hoy: "Hoy",
  ayer: "Ayer",
  semana: "Esta semana",
  mes: "Este mes",
  mes_anterior: "Mes anterior",
  "30d": "Últimos 30 días",
  trimestre: "Últimos 3 meses",
  anio: "Este año",
  personalizado: "Personalizado",
};

export const AGRUPACIONES = ["dia", "semana", "mes"] as const;
export type Agrupacion = (typeof AGRUPACIONES)[number];

export const ETIQUETA_AGRUPACION: Record<Agrupacion, string> = {
  dia: "Por día",
  semana: "Por semana",
  mes: "Por mes",
};

export type Periodo = {
  preset: Preset;
  desde: string;
  hasta: string;
  agrupacion: Agrupacion;
  /** Mismo largo, inmediatamente antes (para comparar). */
  anterior: { desde: string; hasta: string };
  etiqueta: string;
};

const ISO = /^\d{4}-\d{2}-\d{2}$/;

const aFecha = (s: string) => new Date(`${s}T12:00:00Z`);
export const aIso = (d: Date) => d.toISOString().slice(0, 10);
export function sumarDias(s: string, n: number): string {
  const d = aFecha(s);
  d.setUTCDate(d.getUTCDate() + n);
  return aIso(d);
}
/** Misma fecha n meses antes (si ese mes es más corto, el último día). */
export function restarMeses(s: string, n: number): string {
  const [a, m, d] = s.split("-").map(Number);
  const total = a * 12 + (m - 1) - n;
  const anio = Math.floor(total / 12);
  const mes = (total % 12) + 1;
  const ultimo = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  return `${anio}-${String(mes).padStart(2, "0")}-${String(Math.min(d, ultimo)).padStart(2, "0")}`;
}

export function diasEntre(desde: string, hasta: string): number {
  return Math.round((aFecha(hasta).getTime() - aFecha(desde).getTime()) / 86_400_000);
}

export function hoyArgentina(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Cordoba" });
}

/** Lunes de la semana de la fecha. */
export function inicioSemana(s: string): string {
  const d = aFecha(s);
  const dow = (d.getUTCDay() + 6) % 7; // lunes = 0
  return sumarDias(s, -dow);
}

const FMT = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export const fechaCorta = (s: string) => FMT.format(aFecha(s));

/** Clave del grupo (día, lunes de la semana o primer día del mes) para una fecha. */
export function claveGrupo(fecha: string, ag: Agrupacion): string {
  if (ag === "dia") return fecha;
  if (ag === "semana") return inicioSemana(fecha);
  return `${fecha.slice(0, 7)}-01`;
}

/** Todos los grupos del período, en orden (para que el gráfico no tenga huecos). */
export function gruposDelPeriodo(desde: string, hasta: string, ag: Agrupacion): string[] {
  const out: string[] = [];
  let actual = claveGrupo(desde, ag);
  while (actual <= hasta) {
    out.push(actual);
    if (ag === "dia") actual = sumarDias(actual, 1);
    else if (ag === "semana") actual = sumarDias(actual, 7);
    else {
      const d = aFecha(actual);
      d.setUTCMonth(d.getUTCMonth() + 1);
      actual = aIso(d);
    }
  }
  return out;
}

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export function etiquetaGrupo(clave: string, ag: Agrupacion): string {
  const [a, m, d] = clave.split("-").map(Number);
  if (ag === "mes") return `${MESES[m - 1]} ${String(a).slice(2)}`;
  if (ag === "semana") return `sem ${d}/${m}`;
  return `${d}/${m}`;
}

function agrupacionSugerida(desde: string, hasta: string): Agrupacion {
  const dias = diasEntre(desde, hasta) + 1;
  if (dias <= 31) return "dia";
  if (dias <= 120) return "semana";
  return "mes";
}

/** Resuelve el período pedido por la URL (?p=mes, ?p=personalizado&desde&hasta, ?ag=semana). */
export function resolverPeriodo(
  sp: { p?: string; desde?: string; hasta?: string; ag?: string },
  hoy = hoyArgentina(),
): Periodo {
  const preset = (PRESETS as readonly string[]).includes(sp.p ?? "") ? (sp.p as Preset) : "mes";
  let desde = hoy;
  let hasta = hoy;
  switch (preset) {
    case "ayer":
      desde = hasta = sumarDias(hoy, -1);
      break;
    case "semana":
      desde = inicioSemana(hoy);
      break;
    case "mes":
      desde = `${hoy.slice(0, 7)}-01`;
      break;
    case "mes_anterior": {
      const primero = `${hoy.slice(0, 7)}-01`;
      hasta = sumarDias(primero, -1);
      desde = `${hasta.slice(0, 7)}-01`;
      break;
    }
    case "30d":
      desde = sumarDias(hoy, -29);
      break;
    case "trimestre":
      desde = sumarDias(hoy, -89);
      break;
    case "anio":
      desde = `${hoy.slice(0, 4)}-01-01`;
      break;
    case "personalizado":
      if (sp.desde && ISO.test(sp.desde)) desde = sp.desde;
      if (sp.hasta && ISO.test(sp.hasta)) hasta = sp.hasta;
      if (hasta < desde) [desde, hasta] = [hasta, desde];
      if (diasEntre(desde, hasta) > 731) desde = sumarDias(hasta, -731);
      break;
  }
  const ag = (AGRUPACIONES as readonly string[]).includes(sp.ag ?? "")
    ? (sp.ag as Agrupacion)
    : agrupacionSugerida(desde, hasta);
  // Comparación: el mismo período del calendario anterior (mes contra mes,
  // semana contra semana, año contra año); si no, el mismo largo justo antes.
  const largo = diasEntre(desde, hasta) + 1;
  let anterior = { desde: sumarDias(desde, -largo), hasta: sumarDias(desde, -1) };
  if (preset === "mes") anterior = { desde: restarMeses(desde, 1), hasta: restarMeses(hasta, 1) };
  if (preset === "mes_anterior") {
    const fin = sumarDias(desde, -1);
    anterior = { desde: `${fin.slice(0, 7)}-01`, hasta: fin };
  }
  if (preset === "semana") anterior = { desde: sumarDias(desde, -7), hasta: sumarDias(hasta, -7) };
  if (preset === "anio") anterior = { desde: restarMeses(desde, 12), hasta: restarMeses(hasta, 12) };
  const etiqueta =
    desde === hasta ? fechaCorta(desde) : `${fechaCorta(desde)} – ${fechaCorta(hasta)}`;
  return { preset, desde, hasta, agrupacion: ag, anterior, etiqueta };
}
