/**
 * Estado del sistema: límites del plan de Supabase y advertencias.
 *
 * Los límites por defecto son los del plan gratuito (500 MB de base, 1 GB de
 * archivos). Si se cambia de plan, ajustar en Netlify:
 * DB_LIMITE_MB y STORAGE_LIMITE_MB (por ejemplo 8192 y 102400 en el plan Pro).
 */
export const UMBRAL_LENTITUD_MS = 5000;

export type EstadoSistema = {
  db_bytes: number;
  storage_bytes: number;
  conexiones: number;
  conexiones_max: number;
  consulta_mas_larga_s: number;
  tablas: { nombre: string; bytes: number; filas: number }[];
  alertas_24h: number;
  alertas_7d: number;
  ultimas_alertas: { path: string; duration_ms: number; created_at: string; email: string | null }[];
};

export type Nivel = "ok" | "alerta" | "critico";

export type Medidor = {
  clave: "base" | "archivos" | "conexiones";
  titulo: string;
  usado: number;
  limite: number;
  porcentaje: number;
  nivel: Nivel;
  texto: string;
};

export type Advertencia = { nivel: Exclude<Nivel, "ok">; mensaje: string };

const MB = 1024 * 1024;

function limiteMb(valor: string | undefined, porDefecto: number) {
  const n = Number(valor);
  return Number.isFinite(n) && n > 0 ? n : porDefecto;
}

export function limites(env: Record<string, string | undefined> = process.env) {
  return {
    dbBytes: limiteMb(env.DB_LIMITE_MB, 500) * MB,
    storageBytes: limiteMb(env.STORAGE_LIMITE_MB, 1024) * MB,
  };
}

export function formatoBytes(b: number) {
  if (b >= 1024 * MB) return `${(b / (1024 * MB)).toFixed(1).replace(".", ",")} GB`;
  if (b >= MB) return `${Math.round(b / MB)} MB`;
  return `${Math.max(1, Math.round(b / 1024))} KB`;
}

/** 70 % → alerta, 90 % → crítico (conexiones: 80 % / 95 %). */
function nivel(p: number, alerta = 70, critico = 90): Nivel {
  return p >= critico ? "critico" : p >= alerta ? "alerta" : "ok";
}

export function medidores(e: EstadoSistema, lim = limites()): Medidor[] {
  const pct = (u: number, l: number) => (l > 0 ? Math.min(100, Math.round((u / l) * 1000) / 10) : 0);
  const pBase = pct(e.db_bytes, lim.dbBytes);
  const pArch = pct(e.storage_bytes, lim.storageBytes);
  const pCon = pct(e.conexiones, e.conexiones_max);
  return [
    {
      clave: "base", titulo: "Base de datos", usado: e.db_bytes, limite: lim.dbBytes, porcentaje: pBase,
      nivel: nivel(pBase), texto: `${formatoBytes(e.db_bytes)} de ${formatoBytes(lim.dbBytes)}`,
    },
    {
      clave: "archivos", titulo: "Archivos (fotos y comprobantes)", usado: e.storage_bytes, limite: lim.storageBytes,
      porcentaje: pArch, nivel: nivel(pArch), texto: `${formatoBytes(e.storage_bytes)} de ${formatoBytes(lim.storageBytes)}`,
    },
    {
      clave: "conexiones", titulo: "Conexiones en este momento", usado: e.conexiones, limite: e.conexiones_max,
      porcentaje: pCon, nivel: nivel(pCon, 80, 95), texto: `${e.conexiones} de ${e.conexiones_max}`,
    },
  ];
}

export function advertencias(e: EstadoSistema, lim = limites()): Advertencia[] {
  const out: Advertencia[] = [];
  for (const m of medidores(e, lim)) {
    if (m.nivel === "ok") continue;
    const que =
      m.clave === "conexiones"
        ? `Hay mucha gente usando el sistema a la vez (${m.porcentaje} % de las conexiones).`
        : `${m.titulo}: ${m.porcentaje} % del límite del plan (${m.texto}).`;
    const hacer =
      m.clave === "conexiones"
        ? " Si sigue así, algunas pantallas pueden tardar o fallar."
        : m.nivel === "critico"
          ? " Hay que ampliar el plan de Supabase o limpiar datos viejos ya: al llegar al 100 % deja de guardar."
          : " Conviene ir pensando en ampliar el plan de Supabase.";
    out.push({ nivel: m.nivel, mensaje: que + hacer });
  }
  if (e.consulta_mas_larga_s >= 30) {
    out.push({ nivel: "alerta", mensaje: `Hay una operación trabada hace ${e.consulta_mas_larga_s} s en la base.` });
  }
  if (e.alertas_24h > 0) {
    out.push({
      nivel: e.alertas_24h >= 20 ? "critico" : "alerta",
      mensaje: `${e.alertas_24h} ${e.alertas_24h === 1 ? "vez" : "veces"} en las últimas 24 h alguien esperó más de 5 segundos.`,
    });
  }
  return out;
}
