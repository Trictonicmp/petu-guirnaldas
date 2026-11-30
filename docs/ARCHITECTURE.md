# Project Architecture Map

> Living document. Read this **before** exploring the code. Update it in the same change whenever
> components, hooks, stores, services or domain modules are added, moved, renamed or change responsibility.
> Auto-generated import graph: [dependency-graph.mmd](./dependency-graph.mmd) (`bun run graph`).
> Verify layering/cycles: `bun run graph:check`.

**Stack:** React 19 + Vite + TypeScript, Fluent UI, TanStack Router, Zustand (persisted), opentype.js, tests with `bun test`.
**Purpose:** Configurator for a garland ("guirnalda") of up to `MAX_BANDERINES` (10) banderines (pennants): pick shape/design/color per slot, share via URL, export ZIP, send order by WhatsApp.

## Layers (allowed dependency direction →)

```mermaid
flowchart LR
  app --> components --> store --> domain
  components --> services --> domain
  components --> domain
  services --> config
```

`domain/` is pure (no React, no store, no services). Enforced by [.dependency-cruiser.cjs](../.dependency-cruiser.cjs).

## Module map

### app/
| File | Role | Depends on |
|---|---|---|
| `main.tsx` | Entry. Providers: `FluentProvider`, `OnboardingProvider`, `RouterProvider`; muestra el aviso informativo global. | router, OnboardingProvider, PrivacyNotice |
| `app/router.tsx` | TanStack router: `/` redirige a `/navidad-2026`; enlaces antiguos `/?g=...` van a `/dia-de-muertos-2026`. Carga diferida de editores y de `/$collectionSlug/pedido/$orderId`; `validateSearch` admite `p` y `g`. | GarlandPage, OrderPage, legacy/app/App |
| `app/GarlandPage.tsx` | Editor navideño y envío: restaura fotos locales, verifica hCaptcha, muestra animación y etapas de subida, explica los errores y conserva el borrador; guarda el pedido y ofrece abrir WhatsApp con el enlace. | designs, banderinPreview, draftPhotos, prepareOrderSubmission, submitOrder, garlandMessage, whatsapp, layeredGarlandStore, componentes |
| `app/OrderPage.tsx` | Vista de pedido de solo lectura: informa etapas de carga y fotos preparadas, orienta sobre errores y reintentos, muestra cada banderín y enlaces a originales, y avisa si hay fotos ausentes. Ctrl+S/Cmd+S genera el ZIP de producción sin botón; informa progreso y errores. No modifica el borrador del editor. | submitOrder, recoverOrder, banderinPreview, productionExport (carga diferida), garlandMessage, BanderinPreviewImage |

### components/
| Component | Role | Key deps |
|---|---|---|
| `PrivacyNotice` | Aviso informativo no modal y desplazable sobre almacenamiento, hCaptcha y fotos; se oculta mientras aparece la carga navideña y recuerda el cierre en localStorage (`petu-privacy-notice-v1`). No gestiona consentimiento ni reemplaza un aviso de privacidad completo. | collectionText |
| `garland/GarlandCarousel` | Carrusel de posiciones con miniaturas cacheadas; seleccionar, duplicar o solicitar eliminación; `scrollRequest` y `focusRequest` controlan navegación y foco | designs, layered, BanderinPreviewImage |
| `CollectionLoading` | Pantalla de carga navideña con GIF y alternativa Fluent; `GarlandPage` espera los diseños y al menos dos segundos después de cargar la animación, y la retira con un fundido | collectionText |
| `garland/GarlandOverview` | Vista completa de la guirnalda; props `slots, imports, onSelectPosition` | layered, BanderinPreviewImage |
| `garland/BanderinPreviewImage` | Imagen de un banderín desde `getBanderinPreviewUrl`; conserva la anterior mientras genera la nueva y opcionalmente indica la carga y ofrece reintentar errores | banderinPreview, collectionText |
| `editor/LayerEditor` | Editor por capas controlado (`imports, designId, overrides, header, onDesignChange, onOverridesChange`): selección de diseño con vista previa y botón para pasar a personalización, tabs Fluent Colores/Texto/Foto según las capas y opción de volver a elegir diseño; vista SVG con tiradores de foto, controles de color o patrón, recordatorios opcionales y panel móvil del 55% de la pantalla limitado a la altura visible al abrir el teclado | designs, compose, photoFrame, palettes, template/overrides, banderinPreview, photoImport |
| `help/HelpDialog` | Help dialog; `open, onClose, onReplayTutorial` | helpTopics |
| `onboarding/OnboardingProvider` | Tutorial de Navidad: introducción, agregar, elegir diseño, personalizar colores/texto/foto, finalizar, acciones del carrusel, progreso y pedido. El editor omite las pestañas no disponibles y permite cambiar de pestaña durante la guía. Exports `OnboardingStep`, `OnboardingProvider`, `useOnboarding`, `useOnboardingTarget(step)` | collectionText, onboardingStore |

