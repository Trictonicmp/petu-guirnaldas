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
| `main.tsx` | Entry. Providers: `FluentProvider`, `OnboardingProvider`, `RouterProvider`. Reads share param via `parseGarland` and calls `garlandStore.loadGarland`. | router, OnboardingProvider, share, garlandStore |
| `app/router.tsx` | TanStack router: `/` → configurador legacy; `/navidad-2026` → prueba de esfera. Exports `router`. | App, ChristmasSphereEditor |
| `app/ChristmasSphereEditor.tsx` | Prueba del configurador por capas multi-diseño (esfera y pino): vista SVG, tabs Fluent Diseño/Colores/Texto/Foto generadas según las capas del diseño activo, con desbordamiento en menú y panel inferior superpuesto que sube con el teclado (`visualViewport`); overrides por diseño, foto y transformaciones en memoria. | corel, designs, compose, palettes |
| `app/App.tsx` | Main page/orchestrator: selected position, configurator open state, share/export/WhatsApp actions, help dialog. Uses `useNavigate/useSearch`. | designs, garlandStore, exportZip, whatsapp, GarlandCarousel, GarlandOverview, BanderinConfigurator, HelpDialog |

### components/
| Component | Role | Key deps |
|---|---|---|
| `garland/GarlandCarousel` | Scrollable slot list; select/duplicate position; props `items, onSelectPosition, onDuplicatePosition, scrollRequest` | colors, designs, `MAX_BANDERINES`, Onboarding, BanderinRenderer |
| `garland/GarlandOverview` | Compact overview of all slots; props `items, onSelectPosition` | colors, types, BanderinRenderer |
| `banderin/BanderinRenderer` | Renders a single banderin SVG (`item, color, index, className`) | types, designs.getDesign, assets (`getBanderinSvg`, `otherVariantSvg`) |
| `configurator/BanderinConfigurator` | Panel to choose shape/design/color for a slot | colors, designs, helpTopics.otherDesignHint, assets.getDesignPreview, Onboarding hooks |
| `help/HelpDialog` | Help dialog; `open, onClose, onReplayTutorial` | helpTopics |
| `onboarding/OnboardingProvider` | Tutorial context. Exports `OnboardingStep`, `OnboardingProvider`, `useOnboarding`, `useOnboardingTarget(step)` | helpTopics, onboardingStore |

### store/ (Zustand)
| Store | State / actions | Persistence |
|---|---|---|
| `garlandStore.useGarlandStore` | `items: GarlandSlot[]`, `orderNumber`; `addItem`, `updateItem`, `duplicateItem`, `removeItem`, `loadGarland(items)`, `resetGarland`, `setOrderNumber` (add/update return an error string via `validateGarlandItem`) | Zustand `persist`, clave legacy `petu-garland-config`, versión 2; `migration.ts` actualiza estados previos |
| `onboardingStore.useOnboardingStore` | `hasCompleted`, `setHasCompleted` | key `petu-onboarding` |

