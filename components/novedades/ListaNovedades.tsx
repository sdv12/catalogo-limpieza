import { Sparkles } from "lucide-react";
import { Card, CardBody } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/cn";
import { NOVEDADES } from "@/content/novedades";

export const FECHA_NOVEDAD = new Intl.DateTimeFormat("es-AR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export const formatearFechaNovedad = (iso: string) => FECHA_NOVEDAD.format(new Date(`${iso}T12:00:00Z`));

/** Historial completo de versiones (lo usan /panel/novedades y la sección de cada catálogo). */
export function ListaNovedades() {
  return (
    <ol className="space-y-4">
      {NOVEDADES.map((n, i) => (
        <li key={n.version}>
          <Card>
            <CardBody className="flex gap-3">
              <span
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-full",
                  i === 0 ? "bg-primario text-white" : "bg-superficie-sec text-texto-sec",
                )}
              >
                <Sparkles size={16} aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-texto-tenue">
                  <time dateTime={n.fecha}>{formatearFechaNovedad(n.fecha)}</time>
                  <span aria-hidden>·</span>
                  <span>versión {n.version}</span>
                  {i === 0 && <Badge tono="exito">Lo último</Badge>}
                </p>
                <h2 className="mt-1 font-semibold text-texto">{n.titulo}</h2>
                <ul className="mt-2 space-y-1.5">
                  {n.cambios.map((c) => (
                    <li key={c} className="flex gap-2 text-sm text-texto-sec">
                      <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-primario" />
                      {c}
                    </li>
                  ))}
                </ul>
              </div>
            </CardBody>
          </Card>
        </li>
      ))}
    </ol>
  );
}