### store/ (Zustand)
| Store | State / actions | Persistence |
|---|---|---|
| `layeredGarlandStore.useLayeredGarlandStore` | `slots: LayeredSlot[]` (10), `orderNumber`; `addItem`, `setDesign`, `setOverrides`, `duplicateItem`, `removeItem`, `resetGarland`, `setOrderNumber` | Zustand `persist`, clave `petu-garland-layers`, versión 3; migra las fuentes retiradas y guarda referencias a fotos en IndexedDB, no los datos de imagen en localStorage |
| `onboardingStore.useOnboardingStore` | `hasCompleted`, `setHasCompleted` | key `petu-onboarding` |
| `legacy/store/garlandStore.useGarlandStore` | Borrador, número de pedido y operaciones del editor anterior de Día de Muertos | clave `petu-garland-config`, versión 2; independiente de Navidad |

### legacy/
`legacy/app/App.tsx` y `legacy/components/`, `legacy/domain/`, `legacy/services/` y `legacy/store/` conservan el editor, catálogo y formato de enlaces `g` de Día de Muertos de `main`. Un enlace inválido no modifica el borrador; uno válido distinto solicita confirmación antes de reemplazarlo. El pedido de esa colección incluye un enlace a `/dia-de-muertos-2026`.

### domain/ (pure logic & data)
| File | Exports |
|---|---|
| `garland/layered.ts` | `LayeredItem` (`id, designId, overrides`), `LayeredSlot`, `MAX_LAYERED_BANDERINES`, `createEmptySlots`, `countConfigured`, `isGarlandComplete`, `withoutPhotos` |
| `order/validateOrder.ts` | Valida pedidos no confiables contra plantillas y paletas del servidor; resuelve fotos únicamente desde referencias autorizadas para el envío. Lo usa `complete-order`. |
| `help/helpTopics.ts` | `helpTopics`, `otherDesignHint` |
| `template/types.ts` | `Template`, `Layer` (opciones permitidas; texto con `fitMode: glyph-bounds` o `printed` para frases horizontales, y guía inclinada opcional), `Overrides`, `Palettes`, `ValidationIssue` |
| `template/manifest.ts` | `validateTemplate(template, palettes)`, `isEditableLayer`, `getLayerIdKind` (convención de ids `<kind>-<nombre>`) |
| `template/overrides.ts` | `validateOverrides(template, overrides, palettes)` (incluye `text-too-small` según `minFontSize`), `needsOptionalCustomization` para recordatorios informativos, `hasChangesFromDefaults` para confirmar cambios de diseño, `isValidPhotoTransform`, límites de escala de foto |
| `template/hash.ts` | `hashConfiguration(templateId, version, overrides)` → clave de caché estable (orden de claves irrelevante) |
| `render/fills.ts` | `FillDef` (sólido/gradiente), `PatternDef` (opcionalmente acabado liso), `RenderContext` (paletas, fuentes, medición opcional de glifos, conversión opcional de texto a curvas y opción de aplanar transformaciones de fotos), `gradientMarkup`, `escapeXml`, `toPalettes(context)` |
| `services/fontEmbed.ts` | `embedFonts(svg, fonts)`: incrusta las fuentes usadas como `@font-face` base64 en el SVG, porque un SVG cargado como `<img>` no ve las fuentes de la página. |
| `services/photoImport.ts` | `prepareEditPhoto(file)`: respeta EXIF, reduce a ~1600 px solo si hace falta (si no, conserva el archivo sin recomprimir) y devuelve aspecto y ancho original. |
| `services/draftPhotos.ts` | Guarda el original y vista de edición en IndexedDB y restaura referencias del borrador; los duplicados pueden compartir una foto. La limpieza de fotos locales sin referencias aún está pendiente. |
| `render/photoFrame.ts` | `photoCoverSize(area, aspect)`: tamaño de la foto a escala 1 que cubre el área sin deformarla; `photoEffectiveDpi`: sugerencia de calidad. Lo usan compose y el editor. |
| `render/textLayout.ts` | `countWords`, `layoutPrintedText` y `layoutPrintedLayer`: distribuyen líneas usando métricas inyectadas, tamaño físico y área de impresión; calculan si cabe la frase. |
| `render/compose.ts` | `composeSvg(template, assets, overrides, context, scope)` → SVG; compone frases recortadas al área y nombres con `glyph-bounds` usando métricas reales inyectadas. Producción usa las mismas posiciones, aplanando escala y traslación de fotos para CorelDRAW, y un conversor inyectado a curvas; los demás textos conservan `fitTextSize` y no se exportan como curvas |
| `render/palettes.ts` | `coloresCatalogo` y `defaultRenderContext` con paletas y patrones; el patrón mascota de Botita y los patrones mascota/rayas de Pececito usan siete colores, y mascota-mini y rayas conservan su tamaño físico entre plantillas. Incluye paletas limitadas para felpa/texto de Botita, base/texto de Gatito, base de Huellita nombre y relleno de Estrella inicial. Metálicos y representación de glitter son aproximaciones provisionales |
| `content/corel.ts` | Importa grupos de Corel a capas y assets; admite grupos anidados sin atributos visuales, rutas con trazos sólidos compatibles, rectángulos, polígonos, círculos e imágenes incrustadas en capas fijas. Para nombres admite una guía rectangular con matriz de rotación y escala sin sesgo; rechaza estructuras no compatibles |
| `content/christmasSphere.ts` | Define las capas y el área de foto de la prueba de esfera navideña; la capa de texto es opcional y su área sale del grupo `texto` del SVG |
| `content/christmasBone.ts` | Spec de Marco huesito foto: patrón de fondo, foto rectangular, marco, hueso, nombre ajustado por límites de glifos y ojillo incrustado |
| `content/designManifest.ts` | Valida fichas y las convierte en especificaciones Corel y controles del editor; genera máscaras vectoriales a partir del grupo guía de la foto; limita el editor actual a un texto y una foto por diseño |
| `content/generated-designs.json` | Catálogo de fichas registradas por la CLI, importado estáticamente en el frontend |
| `content/designs.ts` | Registro de diseños navideños y `availableChristmasDesigns`: marco huesito y fichas registradas; `defaultOverrides` inicializa opciones por diseño. Esfera se conserva en el registro, pero no está disponible sin su SVG |

