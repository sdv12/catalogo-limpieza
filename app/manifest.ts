import type { MetadataRoute } from "next";

/** Para instalar el panel como app en el celular y en la PC. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/panel",
    name: "Panel de gestión",
    short_name: "Panel",
    description: "Ventas, caja, stock, precios y clientes de las tiendas online y las sucursales.",
    lang: "es-AR",
    dir: "ltr",
    start_url: "/panel?app=1",
    scope: "/",
    display: "standalone",
    background_color: "#f6f7f9",
    theme_color: "#ffffff",
    categories: ["business", "productivity"],
    icons: [
      { src: "/iconos/icono-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/iconos/icono-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/iconos/icono-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
