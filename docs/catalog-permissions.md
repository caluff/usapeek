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

## Preparación supervisada de catálogo

**Supervisado** permite añadir ofertas a fichas publicadas. Para impedirlo
durante la preparación, incluir el ID de la solicitud de alta (`vapp_…`) en
`CATALOG_PREPARATION_APPLICATION_IDS`. La lista admite varios IDs separados
por comas. Conservar los de otras tiendas. Sin la variable o con una lista
vacía, se mantiene el funcionamiento habitual.

La protección obliga a revisión manual aunque haya una autorización previa,
rechaza conceder **Autorizado** y bloquea ofertas nuevas sobre fichas
publicadas, tanto individuales como por lote. El rechazo no guarda una oferta
pendiente. La confirmación explícita de una ficha por el operador sí la
publica con sus ofertas iniciales. Durante la preparación dejar pendientes
las confirmaciones, incluidas las de variantes con oferta inicial.

La API protegida impide añadir o aumentar unidades, crear una colección o
sesión de pago y completar carritos que contengan una oferta de la tienda,
incluso con Connect activo. También se comprueba dentro del flujo de
finalización de Mercur. El comprador puede quitar la línea afectada. Los
carritos de otras tiendas siguen operativos. No se cancelan compras previas.

**Límite importante.** Esta opción no retira publicaciones ni congela precios
o existencias de ofertas previas. Una oferta aceptada por una réplica antigua
puede seguir visible en todas. Una réplica sin protección también puede
aceptar el carrito y el pago o publicar altas con una autorización persistente.
No usar una escritura real como prueba de la protección.

### Alcance y condiciones para invitar

Sobre `8fc6073` solo cambian la API y el worker que comparte su código. No
se añade ninguna migración, dependencia ni cambio de Store, Vendor, Admin,
Stripe o políticas globales. El despliegue existente de la API ejecuta
`pnpm db:migrate`. Comprobar que no arrastre migraciones ajenas al piloto.
Desplegar ambos servicios con la misma revisión. Para probar únicamente
tiendas nuevas, dejar fuera el ID de la tienda del
propietario. No hace falta suspenderla ni cambiar su permiso. Su catálogo
conserva el comportamiento habitual, sin la protección del piloto.

Antes de invitar, acordar participantes, responsable de revisión, duración,
material publicable y quién autoriza el fin de la prueba. Verificar el
acceso a cada réplica, el circuito de correo y almacenamiento del entorno
y que el operador pueda revisar solicitudes, permisos y ofertas. La
invitación requiere autorización independiente. No activar el registro
nativo de vendedores ni compartir credenciales. Cada participante usa su
propia cuenta, verifica el correo y envía la solicitud desde Mi tienda.
Se requieren teléfono válido y dirección comercial de Estados Unidos,
datos del responsable, nombre de tienda disponible, descripción de al menos
20 caracteres, tipo y descripción de actividad, razón social si es empresa,
categoría o sugerencia, moneda admitida y aceptación de términos. Para el
piloto usar USD e imágenes aptas para acceso público por URL.
El envío de la solicitud permite identificar el ID antes de aprobar.
No prometer ventas durante la carga. Dejar las propuestas sin confirmar.

**Decisiones pendientes antes de operar**

- Autorizar la versión y la ventana de despliegue de API y worker, con
  responsable de comprobar cada proceso y de interrumpir la prueba si falla.
- Elegir los vendedores nuevos y autorizar las invitaciones. Mantener al
  propietario fuera del piloto salvo decisión expresa de incorporarlo con
  el procedimiento para tiendas ya aprobadas.
- Designar quién aprueba las altas y quién revisa el catálogo. Acordar la
  fecha de cierre y el destino de las propuestas. Publicar fichas y habilitar
  ventas requieren decisiones separadas.

### Tienda ya aprobada

1. Con acceso de operador, identificar la solicitud aprobada y comprobar en
   `GET /admin/vendor-applications/:id` que `application.status` es `approved`,
   `approval_state` es `complete` y `seller.id` coincide con la tienda. Usar
   el ID de solicitud en la variable y el de tienda en las consultas. Si no
   existe el vínculo privado con el almacén, no habilitar la carga.
2. Revisar todas las páginas de `GET /admin/offers?seller_id=…`, las fichas
   que envió la tienda y sus cambios pendientes. Para una prueba sin ninguna
   exposición, usar una tienda sin ofertas ni publicaciones anteriores.
   Si ya hay actividad comercial, detener la incorporación y usar otra
   tienda de prueba. No retirar ofertas, suspender ventas ni despublicar
   fichas compartidas. Revisar también las propuestas anteriores antes de
   permitir cualquier confirmación.