### Ingesta de diseños

`scripts/designs.ts` opera sobre SVG en `src/public/assets/christmas/`:

- `bun run disenos:analizar` crea una ficha por SVG en `designs/borradores/`; también admite un nombre de archivo para analizar solo uno. Nunca sobrescribe una ficha existente.
- Completar `tipo` para cada grupo: `fijo`, `foto`, `color`, `patron` o `texto`. `foto` requiere `mascara: "rectangular"` o `"vectorial"`; la máscara vectorial usa las formas del mismo grupo guía de la foto. Color/patrón requieren `etiqueta`, `paleta` y `predeterminado`, y pueden restringirla con `opciones`. Texto requiere `maximo_caracteres`, `fuentes`, `fuente_predeterminada`, `paleta_color` y `color_predeterminado`, y opcionalmente `colores_permitidos`. El orden de `capas` determina el orden visual.
- Los IDs internos de las capas se generan sin acentos: por ejemplo, `moño` produce `color-mono`.
- Para nombres, `angulo: -90` los orienta de abajo hacia arriba y `angulo: 90` de arriba hacia abajo. El ajuste utiliza las dimensiones intercambiadas del área; omitirlo conserva el texto horizontal.
- Una guía de nombre formada por un único rectángulo con matriz de rotación y escala sin sesgo conserva su orientación automáticamente; `invertir_guia: true` invierte 180° el sentido del texto. No debe combinarse con `angulo` ni usarse para frases o fotos.
- Para frases horizontales, texto admite `modo: "frase"`, `maximo_palabras`, `tamanos_pt`, `tamano_predeterminado` y `texto_predeterminado` opcional. Se respetan saltos de línea, se comprueba el encaje con la fuente real y se bloquea el envío si la frase no cabe o supera el límite. [Listón frase](../designs/borradores/liston-frase.json) es un ejemplo.
- `bun run disenos:opciones` lista las paletas, sus opciones y las fuentes disponibles. La ficha de [Instantánea con nombre](../designs/borradores/instantanea-con-nombre.json) es un ejemplo completo.
- `bun run disenos:validar designs\borradores\archivo.json` comprueba la ficha, los grupos, las dimensiones, el importador, las paletas, los valores predeterminados y las fuentes.
- `bun run disenos:registrar designs\borradores\archivo.json` valida y añade el diseño al catálogo; rechaza un ID ya existente con datos distintos. Para modificar deliberadamente un diseño del catálogo generado, usar `bun run disenos:actualizar designs\borradores\archivo.json`. Es solo para pruebas: todavía no se conservan versiones históricas para pedidos.

