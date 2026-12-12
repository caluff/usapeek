import type { Metadata } from "next"
import { CustomerRegisterForm } from "@/components/auth/auth-forms"
import { AuthShell } from "@/components/auth/auth-shell"
import { customerRegistrationDestination } from "@/lib/auth-utils"

export const metadata: Metadata = {
  title: "Crear cuenta",
  description:
    "Crea tu cuenta de USAPEEK para guardar favoritos, administrar tus direcciones y consultar tus pedidos en un solo lugar.",
  robots: { index: false, follow: false },
}
export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>
}) {
  const next = customerRegistrationDestination((await searchParams).next)
  return (
    <AuthShell
      eyebrow="Registro"
      title="Crea tu cuenta"
      description={
        next === "/account/sell"
          ? "Crea tu cuenta para continuar con la solicitud de vendedor."
          : "Guarda tus datos de cliente sin perder la posibilidad de navegar y comprar como invitado."
      }
    >
      <CustomerRegisterForm next={next} />
    </AuthShell>
  )
}
