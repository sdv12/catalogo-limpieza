import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { obtenerPerfil } from "@/lib/dal";
import { PanelTopbar } from "@/components/layout/PanelTopbar";
import { Footer } from "@/components/layout/Footer";
import { MarcarVistas } from "@/components/novedades/MarcarVistas";
import { ListaNovedades } from "@/components/novedades/ListaNovedades";

export const metadata = { title: "Novedades" };

export default async function NovedadesGeneralPage() {
  const perfil = await obtenerPerfil();
  return (
    <div className="flex min-h-screen flex-col">
      <PanelTopbar usuario={perfil.full_name || perfil.email || "Usuario"} />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
        <MarcarVistas />
        <Link
          href="/panel"
          className="mb-5 inline-flex items-center gap-1 text-sm text-texto-tenue transition hover:text-texto"
        >
          <ChevronLeft size={16} />
          Inicio
        </Link>
        <h1 className="text-[28px] font-semibold tracking-tight text-texto">Novedades</h1>
        <p className="mb-8 mt-1.5 text-[15px] text-texto-sec">
          Cada vez que se actualiza el panel, se cuenta acá qué cambió y cuándo.
        </p>
        <ListaNovedades />
      </main>
      <Footer />
    </div>
  );
}
