import Link from "next/link";
import { AlertTriangle, OctagonAlert } from "lucide-react";
import type { Advertencia } from "@/lib/sistema";

/** Aviso en el inicio para los administradores generales. */
export function AvisosSistema({ avisos }: { avisos: Advertencia[] }) {
  const critico = avisos.some((a) => a.nivel === "critico");
  const Icono = critico ? OctagonAlert : AlertTriangle;
  return (
    <Link
      href="/panel/sistema"
      role="alert"
      className={`mt-8 flex gap-3 rounded-comp border p-4 text-sm transition hover:shadow-sm ${
        critico ? "border-error/30 bg-error-suave text-error" : "border-alerta/30 bg-alerta-suave text-alerta"
      }`}
    >
      <Icono size={18} className="mt-0.5 shrink-0" />
      <div className="min-w-0">
        <p className="font-semibold">{critico ? "Atención: el sistema necesita revisión" : "Aviso del sistema"}</p>
        <ul className="mt-1 space-y-0.5 text-texto-sec">
          {avisos.map((a) => (
            <li key={a.mensaje}>{a.mensaje}</li>
          ))}
        </ul>
        <p className="mt-1.5 text-xs underline underline-offset-2">Ver el estado del sistema</p>
      </div>
    </Link>
  );
}
