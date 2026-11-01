# Project Architecture Map

> Living document. Read this **before** exploring the code. Update it in the same change whenever
> components, hooks, stores, services or domain modules are added, moved, renamed or change responsibility.
> Auto-generated import graph: [dependency-graph.mmd](./dependency-graph.mmd) (`bun run graph`).
> Verify layering/cycles: `bun run graph:check`.

**Stack:** React 19 + Vite + TypeScript, Fluent UI, TanStack Router (`/` → redirect, `/$collectionSlug`), Zustand (estado en memoria; el borrador se guarda aparte por colección), opentype.js, tests with `bun test`.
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
| `app/router.tsx` | TanStack router. `/` redirige (conservando `?g=`/`?p=`) a la colección vigente; `/$collectionSlug` valida el slug contra el catálogo (si no existe → `NotFound`) y renderiza `App`. Query plana (`parseSearch`/`stringifySearch` con `URLSearchParams`, sin JSON). Exports `router`. | App, NotFound, collection/catalog |
| `app/NotFound.tsx` | Pantalla de colección inexistente con enlace a `/`. | — |
| `app/useCollectionDraft.ts` | Hook: autoguarda items/pedido por colección; al entrar con un borrador previo y sin `?g=` expone `pendingDraft`, `continueDraft`, `discardDraft`; al cambiar de colección reinicia la guirnalda. Un link compartido tiene prioridad y no pregunta | garlandStore, draftStorage |
| `app/DraftDialog.tsx` | Modal «Continuar / Empezar de nuevo» (Fluent, `alert`) | domain/garland |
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

### store/ (Zustand, en memoria)
| Store | State / actions | Persistence |
|---|---|---|
| `garlandStore.useGarlandStore` | `items: GarlandSlot[]`, `orderNumber`; `addItem`, `updateItem`, `duplicateItem`, `removeItem`, `loadGarland(items, orderNumber?)`, `resetGarland`, `setOrderNumber` (add/update return an error string via `validateGarlandItem`) | sin persistencia propia: el guardado lo hace `app/useCollectionDraft` vía `services/draftStorage` |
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
| `template/manifest.ts` | `validateTemplate(template, palettes)` (incluye capacidades: capas inexistentes, tipo distinto, duplicados, capas editables sin cubrir), `getMissingCapabilities(template, overrides)` (obligatorias sin valor → estado "incompleto"), `isEditableLayer`, `getLayerIdKind` (convención de ids `<kind>-<nombre>`) |
| `collection/collection.ts` | `Collection` (slug, `published`, `templateIds`), `validateCollections`, `findCollectionBySlug` (solo publicadas), `isTemplateInCollection`, `ConfiguredGarland` (`collectionId` + 10 posiciones), `createEmptyGarland`, `validateGarlandMembership`, `placeBanderin` (rechaza plantillas ajenas, posición inválida o colección distinta). Importa solo `template/types` |
| `template/overrides.ts` | `validateOverrides(template, overrides, palettes)`, `isValidPhotoTransform`, límites de escala de foto |
| `template/hash.ts` | `hashConfiguration(templateId, version, overrides)` → clave de caché estable (orden de claves irrelevante) |
| `template/legacy.ts` | `legacyItemToConfigured`, `legacySlotsToConfigured`: `GarlandItem` viejo → `ConfiguredBanderin` (template `legacy-<design>-<shape>`, overrides `color-banderin` y `text-nombre`) |
| `render/fills.ts` | `FillDef` (sólido/gradiente), `PatternDef`, `RenderContext` (swatches, patterns, fonts), `gradientMarkup`, `escapeXml`, `toPalettes(context)` |
| `render/compose.ts` | `composeSvg(template, assets, overrides, context, scope)` → string SVG (capas por `z`, color/patrón, texto, foto con máscara, sombras por `elevation`, ids con prefijo `scope`); `fitTextSize`; `LayerAssets` (markup por capa, sin fill en capas editables) |
| `render/palettes.ts` | `defaultRenderContext` con paletas `metalicos` (dorado, plateado, rosa, rojo-metalico), `papeles`, `tipografia`, patrones `telas` (cuadros, tela-mascota) y `fonts` (Google Fonts + `guirnaldas`). **Datos provisionales** hasta tener los definitivos |
| `collection/catalog.ts` | Catálogo estático de colecciones (hoy solo Día de Muertos 2026): `collections`, `getCollectionBySlug` (solo publicadas), `getCurrentCollection`. Una temporada nueva se agrega aquí |
| `collection/legacyCollection.ts` | Puente con el modelo viejo: `legacyCollection()` (Día de Muertos 2026, plantillas `legacy-<diseño>-<forma>` de todos los diseños), `legacySlotsToGarland(slots, id)` (links `?g=` y estado persistido → `ConfiguredGarland` válido), `resolveCurrentCollection` (destino de `/`: última colección publicada) |
| `content/corel.ts` | Spike E0.1. `importCorelSvg(svg, spec)` → `{template, assets, size, issues}`: normaliza un SVG de CorelDRAW (quita metadata, ids y clases; resuelve fills de capas fijas) y mapea sus grupos (`sourceId`) a capas del manifest; reporta `missing-group`, `unmapped-group`, `fixed-gradient`, `unsupported-*`. `requiredPixels(area, viewBoxWidth, widthMm, ppi)` calcula px para imprimir. Fixture: `src/public/assets/christmas/esferas navidad petu.svg` |

### services/ & config/
| File | Exports | Deps |
|---|---|---|
| `services/assets.ts` | `getBanderinSvg(shape, designId)`, `otherVariantSvg`, `getDesignSilhouette`, `getDesignPreview(designId, type)` | domain types/designs |
| `services/draftStorage.ts` | Borrador por colección en localStorage (`petu-draft:<slug>`): `loadDraft`, `saveDraft` (sin banderines → borra; ignora errores de cuota), `clearDraft`. Para Día de Muertos lee además la clave anterior `petu-garland-config` (migrada con `migrateGarlandState`). Fotos en IndexedDB: pendiente | migration, rules, legacyCollection |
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
- **Order:** App → `whatsapp.buildWhatsAppMessage/getWhatsAppUrl`; ZIP: `exportZip.downloadGarlandZip`.
- **Persisted-state change:** bump `version` in `garlandStore` and extend `migration.ts` (+ tests).

## Tests
`tests/garland.test.ts` (bun): colors, whatsapp, assets, migration, rules, share, store. Nota: el test de WhatsApp "Otro" falla desde antes del refactor.
`tests/template.test.ts`: validación de manifest y overrides. `tests/template-legacy.test.ts`: hash y migración legacy. `tests/compose.test.ts`: compositor SVG. `tests/palettes.test.ts`: paletas por defecto. `tests/preview.test.ts`: caché, inlining de fotos y servicio de previews (con dobles, sin DOM). `tests/orderRepository.test.ts`: repositorio de pedidos (memoria y Supabase con doble). `tests/corel-import.test.ts`: importación del SVG de la esfera de navidad (ids, fills, máscara, paleta rojo-metalico, píxeles de impresión). `tests/collection.test.ts`: capacidades, colecciones, pertenencia y guirnalda con colección. `tests/legacy-collection.test.ts`: colección Día de Muertos, migración de links/estado viejos y resolución de `/`. `tests/draft.test.ts`: borrador por colección, vaciado, datos corruptos, estado anterior de Día de Muertos.

## Related docs
[migration-audit.md](./migration-audit.md), [svg-audit.md](./svg-audit.md)
