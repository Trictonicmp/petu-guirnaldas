# Plan de refactor: banderines por capas (papel cortado)

Estado: borrador para aprobación. Mobile-first. Tests con `bun test` (dominio/servicios) y, donde se indica, e2e en móvil.

## Decisiones tomadas
- Entregable: ZIP con SVG compuesto + SVG de corte (solo texto en trazos) + fotos + `order.json`.
- Un compositor SVG propio como única fuente de render (preview, editor, exportación). Sin Konva/Fabric.
- Preview del carrusel = imagen rasterizada y cacheada por hash de configuración; el SVG vivo solo existe mientras se edita.
- Fuentes: solo Google Fonts (OFL).
- Backend: Supabase (DB + Storage). Fotos redimensionadas en cliente antes de subir. Plan free para desarrollo; Pro antes de producción.
- Contenido: diseños creados en CorelDRAW, exportados a SVG, validados por CLI y publicados sin deploy.
- Temporadas: una sola app con sistema de temas (configuración remota), sin páginas separadas.
- Calidad de foto: nunca se bloquea, solo se sugiere.
- Retrocompatibilidad: links y estado persistido de día de muertos deben seguir funcionando.

## Modelo de datos (propuesta)
```ts
type LayerKind = 'fixed' | 'color' | 'pattern' | 'text' | 'photo'
type Layer = {
  id: string; kind: LayerKind; z: number
  editable: boolean
  paletteId?: string          // color / pattern
  area?: Rect                 // text / photo: bbox permitido
  mask?: string               // id de la forma de recorte (photo)
  elevation?: 0 | 1 | 2 | 3   // sombra declarada en manifest
}
type Template = { id: string; version: number; viewBox: string; layers: Layer[]; season?: string }
type Overrides = Record<string, { color?: string; patternId?: string; text?: string; fontId?: string;
  photo?: { url: string; x: number; y: number; scale: number; rotation: number } }>
type GarlandItem = { id: string; templateId: string; version: number; overrides: Overrides }
```
Pedido: `orders(id corto, items jsonb, created_at)`; fotos en bucket `photos/`.

## Convención para el diseñador (Corel)
El nombre de la capa de Corel se exporta como `id` del grupo (los ids de `<path>` son nombre + índice automático y se ignoran). Formato `<kind>-<nombre>`: el primer segmento es el tipo y el resto es libre (ej. `color-aro`, `photo-principal`, `text-nombre`, `fixed-arbol`, `mask-principal`). Solo minúsculas, números y guiones; sin espacios, acentos ni `_`. El orden de capas en Corel es el orden `z`.
- `photo-*` / `text-*`: la forma del grupo define el área editable (el texto/foto se ajusta a su bounding box).
- `mask-*`: recorte de la foto con el mismo nombre (`mask-principal` ↔ `photo-principal`).
- La paleta de cada capa `color-*` se define en el manifest, no en el nombre.
- Sombras: no se dibujan; se declaran en el manifest.
- Tareas de ingesta: quitar `<metadata>`, quitar el sufijo numérico que Corel añade si aparece, prefijar clases CSS (`.fil0`) e ids de gradientes (`id0`) por plantilla para evitar colisiones.
- Confirmado con un SVG real: Corel conserva los guiones en los ids de grupo. Pendiente en el spike 0.1: sufijos numéricos automáticos (p. ej. `verde-6177`) y nombres duplicados.

## Épicas y PBIs

Estado: ⬜ pendiente · 🔄 en curso · ✅ hecho (se actualiza al avanzar).

