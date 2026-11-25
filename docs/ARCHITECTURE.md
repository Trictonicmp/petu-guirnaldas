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
| `main.tsx` | Entry. Providers: `FluentProvider`, `OnboardingProvider`, `RouterProvider`. | router, OnboardingProvider |
| `app/router.tsx` | TanStack router: `/` → `GarlandPage`; `validateSearch` acepta `p` (número de pedido). Exports `router`. | GarlandPage |
| `app/GarlandPage.tsx` | Página principal: vista completa, carrusel de 10 banderines, progreso, número de pedido y envío por WhatsApp. Al elegir una posición abre `LayerEditor` en un overlay a pantalla completa (con volver y quitar). Fotos solo en memoria. Registra los targets del tutorial (intro, dd, progress, order) y lo avanza al abrir/cerrar el editor. | designs, banderinPreview, garlandMessage, whatsapp, layeredGarlandStore, onboardingStore, GarlandCarousel, GarlandOverview, LayerEditor, HelpDialog, OnboardingProvider |

### components/
| Component | Role | Key deps |
|---|---|---|
| `garland/GarlandCarousel` | Carrusel de posiciones con miniaturas cacheadas; seleccionar/duplicar; props `slots, imports, onSelectPosition, onDuplicatePosition, scrollRequest` | designs, layered, BanderinPreviewImage |
| `garland/GarlandOverview` | Vista completa de la guirnalda; props `slots, imports, onSelectPosition` | layered, BanderinPreviewImage |
| `garland/BanderinPreviewImage` | Imagen de un banderín desde `getBanderinPreviewUrl`; conserva la anterior mientras genera la nueva | banderinPreview |
| `editor/LayerEditor` | Editor por capas controlado (`imports, designId, overrides, header, onDesignChange, onOverridesChange`): vista SVG con tiradores de foto, tabs Fluent Diseño/Colores/Texto/Foto según las capas del diseño, controles de color o patrón y colores de texto según la paleta de la capa, miniaturas de patrones mixtos y acabados, recordatorios opcionales y panel que sube con el teclado | designs, compose, photoFrame, palettes, template/overrides, banderinPreview, photoImport |
| `help/HelpDialog` | Help dialog; `open, onClose, onReplayTutorial` | helpTopics |
| `onboarding/OnboardingProvider` | Tutorial context. Exports `OnboardingStep`, `OnboardingProvider`, `useOnboarding`, `useOnboardingTarget(step)` | helpTopics, onboardingStore |

### store/ (Zustand)
| Store | State / actions | Persistence |
|---|---|---|
| `layeredGarlandStore.useLayeredGarlandStore` | `slots: LayeredSlot[]` (10), `orderNumber`; `addItem(index)` (primer diseño con colores por defecto), `setDesign`, `setOverrides`, `duplicateItem`, `removeItem`, `resetGarland`, `setOrderNumber` | Zustand `persist`, clave `petu-garland-layers`, versión 2; migra las fuentes retiradas a Thick/Jolly Scriptble y no persiste fotos (`withoutPhotos`) |
| `onboardingStore.useOnboardingStore` | `hasCompleted`, `setHasCompleted` | key `petu-onboarding` |

