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
| `editor/LayerEditor` | Editor por capas controlado (`imports, designId, overrides, header, onDesignChange, onOverridesChange`): vista SVG con tiradores de foto, tabs Fluent Diseño/Colores/Texto/Foto según las capas del diseño, overflow en menú y panel inferior que sube con el teclado (`visualViewport`) | designs, compose, photoFrame, palettes, banderinPreview, photoImport |
| `help/HelpDialog` | Help dialog; `open, onClose, onReplayTutorial` | helpTopics |
| `onboarding/OnboardingProvider` | Tutorial context. Exports `OnboardingStep`, `OnboardingProvider`, `useOnboarding`, `useOnboardingTarget(step)` | helpTopics, onboardingStore |

### store/ (Zustand)
| Store | State / actions | Persistence |
|---|---|---|
| `layeredGarlandStore.useLayeredGarlandStore` | `slots: LayeredSlot[]` (10), `orderNumber`; `addItem(index)` (primer diseño con colores por defecto), `setDesign`, `setOverrides`, `duplicateItem`, `removeItem`, `resetGarland`, `setOrderNumber` | Zustand `persist`, clave `petu-garland-layers`, versión 1; las fotos (blob:) no se persisten (`withoutPhotos`) |
| `onboardingStore.useOnboardingStore` | `hasCompleted`, `setHasCompleted` | key `petu-onboarding` |

### domain/ (pure logic & data)
| File | Exports |
|---|---|
| `garland/layered.ts` | `LayeredItem` (`id, designId, overrides`), `LayeredSlot`, `MAX_LAYERED_BANDERINES`, `createEmptySlots`, `countConfigured`, `isGarlandComplete`, `withoutPhotos` |
| `help/helpTopics.ts` | `helpTopics`, `otherDesignHint` |
| `template/types.ts` | (refactor en curso) `Template`, `Layer` (kinds: fixed, mask, color, pattern, text, photo), `Overrides`, `Palettes`, `ValidationIssue` |
| `template/manifest.ts` | `validateTemplate(template, palettes)`, `isEditableLayer`, `getLayerIdKind` (convención de ids `<kind>-<nombre>`) |
| `template/overrides.ts` | `validateOverrides(template, overrides, palettes)` (incluye `text-too-small` según `minFontSize`), `isValidPhotoTransform`, límites de escala de foto |
| `template/hash.ts` | `hashConfiguration(templateId, version, overrides)` → clave de caché estable (orden de claves irrelevante) |
| `render/fills.ts` | `FillDef` (sólido/gradiente), `PatternDef`, `RenderContext` (swatches, patterns, fonts), `gradientMarkup`, `escapeXml`, `toPalettes(context)` |
| `services/fontEmbed.ts` | `embedFonts(svg, fonts)`: incrusta las fuentes usadas como `@font-face` base64 en el SVG, porque un SVG cargado como `<img>` no ve las fuentes de la página. |
| `services/photoImport.ts` | `prepareEditPhoto(file)`: respeta EXIF, reduce a ~1600 px solo si hace falta (si no, conserva el archivo sin recomprimir) y devuelve aspecto y ancho original. |
| `render/photoFrame.ts` | `photoCoverSize(area, aspect)`: tamaño de la foto a escala 1 que cubre el área sin deformarla; `photoEffectiveDpi`: sugerencia de calidad. Lo usan compose y el editor. |
| `render/compose.ts` | `composeSvg(template, assets, overrides, context, scope)` → string SVG (capas por `z`, color/patrón, texto, foto con máscara, sombras por `elevation`, ids con prefijo `scope`); `fitTextSize`; `LayerAssets` (markup por capa, sin fill en capas editables) |
| `render/palettes.ts` | `defaultRenderContext` con paletas `metalicos` (dorado, plateado, rosa, rojo-metalico), `papeles`, `tipografia`, patrones `telas` (cuadros, tela-mascota) y `fonts` (Google Fonts + `guirnaldas`). **Datos provisionales** hasta tener los definitivos |
| `content/corel.ts` | Importa el SVG de Corel y traduce sus grupos/capas a assets y capas del compositor; `areaFromSource`/`optional` toman el área de texto/foto del rectángulo de un grupo guía (`pathsBounds`) y omiten la capa si el grupo no existe |
| `content/christmasSphere.ts` | Define las capas y el área de foto de la prueba de esfera navideña; la capa de texto es opcional y su área sale del grupo `texto` del SVG |
| `content/christmasPine.ts` | Spec del diseño del pino (`pino-navidad-texto.svg`): capas, `ignoreSources` para grupos de referencia, área de texto desde el `<rect>` guía, `minFontSize` y `fontIds` (provisionales) |
| `content/designs.ts` | Registro de diseños navideños (`christmasDesigns`): SVG, importador, `unitsPerMm` y controles de color por diseño; `defaultOverrides` |

### services/ & config/
| File | Exports | Deps |
|---|---|---|
| `services/banderinPreview.ts` | `editorFonts`, `editorRenderContext`, `loadDesignImports()` (descarga e importa los SVG una sola vez), `renderBanderinSvg`, `getBanderinPreviewUrl(designId, imported, overrides)` (URL cacheada por diseño+overrides) | designs, compose, palettes, fontEmbed |
| `services/garlandMessage.ts` | `describeLayeredItem`, `buildLayeredWhatsAppMessage(orderNumber, slots)` (diseño, texto y foto por posición) | designs, layered |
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
[migration-audit.md](./migration-audit.md), [svg-audit.md](./svg-audit.md)
