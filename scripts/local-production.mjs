import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { parseEnv } from "node:util";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const host = "127.0.0.1";
const apps = [
  { name: "web", port: 3100, path: "/" },
  { name: "admin", port: 7100, path: "/login" },
  { name: "vendor", port: 7101, path: "/seller/login" },
].map((app) => ({ ...app, origin: `http://localhost:${app.port}` }));
const [web, , vendor] = apps;
const systemEnv = Object.fromEntries(
  Object.entries(process.env).filter(([name]) =>
    /^(PATH|PATHEXT|HOME|USERPROFILE|APPDATA|LOCALAPPDATA|SYSTEMROOT|WINDIR|SYSTEMDRIVE|COMSPEC|TEMP|TMP|TMPDIR|LANG|LC_ALL|NODE_EXTRA_CA_CERTS)$/i.test(
      name,
    ),
  ),
);
const children = new Set();
let stopping = false;

function readProductionProfile() {
  let env;
  try {
    env = parseEnv(readFileSync(join(root, ".env.prod"), "utf8"));
  } catch {
    throw new Error("No se pudo leer el archivo .env.prod de la raíz.");
  }
  if (env.USAPEEK_PROD_ENVIRONMENT !== "main") {
    throw new Error("USAPEEK_PROD_ENVIRONMENT debe ser main en .env.prod.");
  }
  const api = URL.parse(env.NEXT_PUBLIC_MEDUSA_BACKEND_URL ?? "");
  if (!api || api.href !== "https://api.usapeek.com/") {
    throw new Error(
      "NEXT_PUBLIC_MEDUSA_BACKEND_URL debe ser el origen HTTPS del API de main.",
    );
  }
  const publishableKey = env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY;
  if (!/^pk_[0-9a-f]{64}$/.test(publishableKey ?? "")) {
    throw new Error(
      "Falta la clave NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY de main en .env.prod.",
    );
  }
  const images = URL.parse(env.NEXT_PUBLIC_PRODUCT_IMAGE_URL ?? "");
  if (
    !images ||
    images.protocol !== "https:" ||
    images.username ||
    images.password ||
    images.search ||
    images.hash
  ) {
    throw new Error(
      "NEXT_PUBLIC_PRODUCT_IMAGE_URL debe ser la URL HTTPS de imágenes de main.",
    );
  }
  return { backend: api.origin, publishableKey, images: images.href };
}

function optionsFor(app, profile) {
  const cwd = join(root, "apps", app.name);
  const cli = createRequire(join(cwd, "package.json")).resolve(
    "next/dist/bin/next",
  );
  const env = {
    ...systemEnv,
    NODE_ENV: "production",
    USAPEEK_LOCAL_PROD: "true",
    NEXT_TELEMETRY_DISABLED: "1",
    // Next 16's @next/env skips applying app .env files when this is set.
    __NEXT_PROCESSED_ENV: "true",
    NEXT_PUBLIC_MEDUSA_BACKEND_URL: profile.backend,
    NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY:
      app === web ? profile.publishableKey : "",
    NEXT_PUBLIC_PRODUCT_IMAGE_URL: profile.images,
    NEXT_PUBLIC_SITE_URL: app.origin,
    NEXT_PUBLIC_VENDOR_URL: vendor.origin,
    NEXT_PUBLIC_STOREFRONT_URL: web.origin,
    NEXT_PUBLIC_GOOGLE_CALLBACK_URL: "",
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "",
    NEXT_PUBLIC_THEME_COOKIE_DOMAIN: "",
    RAILWAY_PUBLIC_DOMAIN: "",
    SERVER_ACTIONS_ALLOWED_ORIGINS: app.origin,
  };
  return { cwd, cli, env };
}

function runNext({ cli, cwd, env }, args) {
  if (stopping) throw new Error("Arranque interrumpido.");
  const child = spawn(process.execPath, [cli, ...args], {
    cwd,
    env,
    stdio: "inherit",
  });
  children.add(child);
  return new Promise((resolve, reject) => {
    child.once("error", () =>
      reject(new Error(`No se pudo iniciar Next en ${cwd}.`)),
    );
    child.once("close", (code) => {
      children.delete(child);
      if (code === 0 || stopping) resolve();
      else reject(new Error(`Next terminó con código ${code} en ${cwd}.`));
    });
  });
}

async function assertPortsAvailable() {
  for (const { port } of apps) {
    await new Promise((resolve, reject) => {
      const server = createServer();
      server.once("error", () =>
        reject(new Error(`El puerto local ${port} no está disponible.`)),
      );
      server.listen(port, host, () => server.close(resolve));
    });
  }
}

async function waitForApp({ port, path }) {
  for (let attempt = 0; attempt < 60 && !stopping; attempt++) {
    try {
      const response = await fetch(`http://${host}:${port}${path}`, {
        redirect: "manual",
        signal: AbortSignal.timeout(8000),
      });
      await response.body?.cancel();
      if (response.ok) return;
    } catch {
      // Next might still be starting.
    }
    await delay(1000);
  }
  if (!stopping) throw new Error(`El frontend local en ${port} no está listo.`);
}

async function checkMain({ backend, publishableKey }) {
  async function get(path) {
    const response = await fetch(new URL(path, backend), {
      redirect: "manual",
      signal: AbortSignal.timeout(15000),
      headers: { "x-publishable-api-key": publishableKey },
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(
        `main respondió HTTP ${response.status} en ${path.split("?")[0]}.`,
      );
    }
    return response;
  }

  const health = await get("/health");
  await health.body?.cancel();
  const { regions } = await (await get("/store/regions")).json();
  const region = regions.find(({ currency_code }) => currency_code === "usd");
  if (!region) throw new Error("La API de main no devolvió una región USD.");
  const providersPath = `/store/payment-providers?region_id=${encodeURIComponent(region.id)}`;
  const { payment_providers: providers } = await (
    await get(providersPath)
  ).json();
  console.log(
    "main en Railway: API saludable y región USD accesible con la clave de .env.prod.",
  );
  console.log(
    providers.some(
      ({ id, is_enabled }) =>
        id.startsWith("pp_stripe_") && is_enabled !== false,
    )
      ? "La región pública anuncia Stripe. El checkout local está bloqueado."
      : "La región pública de main no anuncia Stripe.",
  );
}

function stop() {
  stopping = true;
  for (const child of children) child.kill();
}

for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, stop);

try {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length === 1 && args[0] !== "--check")) {
    throw new Error("Uso: pnpm run prod [--check]");
  }
  const profile = readProductionProfile();
  if (args[0] === "--check") {
    await checkMain(profile);
  } else {
    await assertPortsAvailable();
    console.log(
      "Modo producción local. Los frontends usan la API real de main en Railway.",
    );
    console.log(
      "Las operaciones de cuenta y catálogo actúan en producción. El checkout local está bloqueado.",
    );
    const options = apps.map((app) => optionsFor(app, profile));
    for (const option of options) await runNext(option, ["build"]);
    const servers = Promise.race(
      options.map((option, i) =>
        runNext(option, [
          "start",
          "--hostname",
          host,
          "--port",
          String(apps[i].port),
        ]),
      ),
    );
    await Promise.race([servers, Promise.all(apps.map(waitForApp))]);
    if (!stopping) {
      for (const app of apps)
        console.log(`${app.name}: ${app.origin}${app.path}`);
      await servers;
    }
  }
} catch (error) {
  if (!stopping) {
    console.error(error.message);
    process.exitCode = 1;
  }
} finally {
  stop();
}