3. Solo si está autorizada la interrupción temporal de esa tienda sin
   actividad, comprobar que está `open`, suspenderla con
   `POST /admin/sellers/:id/suspend` y cuerpo `{}` y comprobar `suspended`.
   No reactivar una tienda suspendida por otro motivo. Esperar
   a que terminen las escrituras en curso y repetir el inventario anterior.
   Mantener detenidas las aprobaciones administrativas para esa tienda.
4. Guardar `{"mode":"supervised"}` en
   `POST /admin/sellers/:id/catalog-permission`, incluso si el panel ya
   muestra Supervisado. Configurar el ID y verificar todas las réplicas como
   se indica abajo. Si aparece una oferta, un producto publicado o una
   réplica sin protección, no abrir la tienda para la prueba. La suspensión
   y su levantamiento emiten eventos de Mercur. Verificar los destinatarios
   y automatizaciones del entorno antes de autorizar esas operaciones.
5. Una vez comprobada la protección, levantar únicamente la suspensión de
   esta operación con `POST /admin/sellers/:id/unsuspend` y cuerpo `{}`.
   Verificar `open`, repetir la lectura del permiso y recién entonces
   permitir la carga.

### Tienda nueva

1. Mantener la solicitud en `submitted` mientras se agrega su ID exacto a la
   lista en API y worker. Preservar los IDs de los pilotos activos durante
   toda la transición. No aprobar mientras queden réplicas antiguas, trabajos
   en curso de esa versión o configuraciones discrepantes.
2. **Antes de aprobar**, consultar en cada API con un operador autorizado
   `GET /admin/vendor-applications/<vapp_id>`. Exigir HTTP 200, el ID y
   estado esperados y `X-Catalog-Preparation-Configured: yes`. La cabecera
   verifica la configuración para esa solicitud concreta. Si falta, vale
   `no` o no se puede identificar cada proceso, dejarla pendiente. Verificar
   también los workers como se indica abajo.
3. Aprobar únicamente la solicitud de tienda. El alta crea la tienda, la
   membresía y el almacén. Comprobar inmediatamente la protección efectiva
   por tienda y verificar que no existan ofertas previas. Si alguna réplica
   falla, interrumpir la carga y aislar únicamente la tienda afectada con
   autorización. No confiar en que el vendedor todavía no haya entrado al
   panel. La aprobación ya le permite acceder.

### Comprobación por réplica

- Verificar en el inventario de procesos la versión y la variable efectiva
  de cada API y worker, incluidos los procesos que se incorporen después.
  Un worker sin HTTP se comprueba por su versión y configuración de ejecución.
- En cada API consultar directamente con un operador con `seller.read`
  `GET /admin/catalog-permissions?seller_ids[]=<seller_id>` con una sola
  tienda. Registrar qué instancia respondió, versión, hora y resultado
  sin guardar credenciales. Repetir peticiones al balanceador sin identificar
  la instancia no acredita cobertura. Si no se puede comprobar cada réplica,
  no habilitar la prueba.
- Exigir HTTP 200, el ID esperado, `mode: supervised`, la cabecera
  `X-Catalog-Preparation: active` y `X-Catalog-Stored-Mode: supervised`.
  El primer valor comprueba la asociación efectiva con el almacén. El segundo
  es el modo que regiría al quitar la protección, incluido el predeterminado.
  `inactive`, cabeceras ausentes en una consulta individual o un permiso
  persistente `authorized` impiden continuar. Un ID incorrecto no protege.
  Verificar también una tienda de control ajena a la lista con `inactive`
  y su permiso habitual.

### Reversión

Si la solicitud sigue pendiente, dejarla sin aprobar y retirar solo su ID.
Para una tienda abierta, antes de quitar el ID o volver al código anterior,
interrumpir las escrituras como en el paso 3 de tienda ya aprobada y guardar
`supervised`. Al volver a una versión sin protección, aplicar la precaución
a **todas** las tiendas del piloto. Verificar el permiso en cada réplica,
retirar solo los IDs afectados en API y worker y esperar a que termine la
transición. En la versión con diagnóstico comprobar `inactive` y `supervised`.
En versiones anteriores comprobar la versión directamente y el modo con la
misma lectura admin. La ausencia de cabeceras por sí sola no prueba la versión.