### E0 · Spikes (bloqueantes)
| PBI | Tareas | Criterio / tests |
|---|---|---|
| ⬜ 0.1 SVG de Corel | Exportar 3 diseños reales con la convención; verificar ids, clases, gradientes, `clipPath`, imágenes embebidas | Parser lee ids esperados; test con SVG fixture en `tests/fixtures/` |
| ⬜ 0.2 CORS/ancho de banda de imágenes | Probar imgbb vs Supabase Storage: CORS, rasterizar a canvas, tiempos en 4G | Decisión documentada; imagen cruzada no "tiñe" el canvas |
| ⬜ 0.3 Rasterizado SVG→imagen en móvil | Sombras, máscaras, patrones, `foreignObject` no usar; probar Safari iOS y Chrome Android | Preview idéntico en ambos; tiempo < 300 ms por banderín |
| ⬜ 0.4 Fuentes | Elegir 6–10 Google Fonts; verificar glifos (ñ, acentos) y carga de TTF para opentype | Test: todos los glifos de español presentes |

### E1 · Dominio: plantillas y overrides (puro, sin React)
| PBI | Tareas | Tests |
|---|---|---|
| ✅ 1.1 Tipos y esquema | `domain/template/types.ts`, validador del manifest | Manifest válido/ inválido, capas duplicadas, kind desconocido |
| ✅ 1.2 Reglas | Qué capas son editables, validar overrides contra plantilla (color en paleta, texto longitud, transform dentro de límites) | Tabla de casos por tipo de capa |
| ✅ 1.3 Hash de configuración | Hash estable de `templateId@version + overrides` (clave de caché) | Mismo input → mismo hash; orden de claves irrelevante |
| ✅ 1.4 Migración | v2 `{shape, designId, colorId}` → plantilla "día de muertos" + override de color; `share.ts` lee links viejos | Fixtures de links y localStorage antiguos; `tests/garland.test.ts` existente sigue verde |

### E2 · Compositor y render
| PBI | Tareas | Tests |
|---|---|---|
| ✅ 2.1 Compositor SVG | `render(template, overrides) → string SVG`; aplica color/patrón, inserta texto y foto con máscara, sombras por `elevation` | Snapshot de SVG por plantilla; ids sin colisión entre capas |
| ✅ 2.2 Paletas y patrones | Paletas con fill sólido o gradiente (dorado, plateado, rosa); patrones (tela mascota, cuadros) | Cada paletteId resuelve; patrón escala |
| ✅ 2.3 Rasterizador + caché | SVG→bitmap (canvas), caché LRU en memoria por hash (IndexedDB queda como mejora opcional), invalidación al editar; las fotos se incrustan como data URL antes de rasterizar | Cache hit no re-renderiza; cambio de override invalida |
| ⬜ 2.4 Texto a trazos | Reutilizar `opentype.js` para SVG de corte | Texto convertido a `<path>`; mismo bbox que el preview |

### E3 · UI móvil
| PBI | Tareas | Tests |
|---|---|---|
| ⬜ 3.1 Layout | Guirnalda arriba, preview de banderín al centro, hoja inferior ~1/3 `dvh` | e2e a 375×667 y 390×844 |
| ⬜ 3.2 Hoja inferior | Slide-in desde abajo, handle central para minimizar, gestos sin conflicto con scroll (`touch-action`), `prefers-reduced-motion` | Abre al tocar banderín; minimiza/restaura; no tapa el preview |
| ⬜ 3.3 Pestañas por tipo de capa | Fluent `TabList`: Color, Patrón, Texto, Foto (solo las que la plantilla tenga) | Pestañas se generan del manifest |
| ⬜ 3.4 Editor de texto | Input, fuente, color; teclado virtual con `visualViewport` | Texto limitado a su área; no se pierde foco |
| ⬜ 3.5 Editor de foto | Subir, redimensionar en cliente (lado largo ~1600 px), mover/escalar/rotar con gestos (`@use-gesture/react`), sugerencia de calidad no bloqueante | Transform clamp cubre la máscara; foto grande se reduce; sin bloqueo por baja resolución |
| ⬜ 3.6 Carrusel con previews | Reemplazar `BanderinRenderer` por imagen cacheada | Placeholder mientras genera; sin parpadeo |
| ⬜ 3.7 Onboarding del editor | Nuevos pasos en `OnboardingProvider` enfocados al editor | Replay desde ayuda |

