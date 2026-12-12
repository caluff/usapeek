import type { Metadata } from "next";
import { Suspense } from "react";
import {
  StripeAccountCard,
  StripeAccountSkeleton,
} from "@/features/stripe-connect/account-card";

export const metadata: Metadata = {
  title: "Configuración de cobros",
  description: "Revisa la configuración de Stripe Connect de tu tienda en USAPEEK.",
};

async function PaymentAccount({
  searchParams,
}: {
  searchParams: Promise<{ returned?: string; refresh?: string }>;
}) {
  const { returned, refresh } = await searchParams;
  return (
    <StripeAccountCard returned={returned === "1"} needsNewLink={refresh === "1"} />
  );
}

export default function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ returned?: string; refresh?: string }>;
}) {
  return (
    <div className="max-w-4xl space-y-6">
      <p className="text-sm text-muted-foreground">
        Estados Unidos · USD
      </p>
      <Suspense fallback={<StripeAccountSkeleton />}>
        <PaymentAccount searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
