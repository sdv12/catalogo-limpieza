import { cn } from "@/lib/cn";

/** Iniciales del nombre ("Aromas Córdoba" → "AC", "Aura" → "A", "Sucursal Centro" → "C"). */
export function iniciales(nombre: string): string {
  const palabras = nombre
    .replace(/^sucursal\s+/i, "")
    .split(/\s+/)
    .filter(Boolean);
  return (palabras.length > 1 ? palabras[0][0] + palabras[1][0] : (palabras[0]?.[0] ?? "?")).toUpperCase();
}

/** Tono estable por nombre: cada tienda/sucursal tiene siempre su color. */
const PALETA = [
  { fondo: "#e6f4f1", texto: "#0f6b61", borde: "#c5e6df" }, // verde agua
  { fondo: "#fdf0e3", texto: "#9a4a12", borde: "#f6dcc0" }, // terracota
  { fondo: "#eceffd", texto: "#3b47a6", borde: "#d5dbf8" }, // índigo
  { fondo: "#fbeaf0", texto: "#9b2c55", borde: "#f3d0dd" }, // frambuesa
  { fondo: "#eef5e6", texto: "#46641c", borde: "#d9e8c6" }, // oliva
  { fondo: "#f3edf9", texto: "#6a3a96", borde: "#e2d4f1" }, // lavanda
];

export function tonoDe(clave: string) {
  let h = 0;
  for (const ch of clave) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETA[h % PALETA.length];
}

export function Monograma({
  nombre,
  clave,
  tamano = "md",
  className,
}: {
  nombre: string;
  /** Para el color (ej: el slug). */
  clave: string;
  tamano?: "sm" | "md";
  className?: string;
}) {
  const t = tonoDe(clave);
  return (
    <span
      aria-hidden
      style={{ backgroundColor: t.fondo, color: t.texto, borderColor: t.borde }}
      className={cn(
        "flex shrink-0 items-center justify-center rounded-[0.8rem] border font-semibold tracking-tight",
        tamano === "md" ? "size-12 text-[15px]" : "size-8 rounded-[0.55rem] text-xs",
        className,
      )}
    >
      {iniciales(nombre)}
    </span>
  );
}
