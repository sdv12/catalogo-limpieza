"use client";

import { useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Card, CardBody } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Label, FieldError } from "@/components/ui/Field";

/** El botón aparece cuando Google está configurado en Supabase (ver NEXT_PUBLIC_LOGIN_GOOGLE). */
const LOGIN_GOOGLE = process.env.NEXT_PUBLIC_LOGIN_GOOGLE === "1";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirect") || "/panel";
  const errorParam = searchParams.get("error");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    errorParam === "sin-acceso"
      ? "Tu cuenta no tiene acceso al panel. Contactá a un administrador."
      : errorParam === "google-sin-cuenta"
        ? "Esa cuenta de Google no está habilitada. Pedile a un administrador que te dé de alta con ese mismo email."
        : errorParam === "google"
          ? "No se pudo entrar con Google. Probá de nuevo."
          : null,
  );
  const [conGoogle, setConGoogle] = useState(false);

  async function entrarConGoogle() {
    setError(null);
    setConGoogle(true);
    const supabase = createClient();
    const { error: e } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(redirectTo)}`,
        queryParams: { prompt: "select_account" },
      },
    });
    if (e) {
      setConGoogle(false);
      setError("No se pudo entrar con Google. Probá de nuevo.");
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const supabase = createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (signInError) {
      setLoading(false);
      setError("Email o contraseña incorrectos.");
      return;
    }

    router.refresh();
    router.replace(redirectTo);
  }

  return (
    <Card>
      <CardBody>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <Label htmlFor="email" requerido>
              Email
            </Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="password" requerido>
              Contraseña
            </Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <FieldError>{error}</FieldError>

          <Button type="submit" disabled={loading || conGoogle} className="mt-1 w-full">
            {loading ? "Ingresando…" : "Ingresar"}
          </Button>
        </form>

        {LOGIN_GOOGLE && (<>
        <div className="my-4 flex items-center gap-3 text-xs text-texto-tenue">
          <span className="h-px flex-1 bg-linea" />o<span className="h-px flex-1 bg-linea" />
        </div>
        <Button
          type="button"
          variante="secundario"
          className="w-full"
          disabled={loading || conGoogle}
          onClick={entrarConGoogle}
        >
          <svg aria-hidden viewBox="0 0 24 24" className="size-4">
            <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7Z" />
            <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z" />
            <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1Z" />
            <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9Z" />
          </svg>
          {conGoogle ? "Abriendo Google…" : "Entrar con Google"}
        </Button>
        </>)}
      </CardBody>
    </Card>
  );
}
