import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Modo demo en un deploy de prueba de Netlify (ver lib/demo/activo.ts).
  // Se fija en el build: vacío en cualquier build normal.
  env: { DEMO_DEPLOY: process.env.DEMO_DEPLOY === "1" ? "1" : "" },
  experimental: {
    serverActions: {
      // la importación masiva envía las filas del archivo como payload
      bodySizeLimit: "6mb",
    },
  },
};

export default nextConfig;
