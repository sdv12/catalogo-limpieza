/**
 * MODO DEMO: el panel corre con datos inventados en memoria, sin tocar
 * Supabase (todos los clientes de Supabase pasan a ser el simulador).
 *
 * - Local:   DEMO_LOCAL=1 npm run dev        (nunca con NODE_ENV=production)
 * - Netlify: DEMO_DEPLOY=1 en el BUILD de un deploy de prueba (draft, no
 *            producción). next.config.ts lo fija en el bundle. Jamás usarlo
 *            en el deploy de producción: el panel dejaría de usar la base.
 */
export const DEMO_LOCAL =
  (process.env.DEMO_LOCAL === "1" && process.env.NODE_ENV !== "production") ||
  process.env.DEMO_DEPLOY === "1";

export const COOKIE_USUARIO_DEMO = "demo_usuario";
