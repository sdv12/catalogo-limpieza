"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { BarChart3, KeyRound, Receipt } from "lucide-react";
import { cn } from "@/lib/cn";

export function PestanasFinanzas({ dueno }: { dueno: boolean }) {
  const pathname = usePathname();
  const sp = useSearchParams();
  // el período elegido viaja entre Resumen y Gastos
  const periodo = new URLSearchParams();
  for (const k of ["p", "desde", "hasta", "ag", "lugar"]) {
    const v = sp.get(k);
    if (v) periodo.set(k, v);
  }
  const q = periodo.toString() ? `?${periodo}` : "";
  const items = [
    { href: "/panel/finanzas", label: "Resumen", icon: BarChart3, exacto: true },
    { href: "/panel/finanzas/gastos", label: "Gastos", icon: Receipt },
    ...(dueno ? [{ href: "/panel/finanzas/accesos", label: "Accesos", icon: KeyRound }] : []),
  ];
  return (
    <nav className="flex gap-1 border-b border-linea" aria-label="Secciones">
      {items.map(({ href, label, icon: Icon, exacto }) => {
        const activo = exacto ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href === "/panel/finanzas/accesos" ? href : `${href}${q}`}
            className={cn(
              "-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm font-medium transition",
              activo ? "border-primario text-texto" : "border-transparent text-texto-sec hover:text-texto",
            )}
          >
            <Icon size={15} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
