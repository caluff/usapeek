"use client";

import { LoaderCircle } from "lucide-react";
import Image from "next/image";
import { useActionState } from "react";
import { loginAdminGoogleAction } from "@/app/auth/google/actions";
import { Button } from "@/components/ui/button";
import { INITIAL_AUTH_STATE } from "@/lib/auth-utils";

export function GoogleLoginForm({ next, link = false }: { next: string; link?: boolean }) {
  const [state, action, pending] = useActionState(loginAdminGoogleAction, INITIAL_AUTH_STATE);
  return (
    <form action={action} className="mt-4 space-y-3" aria-label={link ? "Vincular cuenta con Google" : "Acceder con Google"}>
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="link" value={String(link)} />
      <Button type="submit" variant="outline" className="h-11 w-full" disabled={pending} aria-disabled={pending}>
        {pending ? (
          <LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
        ) : (
          <Image src="/branding/google.png" alt="" width={20} height={20} className="size-5 shrink-0" />
        )}
        {pending ? "Conectando…" : link ? "Vincular Google a mi cuenta" : "Continuar con Google"}
      </Button>
      {state.message ? <p role="alert" className="text-sm text-destructive">{state.message}</p> : null}
    </form>
  );
}