### E4 · Backend y pedidos (Supabase)
| PBI | Tareas | Tests |
|---|---|---|
| 🔄 4.1 Esquema y RLS | Tabla `orders` con RLS activo y **sin permisos directos** para `anon`; escritura solo vía función `create_order(items)` (valida JSON, tamaño, máx. 10 items, URLs solo del bucket, genera id aleatorio ≥10 caracteres) y lectura solo vía `get_order(id)`; sin update/delete desde cliente; bucket `photos`: lectura pública, subida con límite de tipo/tamaño, sin update/delete | Políticas probadas con cliente anónimo: no puede listar, editar ni borrar |
| ⬜ 4.1b Anti-abuso | Turnstile en crear pedido/subir foto, Edge Function con rate limit por IP para la subida, spend cap y alertas de uso, Cloudflare delante del dominio, job de limpieza de huérfanos | Excede el límite → 429; sin token CAPTCHA → rechazo |
| ⬜ 4.2 Subida de fotos | Subir imagen reducida, URL persistida en overrides | Fallo de red reintenta; offline muestra error claro |
| 🔄 4.3 Guardar/cargar pedido | `orderId` corto en la URL; cargar items desde DB | Round-trip guardar→cargar idéntico |
| ⬜ 4.4 Exportación | ZIP: SVG compuesto, SVG de corte, fotos, `order.json`; adaptar `exportZip.ts` | Contenido del ZIP; texto en trazos |
| ⬜ 4.5 Límites | Cuotas, tamaño máximo, limpieza de fotos huérfanas | Job/ política documentada |

### E5 · Pipeline de contenido (sin deploy)
| PBI | Tareas | Tests |
|---|---|---|
| ⬜ 5.1 CLI de ingesta | `bun run content:ingest <svg>`: valida convención, SVGO, prefija clases/ids, quita metadata, genera manifest y miniatura | Fixtures válidos/ inválidos con mensajes claros |
| ⬜ 5.2 Catálogo | `catalog.json` versionado en Storage/CDN; la app lo lee en runtime con caché | Versión nueva visible sin deploy; fallback si falla red |
| ⬜ 5.3 Publicación | GitHub Action: valida y publica al hacer push al repo de contenido | Falla si el SVG viola la convención |
| ⬜ 5.4 Inmutabilidad | Plantilla `id@version`; pedidos viejos siguen renderizando con su versión | Test de carga de versión antigua |

### E6 · Temas y temporadas
Sí conviene un sistema de temas, pero simple: un `season.json` remoto, sin lógica por temporada en el código.
| PBI | Tareas | Tests |
|---|---|---|
| ⬜ 6.1 Modelo | `{ id, from, to, fluentTokens, banner, popup, loader, collectionIds }` | Resolución de temporada activa por fecha (zona horaria México) |
| ⬜ 6.2 Aplicación | Tema Fluent por tokens, banner/popup, loader temático, lazy load de assets | Sin temporada → tema base; `?tema=` fuerza preview |
| ⬜ 6.3 Catálogo por colección | Filtrar diseños por temporada; ruta opcional `/temporada/:id` | Ruta carga colección correcta |
| ⬜ 6.4 Accesibilidad | `prefers-reduced-motion`, popups descartables y recordados | Popup no reaparece tras cerrar |

### E7 · Cierre
Actualizar `docs/ARCHITECTURE.md`, regenerar grafo (`bun run graph` / `graph:check`), reglas de capas para los módulos nuevos (domain sigue puro), pasada de rendimiento en móvil gama baja.

## Orden recomendado
E0 → E1 → E2 (con un diseño de Navidad real) → E3 → E4 → E5 → E6 → E7.
E5.1 puede arrancar en paralelo con E2 porque produce los fixtures que usa el compositor.

## Riesgos abiertos
1. Ids/gradientes de Corel (E0.1). 2. CORS y retención de imágenes (E0.2). 3. Rendimiento del rasterizado en gama baja (E0.3). 4. Costo de egress de fotos en Supabase Pro si crece el tráfico (usar versiones medianas para preview).
