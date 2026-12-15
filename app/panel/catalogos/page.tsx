import { Footer } from "@/components/layout/Footer";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { exigirSuperadmin, type RolCatalogo } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { LogoutButton } from "@/components/layout/LogoutButton";
import { CatalogosAdmin } from "@/components/catalogs/CatalogosAdmin";

export const metadata = { title: "Tiendas, sucursales y usuarios — Admin" };

export type MiembroVista = {
  user_id: string;
  role: RolCatalogo;
  email: string | null;
  full_name: string | null;
  is_superadmin: boolean;
};

export type AdministradorVista = {
  id: string;
  email: string | null;
  full_name: string | null;
  titular: boolean;
  /** Reserva de emergencia: protegida e inactiva hasta despertarla. */
  dormida: boolean;
  soyYo: boolean;
};

export default async function AdminCatalogosPage() {
  const yo = await exigirSuperadmin();
  const supabase = await createClient();

  const [{ data: catalogos }, { data: miembros }, { data: perfiles }] =
    await Promise.all([
      supabase
        .from("catalogs")
        .select("id, slug, name, is_active, kind, created_at")
        .order("name"),
      supabase
        .from("catalog_members")
        .select("catalog_id, user_id, role"),
      supabase
        .from("profiles")
        .select("id, email, full_name, is_superadmin, is_active, is_titular")
        .order("email"),
    ]);

  const perfilPorId = new Map((perfiles ?? []).map((p) => [p.id, p]));
  const miembrosPorCatalogo: Record<string, MiembroVista[]> = {};
  for (const m of miembros ?? []) {
    const p = perfilPorId.get(m.user_id);
    (miembrosPorCatalogo[m.catalog_id] ??= []).push({
      user_id: m.user_id,
      role: m.role as RolCatalogo,
      email: p?.email ?? null,
      full_name: p?.full_name ?? null,
      is_superadmin: p?.is_superadmin ?? false,
    });
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex h-14 items-center gap-3 border-b border-linea bg-superficie px-4 sm:px-6">
        <Link
          href="/panel"
          className="flex items-center gap-1 text-sm text-texto-sec hover:text-texto"
        >
          <ChevronLeft size={16} />
          Volver
        </Link>
        <span className="text-sm font-semibold text-texto">
          Tiendas, sucursales y usuarios
        </span>
        <div className="ml-auto">
          <LogoutButton />
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
        <CatalogosAdmin
          catalogos={(catalogos ?? []).map((c) => ({
            ...c,
            kind: c.kind === "sucursal" ? ("sucursal" as const) : ("ecommerce" as const),
          }))}
          miembrosPorCatalogo={miembrosPorCatalogo}
          superadmins={(perfiles ?? [])
            .filter((p) => p.is_superadmin && p.is_active)
            .map((p) => p.email)
            .filter((e): e is string => !!e)}
          administradores={(perfiles ?? [])
            .filter((p) => p.is_superadmin && (p.is_active || p.is_titular))
            .map((p) => ({
              id: p.id,
              email: p.email,
              full_name: p.full_name,
              titular: !!p.is_titular,
              dormida: !p.is_active,
              soyYo: p.id === yo.id,
            }))
            .sort((a, b) => Number(a.dormida) - Number(b.dormida) || Number(b.titular) - Number(a.titular))}
        />
      </main>
      <Footer />
    </div>
  );
}