La CLI no infiere decisiones comerciales. Admite un texto y una foto por diseño; transformaciones, variantes y nuevas paletas/patrones deben implementarse antes de usarlos. Los diseños navideños permiten Writing Christmas, Thick, Mama, Holiday Seasons, Christmas y Andryan; las frases largas permiten Emilys Candy, Normal y Jolly Scriptble. Guirnaldas y Badger Script no se ofrecen en el editor. No editar `generated-designs.json` directamente.

### services/ & config/
| File | Exports | Deps |
|---|---|---|
| `services/banderinPreview.ts` | `editorFonts` (seis fuentes navideñas y tres para frases largas), `editorRenderContext`, `loadDesignImports()`, `renderBanderinSvg` (carga fuentes, mide glifos con Canvas e incrusta fuentes), `renderProductionSvg` (mismas medidas y compositor, curvas inyectadas y tamaño físico), `printedTextIssue`, `getBanderinPreviewUrl` | designs, compose, textLayout, palettes, fontEmbed |
| `services/garlandMessage.ts` | `describeLayeredItem`, `buildLayeredWhatsAppMessage(orderNumber, slots)` (diseño, texto y foto por posición; opciones, fuente y tamaño para frases impresas) | designs, layered |
| `services/whatsapp.ts` | `getWhatsAppUrl(message, phone?)` | config/whatsapp |
| `config/whatsapp.ts` | `whatsappConfig`, toma el número público de `VITE_WHATSAPP_PHONE`; si falta, WhatsApp se abre sin destinatario | — |
| `config/collectionText.ts` | Textos comunes y textos de páginas, carruseles, editores, tutorial y mensajes de WhatsApp separados por colección; las funciones reciben valores dinámicos. Los temas de ayuda y algunas validaciones permanecen en sus módulos. | helpTopics |
| `services/previewCache.ts` | `createPreviewCache({maxEntries,onEvict})`: LRU en memoria con dedupe de peticiones en curso | — |
| `services/rasterize.ts` | `inlineExternalImages` (fotos → data URL, requiere CORS), `rasterizeSvgInBrowser` (SVG→canvas→PNG Blob), tipos `Rasterizer`/`DataUrlFetcher` | — |
| `services/previewService.ts` | `createPreviewService(deps)` → `getPreviewUrl/getCachedUrl/clear`; compone SVG, incrusta fotos, rasteriza, cachea por `hashConfiguration + tamaño`, revoca object URLs al expulsar; `previewKey` | domain/render, domain/template, rasterize, previewCache |
| `services/orderRepository.ts` | Interfaz `OrderRepository` (`saveOrder`, `loadOrder`, `uploadPhoto`), `prepareOrderSlots` convierte diez posiciones y valida sus overrides contra las versiones de plantilla; `OrderError`, validaciones (máx. 10 slots, foto jpeg/png/webp ≤3 MB), `createSupabaseOrderRepository(client)` (RPC `create_order`/`get_order`, bucket `photos`, ruta `<uuid>.<ext>` sin upsert) y `createMemoryOrderRepository()` para pruebas. La UI no debe importar Supabase directamente; el envío aún no usa este repositorio. | domain/garland, domain/template |
| `services/prepareOrderSubmission.ts` | Prepara y valida diez posiciones y carga una sola vez cada foto original local de hasta 15 MiB; identifica las posiciones con fotos faltantes o inválidas. | domain/order, draftPhotos |
| `services/submitOrder.ts` | Cliente de Edge Functions: guarda credenciales por huella del contenido en localStorage, inicia con hCaptcha, sube fotos y confirma; informa etapas y errores de envío y recupera un pedido confirmado en reintentos. También consulta pedidos por ID. | prepareOrderSubmission |
| `services/recoverOrder.ts` | Valida el pedido y las URLs del bucket contra el catálogo actual, informa el progreso al cargar cada foto distinta y sus posiciones ante errores, y omite fotos ausentes con aviso; conserva las posiciones con URLs originales para exportación. | domain/order, photoImport |
| `services/productionExport.ts` | Genera un ZIP con un SVG por posición, fotos originales incrustadas y texto en curvas mediante opentype.js. Reutiliza el compositor y las medidas físicas importadas; rechaza fotos, fuentes, medidas o plantillas ausentes. ZIP mediante fflate. | banderinPreview, rasterize, layered, template |

