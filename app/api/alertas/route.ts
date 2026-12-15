import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Registra que alguien esperó más de 5 s (lo manda VigiaCarga con
 * sendBeacon). Solo con sesión; la base limita la cantidad por persona.
 */
export async function POST(request: NextRequest) {
  const texto = await request.text().catch(() => "");
  if (texto.length > 1000) return new NextResponse(null, { status: 413 });
  let datos: { path?: unknown; ms?: unknown } = {};
  try {
    datos = JSON.parse(texto);
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  const path = typeof datos.path === "string" ? datos.path.slice(0, 200) : "";
  const ms = typeof datos.ms === "number" && Number.isFinite(datos.ms) ? Math.round(datos.ms) : NaN;
  if (!path.startsWith("/") || !(ms >= 5000)) return new NextResponse(null, { status: 400 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new NextResponse(null, { status: 401 });
  await supabase.rpc("registrar_alerta_lenta", { p_path: path, p_ms: Math.min(ms, 600000) });
  return new NextResponse(null, { status: 204 });
}
