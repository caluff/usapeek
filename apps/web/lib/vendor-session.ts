import { readFileSync } from "node:fs"
import { join } from "node:path"
import { handoffDocument } from "@usapeek/ui/handoff-document"

const logo = readFileSync(join(process.cwd(), "public/branding/logo-full.svg"), "utf8")

export function vendorSessionCallbackUrl(value: string | undefined) {
  try {
    const url = new URL(value ?? "")
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
    if ((url.protocol !== "https:" && !(local && url.protocol === "http:")) || url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null
    return new URL("/auth/storefront", url.origin).toString()
  } catch { return null }
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!)
}

export function vendorSessionDocument(callback: string, code: string, nonce: string) {
  if (!/^[a-f0-9]{64}$/.test(code) || !/^[a-f0-9]{32}$/.test(nonce)) throw new Error("invalid_vendor_session")
  return handoffDocument({
    nonce,
    logo,
    title: "Abriendo tu panel de vendedor",
    content: `
      <div class="indicator" aria-hidden="true" hidden></div>
      <div role="status" aria-atomic="true"></div>
      <form method="post" action="${escapeHtml(callback)}">
        <input type="hidden" name="code" value="${code}">
        <button type="submit">Continuar al panel</button>
      </form>
      <div id="retry" hidden><a class="primary" href="/auth/vendor">Reintentar</a></div>
      <div id="back"><a href="/account/sell">Volver a Mi tienda</a></div>
      <script nonce="${nonce}">
        const form = document.forms[0]
        const heading = document.querySelector("h1")
        const status = document.querySelector('[role="status"]')
        const indicator = document.querySelector(".indicator")
        const retry = document.getElementById("retry")
        const back = document.getElementById("back")
        form.hidden = back.hidden = true
        indicator.hidden = false
        status.setAttribute("aria-label", heading.textContent)

        function recover(failed) {
          clearTimeout(timer)
          indicator.hidden = true
          if (failed) heading.textContent = "No pudimos abrir tu panel"
          status.removeAttribute("aria-label")
          const message = document.createElement("p")
          message.textContent = failed
            ? "Vuelve a intentarlo para iniciar un nuevo acceso."
            : "Está tardando más de lo habitual. Puedes esperar o volver a intentarlo."
          status.replaceChildren(message)
          retry.hidden = back.hidden = false
        }

        const timer = setTimeout(() => recover(false), 10000)
        document.addEventListener("securitypolicyviolation", event => {
          if (event.effectiveDirective === "form-action") recover(true)
        })
        window.addEventListener("pageshow", event => {
          if (event.persisted) recover(true)
        })
        try { form.submit() } catch { recover(true) }
      </script>`,
  })
}