La exportación está disponible para cualquiera que tenga el enlace del pedido: el atajo no constituye una restricción de acceso. La vista del pedido usa fotos reducidas, pero el ZIP obtiene las originales. No se genera un archivo de corte separado. Es necesario comprobar máscaras, orientación de fotos, curvas y medidas en CorelDRAW y mediante una prueba física antes de usar los archivos en producción. La recuperación sigue dependiendo del catálogo actual: las versiones históricas de plantillas, fuentes y recursos aún no se conservan; cambiar un diseño existente puede afectar pedidos anteriores. La limpieza de fotos debe programarse antes de prometer un plazo de eliminación.

### supabase/migrations/
`orders` con RLS y **sin permisos directos** para `anon`; escritura solo con `create_order(jsonb)` (valida forma, máx. 10 slots, 100 KB, URLs de foto solo del bucket) y lectura solo con `get_order(id)`. Bucket `photos` público de lectura, subida anónima solo `INSERT` con nombre `<uuid>.<jpg|png|webp>`, 3 MB. Pedidos de solo lectura (no hay update).

La migración `20261127000000_order_submission.sql` prepara `save_validated_order` para un servidor privilegiado con idempotencia. Las migraciones posteriores `20261127010000_submission_sessions.sql`, `20261127020000_submission_photos.sql` y `20261127030000_photo_cleanup.sql` añaden sesiones, fotos en el bucket público `order-photos` y coordinación de limpieza. `20261128000000_photo_reminders.sql` añade el estado y las reservas de los recordatorios de revisión, sin borrar archivos. El usuario indicó que la configuración remota de Supabase quedó lista; falta una prueba real del flujo integrado. Las operaciones sensibles se reservan al rol de servicio. No se retiran los permisos anteriores: siguen permitiendo escrituras anónimas sin hCaptcha y deben revisarse cuando el reemplazo esté integrado y se acuerde su aplicación.

### supabase/functions/
`_shared/hcaptcha.ts` verifica tokens contra hCaptcha; `_shared/photoValidation.ts` comprueba tamaño (hasta 15 MiB), tipo y firma de las fotos, pero no verifica que la imagen esté completa ni que pueda decodificarse. `_shared/boundedBody.ts` limita la lectura de solicitudes y `_shared/submission.ts` comparte autenticación y llamadas RPC. El usuario indicó que Supabase quedó listo; la integración aún requiere validación real.