### domain/ (pure logic & data)
| File | Exports |
|---|---|
| `garland/layered.ts` | `LayeredItem` (`id, designId, overrides`), `LayeredSlot`, `MAX_LAYERED_BANDERINES`, `createEmptySlots`, `countConfigured`, `isGarlandComplete`, `withoutPhotos` |
| `help/helpTopics.ts` | `helpTopics`, `otherDesignHint` |
| `template/types.ts` | `Template`, `Layer` (opciones permitidas; texto con `fitMode: glyph-bounds` o `printed` para frases horizontales, y guía inclinada opcional), `Overrides`, `Palettes`, `ValidationIssue` |
| `template/manifest.ts` | `validateTemplate(template, palettes)`, `isEditableLayer`, `getLayerIdKind` (convención de ids `<kind>-<nombre>`) |
| `template/overrides.ts` | `validateOverrides(template, overrides, palettes)` (incluye `text-too-small` según `minFontSize`), `needsOptionalCustomization` para recordatorios informativos, `isValidPhotoTransform`, límites de escala de foto |
| `template/hash.ts` | `hashConfiguration(templateId, version, overrides)` → clave de caché estable (orden de claves irrelevante) |
| `render/fills.ts` | `FillDef` (sólido/gradiente), `PatternDef` (opcionalmente acabado liso), `RenderContext` (paletas, fuentes y medición opcional de glifos en em), `gradientMarkup`, `escapeXml`, `toPalettes(context)` |
| `services/fontEmbed.ts` | `embedFonts(svg, fonts)`: incrusta las fuentes usadas como `@font-face` base64 en el SVG, porque un SVG cargado como `<img>` no ve las fuentes de la página. |
| `services/photoImport.ts` | `prepareEditPhoto(file)`: respeta EXIF, reduce a ~1600 px solo si hace falta (si no, conserva el archivo sin recomprimir) y devuelve aspecto y ancho original. |
| `render/photoFrame.ts` | `photoCoverSize(area, aspect)`: tamaño de la foto a escala 1 que cubre el área sin deformarla; `photoEffectiveDpi`: sugerencia de calidad. Lo usan compose y el editor. |
| `render/textLayout.ts` | `countWords`, `layoutPrintedText` y `layoutPrintedLayer`: distribuyen líneas usando métricas inyectadas, tamaño físico y área de impresión; calculan si cabe la frase. |
| `render/compose.ts` | `composeSvg(template, assets, overrides, context, scope)` → SVG; compone frases recortadas al área y nombres con `glyph-bounds` usando métricas reales inyectadas. Los demás textos conservan `fitTextSize` |
| `render/palettes.ts` | `coloresCatalogo` y `defaultRenderContext` con paletas y patrones; el patrón mascota de Botita y los patrones mascota/rayas de Pececito usan siete colores, y mascota-mini y rayas conservan su tamaño físico entre plantillas. Incluye paletas limitadas para felpa/texto de Botita, base/texto de Gatito, base de Huellita nombre y relleno de Estrella inicial. Metálicos y representación de glitter son aproximaciones provisionales |
| `content/corel.ts` | Importa grupos de Corel a capas y assets; admite grupos anidados sin atributos visuales, rutas con trazos sólidos compatibles, rectángulos, polígonos, círculos e imágenes incrustadas en capas fijas. Para nombres admite una guía rectangular con matriz de rotación y escala sin sesgo; rechaza estructuras no compatibles |
| `content/christmasSphere.ts` | Define las capas y el área de foto de la prueba de esfera navideña; la capa de texto es opcional y su área sale del grupo `texto` del SVG |
| `content/christmasPine.ts` | Spec del diseño del pino (`pino-navidad-texto.svg`): capas, `ignoreSources` para grupos de referencia, área de texto desde el `<rect>` guía, `minFontSize` y `fontIds` (provisionales) |
| `content/christmasBone.ts` | Spec de Marco huesito foto: patrón de fondo, foto rectangular, marco, hueso, nombre ajustado por límites de glifos y ojillo incrustado |
| `content/designManifest.ts` | Valida fichas y las convierte en especificaciones Corel y controles del editor; genera máscaras vectoriales a partir del grupo guía de la foto; limita el editor actual a un texto y una foto por diseño |
| `content/generated-designs.json` | Catálogo de fichas registradas por la CLI, importado estáticamente en el frontend |
| `content/designs.ts` | Registro de diseños navideños y `availableChristmasDesigns`: marco huesito y fichas registradas; `defaultOverrides` inicializa opciones por diseño. Esfera y Pino se conservan en el registro, pero no están disponibles sin sus SVG |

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
| `services/banderinPreview.ts` | `editorFonts` (seis fuentes navideñas y tres para frases largas), `editorRenderContext`, `loadDesignImports()`, `renderBanderinSvg` (carga fuentes, mide glifos con Canvas e incrusta fuentes), `printedTextIssue` (comprueba encaje), `getBanderinPreviewUrl` | designs, compose, textLayout, palettes, fontEmbed |
| `services/garlandMessage.ts` | `describeLayeredItem`, `buildLayeredWhatsAppMessage(orderNumber, slots)` (diseño, texto y foto por posición; opciones, fuente y tamaño para frases impresas) | designs, layered |
| `services/whatsapp.ts` | `getWhatsAppUrl(message, phone?)` | config/whatsapp |
| `config/whatsapp.ts` | `whatsappConfig` | — |
| `services/previewCache.ts` | `createPreviewCache({maxEntries,onEvict})`: LRU en memoria con dedupe de peticiones en curso | — |
| `services/rasterize.ts` | `inlineExternalImages` (fotos → data URL, requiere CORS), `rasterizeSvgInBrowser` (SVG→canvas→PNG Blob), tipos `Rasterizer`/`DataUrlFetcher` | — |
| `services/previewService.ts` | `createPreviewService(deps)` → `getPreviewUrl/getCachedUrl/clear`; compone SVG, incrusta fotos, rasteriza, cachea por `hashConfiguration + tamaño`, revoca object URLs al expulsar; `previewKey` | domain/render, domain/template, rasterize, previewCache |
| `services/orderRepository.ts` | Interfaz `OrderRepository` (`saveOrder`, `loadOrder`, `uploadPhoto`), `OrderError`, validaciones (máx. 10 slots, foto jpeg/png/webp ≤3 MB), `createSupabaseOrderRepository(client)` (RPC `create_order`/`get_order`, bucket `photos`, ruta `<uuid>.<ext>` sin upsert) y `createMemoryOrderRepository()` para pruebas. La UI no debe importar Supabase directamente | domain/template |

