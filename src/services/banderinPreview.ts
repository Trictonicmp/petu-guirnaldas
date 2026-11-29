import { availableChristmasDesigns, type DesignEntry } from '../domain/content/designs'
import type { CorelImport } from '../domain/content/corel'
import { composeSvg } from '../domain/render/compose'
import { defaultRenderContext } from '../domain/render/palettes'
import type { RenderContext } from '../domain/render/fills'
import { countWords, layoutPrintedLayer } from '../domain/render/textLayout'
import type { Overrides } from '../domain/template/types'
import { embedFonts, type EmbeddedFont } from './fontEmbed'

export const editorFonts = [
  { id: 'writing-christmas', label: 'Writing Christmas', family: 'Writing Christmas', url: '/assets/fonts/Writing%20Christmas.otf' },
  { id: 'thick', label: 'Thick', family: 'Thick', url: '/assets/fonts/Thick.otf' },
  { id: 'mama', label: 'Mama', family: 'Mama', url: '/assets/fonts/Mama.otf' },
  { id: 'holiday-seasons', label: 'Holiday Seasons', family: 'Holiday Seasons', url: '/assets/fonts/Holiday%20Seasons.otf' },
  { id: 'christmas', label: 'Christmas', family: 'Christmas', url: '/assets/fonts/Christmas.otf' },
  { id: 'andryan', label: 'Andryan', family: 'Andryan', url: '/assets/fonts/Andryan.otf' },
  { id: 'emilys-candy', label: 'Emilys Candy', family: 'Emilys Candy', url: '/assets/fonts/EmilysCandy-Regular.ttf' },
  { id: 'normal', label: 'Normal', family: 'Normal', url: '/assets/fonts/Normal.otf' },
  { id: 'jolly-scriptble', label: 'Jolly Scriptble', family: 'Jolly Scriptble', url: '/assets/fonts/Jolly%20Scriptble.otf' },
]

export const editorRenderContext = {
  ...defaultRenderContext,
  fonts: Object.fromEntries(editorFonts.map(({ id, family }) => [id, family])),
}

const embeddedFonts: EmbeddedFont[] = editorFonts.map(({ family, url }) => ({ family, url }))
const loadedFonts = new Map<string, Promise<FontFace>>()

function loadEditorFont(id: string): Promise<FontFace> {
  const font = editorFonts.find((entry) => entry.id === id)
  if (!font) throw new Error(`Fuente no disponible: ${id}`)
  let loading = loadedFonts.get(id)
  if (!loading) {
    loading = new FontFace(font.family, `url("${font.url}")`).load().then((face) => {
      document.fonts.add(face)
      return face
    })
    loading.catch(() => loadedFonts.delete(id))
    loadedFonts.set(id, loading)
  }
  return loading
}

export type DesignImports = Record<string, CorelImport>

let importsPromise: Promise<DesignImports> | undefined
let importsKey: string | undefined

async function textMeasurement(fontIds: string[]) {
  await Promise.all([...new Set(fontIds)].map(loadEditorFont))
  const canvas = fontIds.length ? document.createElement('canvas').getContext('2d') : null
  if (fontIds.length && !canvas) throw new Error('No se puede medir el texto en este navegador.')
  return (text: string, fontId: string) => {
    if (!canvas) throw new Error('No se puede medir el texto en este navegador.')
    const family = editorRenderContext.fonts[fontId]
    if (!family) throw new Error(`Fuente no disponible: ${fontId}`)
    canvas.font = `1000px "${family}"`
    canvas.textAlign = 'center'
    canvas.textBaseline = 'alphabetic'
    const metric = canvas.measureText(text)
    return {
      left: metric.actualBoundingBoxLeft / 1000,
      right: metric.actualBoundingBoxRight / 1000,
      ascent: metric.actualBoundingBoxAscent / 1000,
      descent: metric.actualBoundingBoxDescent / 1000,
    }
  }
}

