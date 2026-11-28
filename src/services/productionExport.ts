import { strToU8, zipSync } from 'fflate'
import { parse, type Font } from 'opentype.js'
import type { LayeredSlot } from '../domain/garland/layered'
import type { Overrides } from '../domain/template/types'
import { editorFonts, renderProductionSvg, type DesignImports } from './banderinPreview'
import { fetchAsDataUrl, type DataUrlFetcher } from './rasterize'

const fonts = new Map<string, Promise<Font>>()

function loadFont(id: string): Promise<Font> {
  const entry = editorFonts.find((font) => font.id === id)
  if (!entry) throw new Error(`Fuente no disponible: ${id}`)
  let loading = fonts.get(id)
  if (!loading) {
    loading = fetch(entry.url).then(async (response) => {
      if (!response.ok) throw new Error(`No se pudo cargar la fuente ${entry.label}.`)
      return parse(await response.arrayBuffer())
    })
    loading.catch(() => fonts.delete(id))
    fonts.set(id, loading)
  }
  return loading
}

export function createTextOutliner(loaded: ReadonlyMap<string, Font>) {
  return (text: string, fontId: string, x: number, y: number, fontSize: number): string => {
    if (!text.trim()) return ''
    const font = loaded.get(fontId)
    if (!font) throw new Error(`Fuente no disponible: ${fontId}`)
    for (const character of text) {
      if (!font.charToGlyphIndex(character)) throw new Error(`La fuente ${fontId} no admite un carácter del texto.`)
    }
    const left = x - font.getAdvanceWidth(text, fontSize) / 2
    const paths = font.getPaths(text, left, y, fontSize)
      .map((path) => path.toPathData(6))
      .filter(Boolean)
    if (!paths.length) throw new Error('No se pudieron convertir los textos a curvas.')
    return paths.map((path) => `<path d="${path}"/>`).join('')
  }
}

export async function createProductionZip(
  slots: LayeredSlot[],
  imports: DesignImports,
  missingPhotos: boolean,
  fetchPhoto: DataUrlFetcher = fetchAsDataUrl,
): Promise<Uint8Array> {
  if (missingPhotos) throw new Error('Faltan fotos del pedido. No se pueden generar archivos completos.')
  const configured = slots.filter((slot) => slot !== null)
  if (!configured.length) throw new Error('El pedido no contiene diseños para exportar.')
  const fontIds = new Set<string>()
  for (const slot of configured) {
    if (!imports[slot.designId]) throw new Error('La plantilla del pedido no está disponible.')
    for (const override of Object.values(slot.overrides)) {
      if (override.kind === 'text' && override.text.trim()) fontIds.add(override.fontId)
    }
  }
  const loaded = new Map(await Promise.all([...fontIds].map(async (id) => [id, await loadFont(id)] as const)))
  const outlineText = createTextOutliner(loaded)
  const photos = new Map<string, Promise<string>>()
  const files: Record<string, Uint8Array> = {}
  for (const [index, slot] of slots.entries()) {
    if (!slot) continue
    const overrides: Overrides = {}
    for (const [key, override] of Object.entries(slot.overrides)) {
      if (override.kind !== 'photo') {
        overrides[key] = override
        continue
      }
      let photo = photos.get(override.url)
      if (!photo) {
        photo = fetchPhoto(override.url).catch((reason: unknown) => {
          throw new Error('No se pudo cargar una foto original del pedido.', { cause: reason })
        })
        photos.set(override.url, photo)
      }
      const dataUrl = await photo
      if (!/^data:image\/(?:jpeg|png|webp);base64,/i.test(dataUrl)) {
        throw new Error('La foto original del pedido no tiene un formato compatible.')
      }
      overrides[key] = { ...override, url: dataUrl }
    }
    const svg = await renderProductionSvg(imports[slot.designId], overrides, `b${index + 1}`, outlineText)
    files[`banderin-${String(index + 1).padStart(2, '0')}.svg`] = strToU8(svg)
  }
  return zipSync(files, { level: 0 })
}
