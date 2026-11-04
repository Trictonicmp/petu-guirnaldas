import { christmasDesigns, type DesignEntry } from '../domain/content/designs'
import type { CorelImport } from '../domain/content/corel'
import { composeSvg } from '../domain/render/compose'
import { defaultRenderContext } from '../domain/render/palettes'
import type { Overrides } from '../domain/template/types'
import { embedFonts, type EmbeddedFont } from './fontEmbed'

export const editorFonts = [
  { id: 'guirnaldas', label: 'Guirnaldas', family: 'Guirnaldas Font', url: '/assets/fonts/Guirnaldas-font.ttf' },
  { id: 'badger', label: 'Badger Script', family: 'Badger Script', url: '/assets/fonts/badger-script.ttf' },
]

export const editorRenderContext = {
  ...defaultRenderContext,
  fonts: Object.fromEntries(editorFonts.map(({ id, family }) => [id, family])),
}

const embeddedFonts: EmbeddedFont[] = editorFonts.map(({ family, url }) => ({ family, url }))

export type DesignImports = Record<string, CorelImport>

let importsPromise: Promise<DesignImports> | undefined

/** Descarga e importa los SVG de todos los diseños una sola vez. */
export function loadDesignImports(designs: DesignEntry[] = christmasDesigns): Promise<DesignImports> {
  importsPromise ??= Promise.all(designs.map(async (entry) => {
    const response = await fetch(entry.svgUrl)
    if (!response.ok) throw new Error(`No se pudo cargar la plantilla (${response.status}).`)
    const result = entry.importSvg(await response.text())
    if (result.issues.length) throw new Error(result.issues.map(({ message }) => message).join(' '))
    return [entry.id, result] as const
  })).then((entries) => Object.fromEntries(entries))
  importsPromise.catch(() => { importsPromise = undefined })
  return importsPromise
}

export async function renderBanderinSvg(imported: CorelImport, overrides: Overrides, scope: string): Promise<string> {
  const composed = composeSvg(imported.template, imported.assets, overrides, editorRenderContext, scope)
  return embedFonts(composed, embeddedFonts).catch(() => composed)
}

const previewCache = new Map<string, Promise<string>>()

/** URL de imagen para un banderín; se reutiliza mientras los overrides no cambien. */
export function getBanderinPreviewUrl(designId: string, imported: CorelImport, overrides: Overrides): Promise<string> {
  const key = `${designId}:${JSON.stringify(overrides)}`
  let url = previewCache.get(key)
  if (!url) {
    url = renderBanderinSvg(imported, overrides, `p${previewCache.size}`)
      .then((svg) => URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })))
    previewCache.set(key, url)
  }
  return url
}
