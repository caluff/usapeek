# Permiso de catálogo por tienda

En Admin → Tiendas (`/dashboard/stores`), la columna **Permiso de catálogo**
permite elegir **Supervisado** o **Autorizado** y guardar el cambio. El mismo
control está en el detalle de la tienda. Requiere un operador con permiso
`seller.update`; la lectura requiere `seller.read`.

| Modo        | Productos nuevos                                       | Cambios nuevos                                                           |
| ----------- | ------------------------------------------------------ | ------------------------------------------------------------------------ |
| Supervisado | Quedan propuestos para revisión del admin.             | Se conserva el producto actual hasta la aprobación del admin.            |
| Autorizado  | Se publican mediante la confirmación nativa de Mercur. | Se confirman y aplican mediante el flujo nativo, sin revisión del admin. |

Todas las tiendas empiezan en Supervisado. Conceder el permiso no aprueba
solicitudes que ya estaban pendientes. Revocarlo vuelve a exigir revisión para
las solicitudes siguientes; no revierte publicaciones anteriores. Una solicitud
en curso termina bajo el permiso vigente al obtener su lock; el cambio de
permiso espera ese mismo lock.

La autorización cubre contenido, categorías admitidas, imágenes propias,
variantes y atributos de los productos que la tienda ya puede editar. El catálogo
publicado es compartido: también puede abarcar productos publicados accesibles
a esa tienda. No concede acceso a productos privados de otra tienda ni evita
validaciones de imágenes, combinaciones, membresía, estado operativo o RBAC.
Eliminar un producto completo conserva el comportamiento nativo anterior.
La oferta inicial con precio e inventario se puede guardar junto con la
propuesta. Al publicar la ficha pueden quedar visibles esas ofertas aunque la
tienda todavía no tenga Stripe Connect.

## Preparación supervisada de tiendas nuevas

**Supervisado** por sí solo permite añadir una oferta a una ficha publicada.
Para un piloto de carga sin esa exposición, usar la protección adicional
únicamente con solicitudes nuevas y antes de aprobar las tiendas.

1. Copiar el ID de cada solicitud pendiente (`vapp_…`). Configurar
   `CATALOG_PREPARATION_APPLICATION_IDS` en API y worker con esos IDs exactos
   separados por comas. Esperar a que todas las réplicas tengan la misma
   configuración y versión antes de aprobar. Sin la variable o con la lista
   vacía se conserva el funcionamiento habitual. Un ID incorrecto no protege
   la tienda. La asociación usa el registro privado de su almacén. Si no se
   puede verificar el ID en todas las réplicas, dejar la solicitud pendiente.
2. Aprobar solo la solicitud de tienda. El alta crea automáticamente la
   tienda, la membresía y el almacén. Comprobar **Supervisado** en Admin →
   Tiendas. Es el valor predeterminado y por sí solo no demuestra que el ID
   esté incluido. Verificar también el ID en la configuración de cada réplica.
   Durante la preparación prevalece sobre un permiso automático previo y
   se rechaza cambiar a **Autorizado**. La API rechaza crear ofertas sobre
   fichas publicadas, tanto individuales como por lote. El rechazo no crea
   una oferta pendiente. Para vender en esa ficha habrá que volver a crear
   la oferta cuando termine la preparación. Si una propuesta de variante
   sobre una ficha publicada incluye una oferta inicial, esperar también
   hasta entonces para confirmarla. Las ofertas existentes no se retiran ni
   se congelan. No usar esta opción para ocultar una tienda que ya vende.
3. En Vendor → Configuración → Envíos (`/seller/settings/shipping`), elegir
   **Crear perfil**, completar **Nombre del perfil** y pulsar **Crear perfil**.
   Si ya hay un perfil adecuado, reutilizarlo. Crear el perfil no configura
   por sí solo destinos ni tarifas.
   Verificar un único almacén y un perfil activo antes de empezar la ficha.
   Para preparar catálogo no hacen falta tarifa, recogida ni Connect.