### supabase/migrations/
`orders` con RLS y **sin permisos directos** para `anon`; escritura solo con `create_order(jsonb)` (valida forma, máx. 10 slots, 100 KB, URLs de foto solo del bucket) y lectura solo con `get_order(id)`. Bucket `photos` público de lectura, subida anónima solo `INSERT` con nombre `<uuid>.<jpg|png|webp>`, 3 MB. Pedidos de solo lectura (no hay update).

## Key flows
- **Edit slot:** Carousel/Overview `onSelectPosition` → `GarlandPage` (`addItem` si está vacía) → overlay `LayerEditor` → `layeredGarlandStore.setDesign/setOverrides`; las miniaturas se regeneran vía `getBanderinPreviewUrl`.
- **Render:** `banderinPreview` → `composeSvg` + `embedFonts` → object URL de SVG.
- **Enviar:** `GarlandPage` (10 completos) → número de pedido → `buildLayeredWhatsAppMessage` → `getWhatsAppUrl`. Las fotos aún no viajan (pendiente E4).
- **Enviar:** `GarlandPage` (10 completos) → número de pedido → `buildLayeredWhatsAppMessage` → `getWhatsAppUrl`. Las fotos aún no viajan (pendiente E4).
- **Persisted-state change:** bump `version` in `layeredGarlandStore` and add a `migrate`.

## Tests
`tests/garland.test.ts` (bun): colors, whatsapp, assets, migration, rules, share, store. Nota: el test de WhatsApp "Otro" falla desde antes del refactor.
`tests/template.test.ts`: validación de manifest y overrides. `tests/template-legacy.test.ts`: hash y migración legacy. `tests/compose.test.ts`: compositor SVG. `tests/palettes.test.ts`: paletas por defecto. `tests/preview.test.ts`: caché, inlining de fotos y servicio de previews (con dobles, sin DOM). `tests/orderRepository.test.ts`: repositorio de pedidos (memoria y Supabase con doble).

## Related docs
[catalogo-colores.md](./catalogo-colores.md), [migration-audit.md](./migration-audit.md), [svg-audit.md](./svg-audit.md)
