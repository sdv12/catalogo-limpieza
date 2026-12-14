/**
 * Carga web de SOLO LECTURA: cuánta gente a la vez aguanta un sitio.
 *   node web.mjs [url] [ruta,ruta]     (por defecto, la dirección de prueba)
 * Sube de a escalones y corta solo si hay más de 2% de errores.
 */
const BASE = (process.argv[2] ?? "https://pruebas--catalogo-arau.netlify.app").replace(/\/$/, "");
const RUTAS = (process.argv[3] ?? "/panel,/panel/aromas/ventas,/panel/aromas/productos,/panel/aromas/caja").split(",");
const ESCALONES = (process.env.PERSONAS ?? "5,20,50").split(",").map(Number);
const SEGUNDOS = Number(process.env.SEGUNDOS ?? 10);

console.log(`${BASE}\n${RUTAS.join("  ")}\n`);
for (const personas of ESCALONES) {
  const ts = [], estados = {};
  const fin = Date.now() + SEGUNDOS * 1000;
  await Promise.all(Array.from({ length: personas }, async (_, n) => {
    for (let i = n; Date.now() < fin; i++) {
      const t = performance.now();
      const e = await fetch(BASE + RUTAS[i % RUTAS.length], { redirect: "manual", signal: AbortSignal.timeout(15000) })
        .then(async (r) => { await r.arrayBuffer(); return r.status; }, () => "sin respuesta");
      ts.push(performance.now() - t);
      estados[e] = (estados[e] ?? 0) + 1;
    }
  }));
  ts.sort((a, b) => a - b);
  const p = (q) => Math.round(ts[Math.floor((ts.length - 1) * q)]);
  const malos = Object.entries(estados).filter(([k]) => !/^[23]/.test(k)).reduce((s, [, v]) => s + v, 0);
  console.log(`${String(personas).padStart(4)} a la vez  ${(ts.length / SEGUNDOS).toFixed(0).padStart(4)} por seg.  mitad ${p(0.5)} ms  95% ${p(0.95)} ms  peor ${p(1)} ms  ${JSON.stringify(estados)}`);
  if (malos / ts.length > 0.02) { console.log("Corto acá: demasiados errores."); process.exitCode = 1; break; }
}
