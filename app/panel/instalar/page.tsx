import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { obtenerPerfil } from "@/lib/dal";
import { PanelTopbar } from "@/components/layout/PanelTopbar";
import { Footer } from "@/components/layout/Footer";
import { InstalarApp } from "@/components/app/InstalarApp";

export const metadata = { title: "Instalar app" };

export default async function InstalarPage() {
  const perfil = await obtenerPerfil();
  return (
    <div className="flex min-h-screen flex-col">
      <PanelTopbar usuario={perfil.full_name || perfil.email || "Usuario"} />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
        <Link
          href="/panel"
          className="mb-5 inline-flex items-center gap-1 text-sm text-texto-tenue transition hover:text-texto"
        >
          <ChevronLeft size={16} />
          Inicio
        </Link>
        <InstalarApp />
      </main>
      <Footer />
    </div>
  );
}