### domain/ (pure logic & data)
| File | Exports |
|---|---|
| `garland/types.ts` | `GarlandShape` ('semi-circle' \| 'rectangle'), `GarlandItem`, `GarlandSlot` (item \| null), `Garland`, `MAX_BANDERINES` |
| `garland/rules.ts` | `createEmptyGarlandSlots`, `getConfiguredCount`, `areGarlandSlotsComplete`, `getGarlandItemKey`, `validateGarlandItem` |
| `garland/share.ts` | `serializeGarland`, `parseGarland`, `buildGarlandShareUrl(origin, slots, orderNumber?)` |
| `garland/migration.ts` | `migrateGarlandState` (persisted-state upgrades) |
| `designs/designs.ts` | `DesignType`, `Design`, `designs`, `getDesign(id)` |
| `colors/colors.ts` | `GarlandColor`, `colors` |
| `help/helpTopics.ts` | `helpTopics`, `otherDesignHint` |
| `template/types.ts` | (refactor en curso) `Template`, `Layer` (kinds: fixed, mask, color, pattern, text, photo), `Overrides`, `Palettes`, `ValidationIssue` |
| `template/manifest.ts` | `validateTemplate(template, palettes)`, `isEditableLayer`, `getLayerIdKind` (convención de ids `<kind>-<nombre>`) |
| `template/overrides.ts` | `validateOverrides(template, overrides, palettes)` (incluye `text-too-small` según `minFontSize`), `isValidPhotoTransform`, límites de escala de foto |
| `template/hash.ts` | `hashConfiguration(templateId, version, overrides)` → clave de caché estable (orden de claves irrelevante) |
| `template/legacy.ts` | `legacyItemToConfigured`, `legacySlotsToConfigured`: `GarlandItem` viejo → `ConfiguredBanderin` (template `legacy-<design>-<shape>`, overrides `color-banderin` y `text-nombre`) |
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
| `services/assets.ts` | `getBanderinSvg(shape, designId)`, `otherVariantSvg`, `getDesignSilhouette`, `getDesignPreview(designId, type)` | domain types/designs |
| `services/exportZip.ts` | `downloadGarlandZip(...)` (opentype.js text + SVGs → ZIP) | colors, designs, types, assets |
| `services/whatsapp.ts` | `buildWhatsAppMessage(orderNumber, items, shareUrl?)`, `getWhatsAppUrl(message, phone?)` | config/whatsapp, types |
| `config/whatsapp.ts` | `whatsappConfig` | — |
| `services/previewCache.ts` | `createPreviewCache({maxEntries,onEvict})`: LRU en memoria con dedupe de peticiones en curso | — |
| `services/rasterize.ts` | `inlineExternalImages` (fotos → data URL, requiere CORS), `rasterizeSvgInBrowser` (SVG→canvas→PNG Blob), tipos `Rasterizer`/`DataUrlFetcher` | — |
| `services/previewService.ts` | `createPreviewService(deps)` → `getPreviewUrl/getCachedUrl/clear`; compone SVG, incrusta fotos, rasteriza, cachea por `hashConfiguration + tamaño`, revoca object URLs al expulsar; `previewKey` | domain/render, domain/template, rasterize, previewCache |
| `services/orderRepository.ts` | Interfaz `OrderRepository` (`saveOrder`, `loadOrder`, `uploadPhoto`), `OrderError`, validaciones (máx. 10 slots, foto jpeg/png/webp ≤3 MB), `createSupabaseOrderRepository(client)` (RPC `create_order`/`get_order`, bucket `photos`, ruta `<uuid>.<ext>` sin upsert) y `createMemoryOrderRepository()` para pruebas. La UI no debe importar Supabase directamente | domain/template |

### supabase/migrations/
`orders` con RLS y **sin permisos directos** para `anon`; escritura solo con `create_order(jsonb)` (valida forma, máx. 10 slots, 100 KB, URLs de foto solo del bucket) y lectura solo con `get_order(id)`. Bucket `photos` público de lectura, subida anónima solo `INSERT` con nombre `<uuid>.<jpg|png|webp>`, 3 MB. Pedidos de solo lectura (no hay update).

## Key flows
- **Share link:** `main.tsx` → `parseGarland(search)` → `garlandStore.loadGarland`. Outbound: `buildGarlandShareUrl` (used from App).
- **Edit slot:** Carousel/Overview `onSelectPosition` → App state → `BanderinConfigurator` → `garlandStore.addItem/updateItem` (validated by `rules.validateGarlandItem`).
- **Render:** `BanderinRenderer` ← `designs.getDesign` + `assets.getBanderinSvg` + `colors`.
- **Esfera navideña:** `/navidad-2026` → `ChristmasSphereEditor` importa el SVG Corel, compone la vista previa y mantiene foto/encuadre en memoria.
- **Order:** App → `whatsapp.buildWhatsAppMessage/getWhatsAppUrl`; ZIP: `exportZip.downloadGarlandZip`.
- **Persisted-state change:** bump `version` in `garlandStore` and extend `migration.ts` (+ tests).

## Tests
`tests/garland.test.ts` (bun): colors, whatsapp, assets, migration, rules, share, store. Nota: el test de WhatsApp "Otro" falla desde antes del refactor.
`tests/template.test.ts`: validación de manifest y overrides. `tests/template-legacy.test.ts`: hash y migración legacy. `tests/compose.test.ts`: compositor SVG. `tests/palettes.test.ts`: paletas por defecto. `tests/preview.test.ts`: caché, inlining de fotos y servicio de previews (con dobles, sin DOM). `tests/orderRepository.test.ts`: repositorio de pedidos (memoria y Supabase con doble).

## Related docs
[migration-audit.md](./migration-audit.md), [svg-audit.md](./svg-audit.md)
