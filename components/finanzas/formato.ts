/** Formatos de las estadísticas. */
const MONEDA = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 });
export const pesos = (n: number) => MONEDA.format(Math.round(n));

/** Corto para ejes y etiquetas: $1,2 M · $350 k · $900. */
export function pesosCorto(n: number): string {
  const a = Math.abs(n);
  const s = n < 0 ? "−" : "";
  if (a >= 1_000_000) return `${s}$${(a / 1_000_000).toLocaleString("es-AR", { maximumFractionDigits: 1 })} M`;
  if (a >= 1_000) return `${s}$${Math.round(a / 1_000).toLocaleString("es-AR")} k`;
  return `${s}$${Math.round(a)}`;
}

export const porcentaje = (n: number | null) =>
  n == null ? "—" : `${n.toLocaleString("es-AR", { maximumFractionDigits: 1 })}%`;

/** Colores de series (validados: ventas y gastos se distinguen también con daltonismo). */
export const COLOR = { ventas: "#257de0", gastos: "#f47230" } as const;
