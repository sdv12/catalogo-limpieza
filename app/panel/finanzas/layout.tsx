import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, Lock } from "lucide-react";
import { obtenerPerfil } from "@/lib/dal";
import { exigirFinanzas } from "@/lib/finanzas/acceso";
import { PanelTopbar } from "@/components/layout/PanelTopbar";
import { Footer } from "@/components/layout/Footer";
import { PestanasFinanzas } from "@/components/finanzas/PestanasFinanzas";

export const metadata = { title: "Estadísticas y gastos" };

/** Solo superadmin, dueños e invitados de un dueño (404 para el resto). */
export default async function FinanzasLayout({ children }: { children: React.ReactNode }) {
  const [perfil, acceso] = await Promise.all([obtenerPerfil(), exigirFinanzas()]);
  return (
    <div className="flex min-h-screen flex-col">
      <PanelTopbar usuario={perfil.full_name || perfil.email || "Usuario"} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16 pt-8 sm:px-6">
        <Link href="/panel" className="mb-4 inline-flex items-center gap-1 text-sm text-texto-tenue transition hover:text-texto">
          <ChevronLeft size={16} />
          Inicio
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h1 className="text-[28px] font-semibold tracking-tight text-texto">Estadísticas y gastos</h1>
          <p className="flex items-center gap-1.5 text-xs text-texto-tenue">
            <Lock size={12} />
            Solo lo ven {acceso.dueno ? "los dueños y las personas que designen" : "los dueños y quienes ellos designan"}
          </p>
        </div>
        <div className="mt-5">
          <Suspense>
            <PestanasFinanzas dueno={acceso.dueno} />
          </Suspense>
        </div>
        <div className="mt-6">{children}</div>
      </main>
      <Footer />
    </div>
  );
}