4. En Catálogo → Crear producto, completar detalles e imágenes, organización
   y variantes. Elegir el perfil e introducir precio en USD y existencias.
   **Guardar producto** envía a revisión. Salir antes de guardar descarta los
   cambios locales. Volver a entrar y verificar **Pendiente de aprobación**,
   fotos, precio y stock. Comprobar como visitante que la ficha y las ofertas
   no aparecen en lista, búsqueda ni detalle. Comprobar que añadir al carrito
   por ID de oferta también falla. Una confirmación explícita del
   operador sí publica el producto. Dejarla pendiente durante el piloto.
5. Para terminar, guardar el permiso persistente en `supervised` antes de
   quitar el ID si pudo haber una autorización anterior. Usar la ruta admin
   indicada abajo si el panel ya muestra el permiso efectivo. Retirar solo
   ese ID en API y worker y comprobar el estado en todas las réplicas.
   Las propuestas siguen pendientes hasta que el operador las confirme.
   Se vuelve a permitir añadir ofertas a fichas ya publicadas.

**Imágenes.** La carga admite hasta seis PNG, JPEG o WebP y un total de
5 MiB por envío. Las URL de imagen y miniatura admiten hasta 2048 caracteres.
Para una ficha nueva, usar las URL exactas que devuelve la carga de esa
tienda. No se admiten enlaces arbitrarios ni cargas de otra tienda. Las fotos
iniciales de cada variante deben figurar también en la galería del producto.

La validación de propiedad controla qué imágenes se pueden asociar a la ficha.
Los archivos se cargan con acceso público. Quien conozca la URL puede abrirla
incluso antes de la aprobación. Si se abandona la edición, falla el guardado o
se quita una foto de la ficha, el archivo puede seguir accesible. Usar solo
material apto para publicación, sin información privada ni contenido bajo embargo.

## Backend y contratos

- El módulo privado `catalogPermission` guarda `seller_id`, `mode` y el operador
  `changed_by`, con timestamps. La ausencia de una fila significa Supervisado;
  un fallo de lectura se propaga y no se presenta como un permiso conocido.
- El permiso no se obtiene de `seller.metadata`: editar el perfil no permite
  concederse autorización. La tabla tiene RLS y no concede permisos a PUBLIC,
  `anon` o `authenticated`; los clientes usan las rutas autenticadas del backend.
- `GET /admin/catalog-permissions?seller_ids[]=…` devuelve
  `{ catalog_permissions: [{ seller_id, mode }] }`, con un máximo de 100 IDs.
- `POST /admin/sellers/:id/catalog-permission` acepta exclusivamente `{ mode }`
  y devuelve `{ catalog_permission: { seller_id, mode } }`.
- `GET /vendor/catalog-permission` lee únicamente el permiso de la tienda activa.
- Los contratos públicos derivan de Zod y se exportan desde
  `@usapeek/api/catalog-permission-contracts`. Generación y comprobación:
  `pnpm --filter @usapeek/api catalog:contracts:generate` y
  `pnpm --filter @usapeek/api catalog:contracts:check`.

Los wrappers reutilizan creación, staging, confirmación, auditoría y compensación
nativos. No registran nuevos hooks ni desactivan la revisión global de Mercur.
El permiso y las escrituras de cada tienda comparten lock; las ediciones también
bloquean el producto compartido para revalidar combinaciones antes de aplicar
cambios concurrentes de distintas tiendas.

## Migración y verificación

La migración nativa `Migration20261003173018` crea la tabla y el índice único
por tienda, con RLS y ACL privados. Debe aplicarse mediante Medusa antes de usar
los nuevos endpoints. El progreso registra si fue aplicada al entorno habitual.

`packages/api/integration-tests/http/catalog-permission.spec.ts` verifica los
flujos HTTP, RBAC, publicación y auditoría nativas, variantes/atributos, imágenes,
revocación, solicitudes antiguas, catálogo compartido y concurrencia. Requiere
`CATALOG_PERMISSION_TESTS=disposable-local` y la infraestructura aislada descrita
en su cabecera; no debe ejecutarse contra la base habitual. No se añadieron
tests unitarios.

Los resultados ejecutados y sus límites se registran en
[progreso](develpment/development-progress.md).