| Función | Contrato |
|---|---|
| `start-order` | `POST` JSON `{requestKey, sessionSecret, captchaToken}` (cuerpo de hasta 16 KiB): verifica hCaptcha y crea o recupera la sesión. La clave es UUID y el secreto son 64 caracteres hexadecimales minúsculos generados de forma segura por el cliente; la base guarda solo su hash. Responde `active` con `expiresAt` o `completed` con `orderId`. |
| `upload-order-photo` | `POST` con bytes de imagen y cabeceras `x-request-key`, `x-session-secret`, `x-photo-id` y `Content-Type` (`image/jpeg`, `image/png` o `image/webp`). Autoriza antes de leer, limita intentos y tamaño y sube a una ruta aleatoria asignada por el servidor. Un reintento con el mismo ID debe conservar el contenido. |
| `complete-order` | `POST` JSON `{collectionSlug, purchaseNumber, items}` y cabeceras `x-request-key` y `x-session-secret`. Acepta `navidad-2026` y diez posiciones `{id, templateId, version, overrides}`; valida catálogo y fotos de la sesión, y devuelve `{orderId}`. Reintentar el mismo envío conserva su ID. |
| `get-order` | `GET` con `id` en la URL: consulta el RPC público y devuelve `{items}`. El identificador es el enlace de acceso; las fotos del bucket son públicas para quien conozca su URL. |
| `cleanup-order-photos` | `POST` de servidor con `x-cleanup-secret`: reclama hasta 20 sesiones, elimina objetos por Storage API y confirma cada limpieza. Los pedidos conservan sus datos, pero sus fotos se eliminan a partir de los 20 días; sesiones incompletas vencidas también se limpian. La ejecución debe programarse y supervisarse externamente; todavía no está configurada. |
| `photo-reminders` | `POST` con `x-reminder-secret`: reclama hasta 100 pedidos confirmados de al menos 20 días con alguna foto todavía en Storage y permite confirmar el envío del lote. No devuelve fotos ni enlaces, no cambia el estado de producción y no elimina datos. Reservas de 30 minutos permiten reintentar después de un fallo. |

El cliente conserva la clave y el secreto en localStorage para reintentos del mismo contenido; al cambiar el pedido utiliza un nuevo envío. No borra el borrador al guardar ni ante errores. Cada sesión activa dura dos horas y puede recuperarse con un nuevo token de hCaptcha antes de que comience su limpieza. Las cargas son completas, no reanudables: falta probar archivos de 15 MiB en Supabase y redes móviles. El límite global de Storage del proyecto también debe permitir ese tamaño.

Configuración de Edge Functions: `SUPABASE_URL`, `SUPABASE_ANON_KEY` (lectura), `SUPABASE_SERVICE_ROLE_KEY` (escritura), `APP_ORIGIN` (origen exacto), `HCAPTCHA_SECRET`, `HCAPTCHA_SITE_KEY`, `ORDER_SESSIONS_PER_HOUR` (1–10000), `ORDER_PHOTO_ATTEMPTS` (10–500 por sesión) y `ORDER_CLEANUP_SECRET` (64 caracteres hexadecimales minúsculos). Las claves privilegiadas y secretos solo se configuran en Supabase, nunca en variables `VITE_`. La función de limpieza necesita un programador protegido, por ejemplo Supabase Cron y Vault, que invoque su endpoint con el secreto; no basta con desplegarla.

### Recordatorios de fotos por Gmail

El recordatorio se envía una sola vez por pedido, al llegar al menos a 20 días desde su creación. No se comprueba si la producción terminó: el correo pide revisarlo antes de borrar. La consulta solo cubre pedidos del flujo protegido que conservan al menos una foto en `order-photos`, no pedidos antiguos de otros flujos. Cada ejecución procesa hasta 100 pedidos; si hay más, el siguiente lote espera la siguiente ejecución. Un correo aceptado por Gmail no garantiza su entrega; revisa también spam, ejecuciones fallidas y pendientes.

Para activarlo:

1. Aplicar la migración `20261128000000_photo_reminders.sql` y desplegar `photo-reminders` con la configuración de `supabase/config.toml`. Generar un secreto aleatorio distinto de los demás, de 64 caracteres hexadecimales minúsculos, y configurarlo como `PHOTO_REMINDER_SECRET` en las variables privadas de la función. No publicar el secreto ni usar variables `VITE_`.
2. Crear un proyecto en Google Apps Script, copiar el contenido de `scripts/photo-reminders.gs` y configurar en **Configuración del proyecto → Propiedades del script**: `PHOTO_REMINDER_URL` (`https://<proyecto>.supabase.co/functions/v1/photo-reminders`), `PHOTO_REMINDER_SECRET` (el mismo secreto) y `PHOTO_REMINDER_EMAIL` (el correo destinatario). El propietario del script debe proteger el acceso al proyecto y a sus propiedades.
3. Ejecutar `sendPhotoReminders` manualmente y autorizar las solicitudes externas y el envío de correo de la cuenta de Google. Crear después un activador temporal diario para esa función. Google puede ejecutar el activador con retraso; verificar las ejecuciones y configurar las notificaciones de fallo del activador.
4. Probar con un pedido de prueba que cumpla el plazo, comprobar que llega el correo y que una segunda ejecución no lo repite. No se envían fotografías ni enlaces de pedido en el correo; se incluyen número de compra, fecha y referencia interna. Si el envío falla, la reserva vence y se reintenta; si Gmail acepta el correo pero falla la confirmación, puede llegar un duplicado. Si la ejecución se pierde, se recuperan los pedidos pendientes en la siguiente.

