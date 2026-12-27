import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { VendorSessionConsumeResponse } from "@usapeek/api/auth-contracts";
import { handoffDocument } from "@usapeek/ui/handoff-document";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { createVendorSdk, setVendorVerification } from "@/lib/auth-sdk";
import { finishVendorToken } from "@/lib/auth-login";
import { STOREFRONT_SESSION_COOKIE, storefrontSessionCode, trustedStorefrontOrigin } from "@/lib/storefront-session";
import { sellerApplicationUrl } from "@/lib/storefront-url";

const logo = readFileSync(join(process.cwd(), "public/branding/logo-full.svg"), "utf8");

// Chrome checks the entire redirect chain against Store's vendor-only form-action.
// Finish the form navigation here so returning to Store is a separate user action.
function handoffFailure() {
  const application = sellerApplicationUrl();
  const nonce = randomBytes(16).toString("hex");
  const html = handoffDocument({
    nonce,
    logo,
    title: "No pudimos abrir tu panel",
    content: application
      ? `<p>No pudimos confirmar tu acceso de vendedor. Vuelve a intentarlo desde tu cuenta.</p>
         <div><a class="primary" href="${new URL("/auth/vendor", application)}">Reintentar</a></div>
         <a href="${application}?vendor=unavailable">Volver a Mi tienda</a>`
      : `<p>Inicia sesión en el panel para continuar.</p>
         <a class="primary" href="/seller/login">Iniciar sesión</a>`,
  });
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy": `default-src 'none'; style-src 'nonce-${nonce}'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'`,
    },
  });
}

export async function POST(request: NextRequest) {
  if (!trustedStorefrontOrigin(request.headers.get("origin"), process.env.NEXT_PUBLIC_STOREFRONT_URL)) return new Response("Forbidden", { status: 403, headers: { "Cache-Control": "no-store" } });
  if (!request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")) return handoffFailure();
  const code = storefrontSessionCode(await request.text());
  if (!code) return handoffFailure();
  // A relative Location preserves the public origin even behind a reverse proxy.
  // The short-lived HttpOnly cookie keeps the code out of URLs and browser history.
  const response = new NextResponse(null, { status: 303, headers: { Location: "/auth/storefront" } });
  response.cookies.set(STOREFRONT_SESSION_COOKIE, code, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/auth/storefront", maxAge: 60 });
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}

export async function GET() {
  const store = await cookies();
  const code = store.get(STOREFRONT_SESSION_COOKIE)?.value;
  store.set(STOREFRONT_SESSION_COOKIE, "", { path: "/auth/storefront", maxAge: 0 });
  const sdk = createVendorSdk();
  if (!code || !/^[a-f0-9]{64}$/.test(code) || !sdk) return handoffFailure();
  let result: VendorSessionConsumeResponse;
  try {
    result = await sdk.client.fetch<VendorSessionConsumeResponse>("/auth/vendor-session/consume", { method: "POST", body: { code }, cache: "no-store" });
  } catch { return handoffFailure(); }
  if (result.status === "verification_required") {
    await setVendorVerification({ token: result.token, email: result.email });
    try {
      await createVendorSdk(result.token)?.auth.verification.request({ entity_id: result.email, entity_type: "email", metadata: { actor_type: "member" } });
    } catch { /* The verification page supports requesting a new code. */ }
    redirect("/seller/verify-email?next=%2Fseller");
  }
  await finishVendorToken(result.token, "/seller");
  return handoffFailure();
}
