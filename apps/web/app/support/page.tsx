import type { Metadata } from "next"
import { SiteFooter } from "@/components/site-footer"

const SUPPORT_EMAIL = "carlosrafael@usapeek.com"

export const metadata: Metadata = {
  title: "Soporte",
  description: "Contacta con el equipo de soporte de usapeek por correo electrónico.",
}

export default function SupportPage() {
  return (
    <>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:py-16">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Soporte de usapeek
        </h1>
        <p className="mt-6 leading-7 text-muted-foreground">
          ¿Necesitas ayuda con un pedido o con tu cuenta? Escríbenos por correo.
        </p>
        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          className="inline-flex min-h-11 items-center rounded-sm font-semibold text-brand-accent-text underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          {SUPPORT_EMAIL}
        </a>
      </main>
      <SiteFooter />
    </>
  )
}