export async function printedTextIssue(imported: CorelImport, overrides: Overrides): Promise<string | undefined> {
  for (const layer of imported.template.layers) {
    if (layer.kind !== 'text' || !layer.printed) continue
    const override = overrides[layer.id]
    if (override?.kind !== 'text' || !override.text.trim()) continue
    if (countWords(override.text) > layer.printed.maxWords) return `La frase supera ${layer.printed.maxWords} palabras.`
    if (override.text.length > layer.maxLength) return 'La frase es demasiado larga.'
    const size = override.sizePt ?? layer.printed.defaultSizePt
    if (!layer.printed.sizesPt.includes(size) || !layer.fontIds.includes(override.fontId)) return 'El tamaño o la fuente de la frase no son válidos.'
    const measure = await textMeasurement([override.fontId])
    if (!layoutPrintedLayer(imported.template, layer, override.text, override.fontId, size, measure).fits) {
      return 'La frase no cabe en el área. Reduce el tamaño o modifica el texto.'
    }
  }
}

/** Descarga e importa los SVG de todos los diseños una sola vez. */
export function loadDesignImports(designs: DesignEntry[] = availableChristmasDesigns): Promise<DesignImports> {
  const key = JSON.stringify(designs.map(({ id, svgUrl }) => [id, svgUrl]))
  if (importsPromise && importsKey === key) return importsPromise
  importsKey = key
  importsPromise = Promise.all(designs.map(async (entry) => {
    const response = await fetch(entry.svgUrl)
    if (!response.ok) throw new Error(`No se pudo cargar la plantilla (${response.status}).`)
    const result = entry.importSvg(await response.text())
    if (result.issues.length) throw new Error(result.issues.map(({ message }) => message).join(' '))
    return [entry.id, result] as const
  })).then((entries) => Object.fromEntries(entries))
  importsPromise.catch(() => {
    if (importsKey === key) {
      importsPromise = undefined
      importsKey = undefined
    }
  })
  return importsPromise
}

export async function renderBanderinSvg(imported: CorelImport, overrides: Overrides, scope: string): Promise<string> {
  const textLayers = imported.template.layers.filter((layer) => layer.kind === 'text' && (layer.fitMode === 'glyph-bounds' || layer.printed))
  const fontIds = textLayers.flatMap((layer) => {
    const override = overrides[layer.id]
    return override?.kind === 'text' && override.text.trim() ? [override.fontId] : []
  })
  const measureText = await textMeasurement(fontIds)
  const composed = composeSvg(imported.template, imported.assets, overrides, {
    ...editorRenderContext,
    measureText,
  }, scope)
  return embedFonts(composed, embeddedFonts)
}

export async function renderProductionSvg(
  imported: CorelImport,
  overrides: Overrides,
  scope: string,
  outlineText: NonNullable<RenderContext['outlineText']>,
): Promise<string> {
  const { widthMm, heightMm } = imported.size
  if (![widthMm, heightMm].every((value) => Number.isFinite(value) && value > 0)) {
    throw new Error('El diseño no tiene medidas físicas válidas.')
  }
  const fontIds = imported.template.layers.flatMap((layer) => {
    if (layer.kind !== 'text') return []
    const override = overrides[layer.id]
    return override?.kind === 'text' && override.text.trim() ? [override.fontId] : []
  })
  const measureText = await textMeasurement(fontIds)
  const svg = composeSvg(imported.template, imported.assets, overrides, {
    ...editorRenderContext, measureText, outlineText, flattenPhotoTransforms: true,
  }, scope)
  return svg
    .replace('<svg ', `<svg xmlns:xlink="http://www.w3.org/1999/xlink" width="${widthMm}mm" height="${heightMm}mm" `)
    .replace(/<image\b[^>]*>/g, (image) => image.replace(/\shref="/g, ' xlink:href="'))
}

const previewCache = new Map<string, Promise<string>>()

/** URL de imagen para un banderín; se reutiliza mientras los overrides no cambien. */
export function getBanderinPreviewUrl(designId: string, imported: CorelImport, overrides: Overrides): Promise<string> {
  const key = `${designId}:${JSON.stringify(overrides)}`
  let url = previewCache.get(key)
  if (!url) {
    url = renderBanderinSvg(imported, overrides, `p${previewCache.size}`)
      .then((svg) => URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })))
    url.catch(() => previewCache.delete(key))
    previewCache.set(key, url)
  }
  return url
}
