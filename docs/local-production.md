# Producción local con Railway main

Desde la raíz del checkout principal:

```sh
pnpm run dev
pnpm run prod
```

`dev` conserva su configuración. `prod` lee exclusivamente el `.env.prod` raíz,
compila los tres frontends con `NODE_ENV=production` y los conecta por HTTPS a
la API real de Railway `main`. La compilación de los frontends necesita acceso
a Google Fonts. Ctrl+C detiene los procesos locales.

| Aplicación | URL                                |
| ---------- | ---------------------------------- |
| Storefront | http://localhost:3100              |
| Operador   | http://localhost:7100/login        |
| Vendedor   | http://localhost:7101/seller/login |

Los frontends escuchan solo en loopback. Usa `localhost` para los tres. Si tienes
`dev` y `prod` abiertos a la vez, usa perfiles de navegador distintos para que no
compartan cookies. Las acciones de cuenta, catálogo y operación usan datos
reales de `main`. El checkout de esta ejecución local está bloqueado en el
servidor del storefront.

## Configuración

Crea `.env.prod` en la raíz con `USAPEEK_PROD_ENVIRONMENT=main` y los valores
públicos de `main` para `NEXT_PUBLIC_MEDUSA_BACKEND_URL`,
`NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` y `NEXT_PUBLIC_PRODUCT_IMAGE_URL`.
Git ignora el archivo. Guarda las credenciales privadas de `main` en Railway.
El lanzador aísla los archivos `.env.local` de cada aplicación y configura en
localhost los tres orígenes, el traspaso al portal de vendedor y los orígenes de
Server Actions. El dominio compartido de cookies queda vacío. En esta ejecución
los paneles dejan que `main` seleccione el modo de informes financieros.

La API, el worker, la base de datos y Redis se ejecutan en Railway. Next recibe
únicamente la configuración pública necesaria para los frontends.

## Integraciones y verificación

- **Google OAuth.** Los callbacks de `main` terminan en los dominios públicos.
  La opción de Google está desactivada en los frontends locales para que la
  sesión no vuelva a otra aplicación. Un flujo localhost necesitaría registrar
  sus callbacks en el cliente OAuth correspondiente.
- **Correo.** Las acciones de cuenta van al backend real, que conserva Resend y
  crea los enlaces con sus dominios públicos. La comprobación no usa acciones
  que envíen correos.
- **Stripe y webhooks.** Se conserva la configuración de Railway. El storefront
  local omite la clave pública de Stripe y bloquea la creación de pagos y la
  finalización del carrito. Los webhooks de Stripe siguen en la API remota.
- **Búsqueda e imágenes.** Los frontends usan la búsqueda real del backend y
  las URLs de imágenes de `main`.

Para comprobar la selección de entorno sin arrancar los frontends, usa
`pnpm run prod --check`. Consulta por GET el estado de la API, la región y los
proveedores de pago anunciados.
