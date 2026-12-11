import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ETIQUETA_ROL, type CatalogoAccesible } from "@/lib/roles";
import { Monograma } from "@/components/catalogs/Monograma";

/** Tarjeta para entrar a una tienda online o a una sucursal. */
export function TarjetaCatalogo({
  catalogo: c,
  pedidosNuevos = 0,
}: {
  catalogo: CatalogoAccesible;
  pedidosNuevos?: number;
}) {
  return (
    <Link
      href={`/panel/${c.slug}`}
      className="group relative flex h-full flex-col justify-between gap-6 rounded-comp border border-linea bg-superficie p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-linea-fuerte hover:shadow-[0_10px_24px_-12px_rgba(16,24,40,0.18)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario"
    >
      <div className="flex items-start justify-between gap-3">
        <Monograma nombre={c.name} clave={c.slug} />
        {pedidosNuevos > 0 && (
          <span className="rounded-full bg-error/10 px-2.5 py-1 text-xs font-medium text-error">
            {pedidosNuevos} {pedidosNuevos === 1 ? "pedido nuevo" : "pedidos nuevos"}
          </span>
        )}
      </div>
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[17px] font-semibold tracking-tight text-texto">{c.name}</p>
          <p className="mt-0.5 text-sm text-texto-tenue">
            {c.kind === "sucursal" ? "Sucursal" : "Tienda online"}
            <span className="mx-1.5 text-linea-fuerte">·</span>
            {ETIQUETA_ROL[c.rol]}
          </p>
        </div>
        <ArrowRight
          size={18}
          className="shrink-0 -translate-x-1 text-texto-tenue opacity-0 transition duration-200 group-hover:translate-x-0 group-hover:text-texto group-hover:opacity-100"
        />
      </div>
    </Link>
  );
}