Las propuestas siguen pendientes. Las ofertas sobre fichas publicadas y los
pagos de carritos previos pueden volver a admitirse desde la primera réplica
sin protección. Si debe mantenerse el aislamiento, no reabrir la tienda
hasta restaurar y verificar la protección.
Si se termina el piloto, revisar el inventario y obtener autorización para
reanudar el funcionamiento normal. No conceder publicación automática al revertir.

### Carga y comprobación

1. En Vendor → Configuración → Envíos (`/seller/settings/shipping`), elegir
   **Crear perfil**, completar **Nombre del perfil** y pulsar **Crear perfil**.
   Si ya hay un perfil adecuado, reutilizarlo. Crear el perfil no configura
   por sí solo destinos ni tarifas. Verificar un único almacén y un perfil
   activo. Para preparar catálogo no hacen falta tarifa, recogida ni Connect.
2. En Catálogo → Crear producto, completar detalles e imágenes, organización
   y variantes. Elegir el perfil e introducir precio en USD y existencias.
   **Guardar producto** envía a revisión. Salir antes de guardar descarta los
   cambios locales. Volver a entrar y verificar **Pendiente de aprobación**,
   fotos, precio y stock. La edición de contenido genera una solicitud de
   cambio pendiente. El título original puede seguir figurando hasta la
   revisión. Solo puede haber una solicitud de cambio activa por ficha.
3. Comprobar que la propuesta y sus ofertas quedan fuera del listado,
   búsqueda y detalle públicos. En pruebas aisladas comprobar también que
   añadir al carrito por ID de oferta falla y que otra tienda conserva sus
   ofertas y el acceso al carrito.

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

### Ensayo local de transición

Se probaron dos procesos HTTP locales con la misma base desechable. Uno
ejecutaba la API anterior (`c9cac1b`, idéntica a la de `8fc6073`) y otro la
versión protegida. Se usaron almacenamiento simulado y notificaciones
locales. Los dos ensayos complementarios usaron un navegador desechable
y el proveedor de pagos local, respectivamente.

| Situación | Resultado observado |
| --- | --- |
| Solicitud nueva durante el despliegue | La versión anterior omitió la cabecera de configuración y la nueva indicó `yes`. Antes de aprobar, ambas rechazaron el acceso al panel (401). |
| Tienda aprobada sin ofertas | Durante la suspensión, ambas réplicas rechazaron crear productos (403). Tras reabrir y activar la protección, se guardaron dos variantes con fotos, precios y stock. Persistieron los cambios de precio y stock. |
| Edición de título | La primera solicitud quedó pendiente (202). La segunda se rechazó (400) mientras la primera seguía activa. |
| Propuesta pendiente | Ambas versiones devolvieron listas vacías, detalle de ficha y oferta 404 y carrito 400. Seguía oculta tras retirar el ID. |
| Permiso persistente autorizado | La réplica protegida exigió revisión. La anterior publicó una ficha que la protegida devolvió con 200. |
| Permiso persistente supervisado | La réplica protegida rechazó la oferta sobre la ficha publicada (400). La anterior la creó (201). |
| Oferta ya creada | Ambas la listaron y devolvieron el detalle (200). El carrito falló en la protegida (400) y funcionó en la anterior (200). Retirar el ID permitió añadirla (200) y reactivarlo volvió a bloquearla (400). |
| Store → Vendor en `8fc6073` | Con sesión de cliente verificada, una tienda protegida después del alta y otra antes del alta entraron al panel, guardaron y reabrieron una ficha con imagen, precio y stock, y enviaron una edición. Cada ficha siguió propuesta y su cambio quedó pendiente. La tienda de control permaneció abierta y fuera del piloto. |
| Connect activo simulado | Con una sesión de pago creada antes de activar la protección, fallaron añadir, aumentar cantidad, crear colección o sesión de pago, completar por HTTP y completar por flujo interno. No hubo autorización, pedido ni reserva. Otra tienda completó su compra. Tras quitar el ID se pudo completar el carrito previo. |

Para repetir los controles HTTP, ejecutar por separado las suites
`vendor-onboarding.spec.ts`, `catalog-permission.spec.ts` y
`checkout-lifecycle-regression.spec.ts` con el entorno aislado de sus
cabeceras. Los ensayos de navegador y de dos procesos fueron locales y
complementarios. No se comprobó la configuración de tiendas reales ni se
ejecutaron pagos externos.
