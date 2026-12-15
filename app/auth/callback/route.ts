import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Vuelta del login con Google: cambia el código por la sesión y entra al
 * panel. Solo funciona para cuentas que ya existen (el registro público
 * está cerrado en Supabase): una cuenta de Google desconocida vuelve al
 * login con un aviso.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const destino = url.searchParams.get("next") ?? "/panel";
  // solo rutas internas (evita redirigir a otro sitio)
  const seguro = destino.startsWith("/") && !destino.startsWith("//") ? destino : "/panel";
  const alLogin = (error: string) => {
    const u = url.clone();
    u.pathname = "/login";
    u.search = `?error=${error}`;
    return NextResponse.redirect(u);
  };

  if (url.searchParams.get("error")) {
    const desc = url.searchParams.get("error_description") ?? "";
    return alLogin(/sign ?ups? not allowed|signup/i.test(desc) ? "google-sin-cuenta" : "google");
  }
  const code = url.searchParams.get("code");
  if (!code) return alLogin("google");

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return alLogin("google");

  const u = url.clone();
  u.pathname = seguro.split("?")[0];
  u.search = seguro.includes("?") ? seguro.slice(seguro.indexOf("?")) : "";
  return NextResponse.redirect(u);
}
