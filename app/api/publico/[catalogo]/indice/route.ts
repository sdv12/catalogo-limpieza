import { type NextRequest } from "next/server";
import { createPublicClient } from "@/lib/supabase/public";
import { corsHeaders, jsonPublico } from "@/lib/cors";

export const dynamic = "force-dynamic";

/**
 * Índice del catálogo para la carga incremental de las tiendas:
 * { version, total, productos: [[id, huella], ...] } en el orden del listado.
 * La tienda compara con su copia guardada y pide solo lo que cambió
 * (/productos?ids=...).
 */
export async function OPTIONS(req: NextRequest) {
  return new Response(null, { status: 204, headers: corsHeaders(req.headers.get("origin")) });
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ catalogo: string }> },
) {
  const origin = req.headers.get("origin");
  const { catalogo } = await params;
  const { data, error } = await createPublicClient().rpc("storefront_indice", { p_catalog_slug: catalogo });
  if (error || !data) {
    return jsonPublico({ error: "No se pudo obtener el índice" }, origin, { status: 502 });
  }
  return jsonPublico(data, origin, { maxAge: 60 });
}