La función `cleanup-order-photos` no debe programarse ni invocarse para pedidos mientras se requiera revisión manual: borra fotos automáticamente al superar los 20 días sin consultar producción. Para localizar los objetos de un aviso tras confirmar que ya no se necesitan, en el SQL Editor de Supabase usar la referencia interna del correo en esta consulta de solo lectura y borrar esos objetos mediante la interfaz de Storage, no con SQL:

```sql
select p.object_name
from public.order_submission_photos p
join public.order_submission_sessions s on s.request_key = p.request_key
where s.request_key = '<referencia-interna>'::uuid and s.order_id is not null and p.ready;
```

Los objetos están en el bucket `order-photos`. Revisar cada pedido antes de borrarlos; el número de compra por sí solo no garantiza que sea único. Las copias del navegador y los ZIP descargados no se eliminan con esta operación. Borrar objetos manualmente tampoco limpia sus registros auxiliares de la base de datos.

Para compilar el frontend se requieren las variables públicas `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_HCAPTCHA_SITE_KEY` y `VITE_WHATSAPP_PHONE` en Vercel; la sitekey debe corresponder a la verificada por el backend y el teléfono debe incluir el código de país. `APP_ORIGIN` debe coincidir con el origen exacto del frontend, por lo que localhost y las URLs de preview no funcionan con el origen de producción. `vercel.json` reenvía las rutas de la aplicación a `index.html` para que los enlaces de pedidos abran directamente.

`bun run backend:catalog` genera el catálogo del backend desde los diseños y SVG actuales; `bun run backend:catalog:check` detecta divergencias. `bun run backend:bundle` verifica el catálogo y genera el `bundle.js` ignorado por Git que `supabase/config.toml` usa para `complete-order`. Hay que generar el bundle antes de desplegar y volver a generar el catálogo al cambiar diseños. Aún no se conservan plantillas ni SVG históricos para reconstruir pedidos antiguos tras cambios de catálogo.

## Key flows
- **Edit slot:** Carousel/Overview `onSelectPosition` → `GarlandPage` (`addItem` si está vacía) → overlay `LayerEditor` → `layeredGarlandStore.setDesign/setOverrides`; las miniaturas se regeneran vía `getBanderinPreviewUrl`.
- **Eliminar posición:** El carrusel o el menú del editor solicitan confirmación en `GarlandPage`; al confirmar se elimina la posición y el foco vuelve a su tarjeta vacía.
- **Render:** `banderinPreview` → `composeSvg` + `embedFonts` → object URL de SVG.
- **Enviar:** `GarlandPage` (10 completos y hCaptcha) → `prepareOrderSubmission` → `submitOrder` (sesión, fotos y confirmación) → enlace de pedido → `buildLayeredWhatsAppMessage` → `getWhatsAppUrl`. Se ofrece WhatsApp mediante un segundo clic y se conserva el borrador.
- **Consultar:** enlace `/<slug>/pedido/<id>` → `OrderPage` → `get-order` y `recoverOrder` → vista de solo lectura. El catálogo histórico todavía no está disponible; una versión desconocida se rechaza.
- **Persisted-state change:** bump `version` in `layeredGarlandStore` and add a `migrate`.

## Tests
`tests/collection-share.test.ts`: enlaces antiguos de Día de Muertos, caracteres especiales y rechazo de enlaces corruptos.
`tests/template.test.ts`: validación de manifest y overrides. `tests/template-legacy.test.ts`: hash y migración legacy. `tests/compose.test.ts`: compositor SVG. `tests/palettes.test.ts`: paletas por defecto. `tests/preview.test.ts`: caché, inlining de fotos y servicio de previews (con dobles, sin DOM). `tests/orderRepository.test.ts`: repositorio de pedidos (memoria y Supabase con doble).

## Related docs
[catalogo-colores.md](./catalogo-colores.md), [migration-audit.md](./migration-audit.md), [svg-audit.md](./svg-audit.md)
