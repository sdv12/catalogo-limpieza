/*
 * Service worker del panel. Hace dos cosas:
 * 1. Que se pueda instalar como app (celular y PC).
 * 2. Que los archivos de diseño (los de _next/static, que llevan un hash en el
 *    nombre, y los íconos) se guarden la primera vez y después carguen más rápido.
 *
 * A PROPÓSITO NO guarda páginas: el panel muestra clientes, deudas y caja, y
 * no queremos que esos datos queden guardados en una PC compartida. Sin
 * conexión se muestra /offline.html.
 * Al cambiar VERSION se borra lo guardado de versiones viejas.
 */
const VERSION = "panel-v1";
const OFFLINE = "/offline.html";

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(VERSION).then((c) => c.addAll([OFFLINE, "/iconos/icono-192.png"])).catch(() => {}),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((claves) => Promise.all(claves.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const pedido = e.request;
  if (pedido.method !== "GET") return;
  const url = new URL(pedido.url);
  if (url.origin !== self.location.origin) return;

  // Páginas: siempre a la red (datos al día). Sin conexión, la página de aviso.
  if (pedido.mode === "navigate") {
    e.respondWith(fetch(pedido).catch(() => caches.match(OFFLINE)));
    return;
  }

  // Archivos que no cambian de contenido: primero lo guardado.
  const fijo = url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/iconos/");
  if (fijo) {
    e.respondWith(
      caches.match(pedido).then(
        (guardado) =>
          guardado ||
          fetch(pedido).then((r) => {
            if (r.ok) {
              const copia = r.clone();
              caches.open(VERSION).then((c) => c.put(pedido, copia));
            }
            return r;
          }),
      ),
    );
  }
});
