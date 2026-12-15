#!/usr/bin/env node
/**
 * ACCESO DE EMERGENCIA — solo para el desarrollador.
 *
 * Necesita la clave secreta del servidor (SUPABASE_SERVICE_ROLE_KEY en
 * .env.local), que no está en el panel: por eso nadie puede usarlo desde la
 * app. Sirve si alguien pierde el acceso o hay que despertar la cuenta de
 * reserva.
 *
 *   node --env-file=.env.local scripts/acceso-emergencia.mjs estado
 *   node --env-file=.env.local scripts/acceso-emergencia.mjs despertar <email> --si
 *   node --env-file=.env.local scripts/acceso-emergencia.mjs dormir <email> --si
 *   node --env-file=.env.local scripts/acceso-emergencia.mjs restaurar <email> --si
 *   node --env-file=.env.local scripts/acceso-emergencia.mjs proteger <email> --si
 *   node --env-file=.env.local scripts/acceso-emergencia.mjs clave <email> --si
 *   node --env-file=.env.local scripts/acceso-emergencia.mjs crear-reserva <email> --si
 *
 * La cuenta de reserva es un administrador general protegido y DORMIDO: con
 * la contraseña sola no entra. Se despierta con este script, se usa y se
 * vuelve a dormir. Las contraseñas nunca se muestran en pantalla: se guardan
 * en ~/acceso-emergencia-<fecha>.txt, legible solo por tu usuario.
 */
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";

const [accion, emailCrudo, ...resto] = process.argv.slice(2);
const email = emailCrudo?.trim().toLowerCase();
const confirmado = resto.includes("--si");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const clave = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !clave) {
  console.error("Faltan NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY. Usá: node --env-file=.env.local …");
  process.exit(1);
}
const s = createClient(url, clave, { auth: { persistSession: false } });

const salir = (m) => {
  console.error(m);
  process.exit(1);
};
const perfilDe = async (e) => {
  const { data, error } = await s.from("profiles").select("id, email, is_superadmin, is_active, is_titular").eq("email", e).maybeSingle();
  if (error) salir(error.message);
  if (!data) salir(`No hay ninguna cuenta con ${e}`);
  return data;
};
const actualizar = async (id, patch) => {
  const { error } = await s.from("profiles").update(patch).eq("id", id);
  if (error) salir(error.message);
};
const nuevaClave = () => "Res" + randomBytes(9).toString("base64url") + "!7";
const guardarClave = (e, pass) => {
  const archivo = join(homedir(), `acceso-emergencia-${new Date().toISOString().slice(0, 10)}.txt`);
  writeFileSync(archivo, `${e}  ->  ${pass}\n`, { mode: 0o600, flag: "a" });
  return archivo;
};

async function estado() {
  const { data, error } = await s
    .from("profiles")
    .select("email, full_name, is_superadmin, is_active, is_titular")
    .or("is_superadmin.eq.true,is_titular.eq.true")
    .order("email");
  if (error) salir(error.message);
  for (const p of data) {
    const marcas = [p.is_superadmin ? "admin general" : "sin nivel", p.is_titular ? "protegida" : null, p.is_active ? "activa" : "DORMIDA/inactiva"]
      .filter(Boolean)
      .join(" · ");
    console.log(`${p.email.padEnd(36)} ${marcas}`);
  }
}

if (accion === "estado") {
  await estado();
  process.exit(0);
}
if (!accion || !email) salir("Uso: estado | despertar | dormir | restaurar | proteger | clave | crear-reserva <email> --si");
if (!confirmado) salir(`Para ${accion} ${email} agregá --si al final.`);

switch (accion) {
  case "despertar": {
    const p = await perfilDe(email);
    if (!p.is_titular || !p.is_superadmin) salir("Solo se despiertan cuentas de reserva (protegidas y administradoras).");
    await actualizar(p.id, { is_active: true });
    console.log(`✓ ${email} despierta. Entrá, resolvé y después: dormir ${email} --si`);
    break;
  }
  case "dormir": {
    const p = await perfilDe(email);
    await actualizar(p.id, { is_active: false });
    console.log(`✓ ${email} dormida: no puede entrar hasta despertarla.`);
    break;
  }
  case "restaurar": {
    const p = await perfilDe(email);
    await actualizar(p.id, { is_superadmin: true, is_active: true });
    console.log(`✓ ${email} vuelve a ser administrador general y está activa.`);
    break;
  }
  case "proteger": {
    const p = await perfilDe(email);
    if (!p.is_superadmin) salir("Solo se protegen administradores generales.");
    await actualizar(p.id, { is_titular: true });
    console.log(`✓ ${email} protegida: nadie puede darla de baja desde el panel.`);
    break;
  }
  case "clave": {
    const p = await perfilDe(email);
    const pass = nuevaClave();
    const { error } = await s.auth.admin.updateUserById(p.id, { password: pass });
    if (error) salir(error.message);
    console.log(`✓ Contraseña nueva guardada en ${guardarClave(email, pass)}`);
    break;
  }
  case "crear-reserva": {
    const pass = nuevaClave();
    const { data, error } = await s.auth.admin.createUser({
      email, password: pass, email_confirm: true, user_metadata: { full_name: "Reserva de emergencia" },
    });
    if (error) salir(error.message);
    for (let i = 0; i < 10; i++) {
      const { data: p } = await s.from("profiles").select("id").eq("id", data.user.id).maybeSingle();
      if (p) break;
      await new Promise((r) => setTimeout(r, 300));
    }
    await actualizar(data.user.id, { full_name: "Reserva de emergencia", is_superadmin: true, is_titular: true, is_active: false });
    console.log(`✓ Reserva creada, protegida y dormida. Contraseña en ${guardarClave(email, pass)}`);
    break;
  }
  default:
    salir(`Acción desconocida: ${accion}`);
}
await estado();
