import type { LayerAssets } from '../render/compose'
import type { Layer, Template, ValidationIssue } from '../template/types'

export type CorelLayerSpec = { sourceId: string; layer: Layer }

export type CorelTemplateSpec = { id: string; version: number; layers: CorelLayerSpec[] }

export type CorelImport = {
  template: Template
  assets: LayerAssets
  size: { widthMm: number; heightMm: number }
  issues: ValidationIssue[]
}

type SourcePath = { d: string; fill?: string }
type SourceGroup = { id: string; paths: SourcePath[] }

const ALLOWED_PATH_ATTRIBUTES = new Set(['id', 'class', 'd'])

const attributes = (source: string) => {
  const result: Record<string, string> = {}
  for (const match of source.matchAll(/([\w:-]+)="([^"]*)"/g)) result[match[1]] = match[2]
  return result
}

const parseClassFills = (svg: string) => {
  const fills = new Map<string, string>()
  const style = svg.match(/<style[^>]*>([\s\S]*?)<\/style>/)?.[1] ?? ''
  for (const rule of style.matchAll(/\.([\w-]+)\s*\{([^}]*)\}/g)) {
    const fill = rule[2].match(/fill:\s*([^;}\s]+)/)?.[1]
    if (fill) fills.set(rule[1], fill)
  }
  return fills
}

const parseGroups = (svg: string, issues: ValidationIssue[]) => {
  const classFills = parseClassFills(svg)
  const groups: SourceGroup[] = []
  for (const match of svg.matchAll(/<g id="([^"]+)">([\s\S]*?)<\/g>/g)) {
    const id = match[1]
    const content = match[2].replace(/<metadata[^>]*\/>/g, '')
    const paths: SourcePath[] = []
    for (const pathMatch of content.matchAll(/<path\s+([^>]*?)\/?>/g)) {
      const attrs = attributes(pathMatch[1])
      for (const name of Object.keys(attrs)) {
        if (!ALLOWED_PATH_ATTRIBUTES.has(name)) issues.push({ path: id, code: 'unsupported-attribute', message: `Group "${id}" has a path with unsupported attribute "${name}"` })
      }
      if (!attrs.d) continue
      paths.push({ d: attrs.d, fill: attrs.class ? classFills.get(attrs.class) : undefined })
    }
    const rest = content.replace(/<path\s+[^>]*?\/?>/g, '').trim()
    if (rest) issues.push({ path: id, code: 'unsupported-element', message: `Group "${id}" has elements other than paths` })
    groups.push({ id, paths })
  }
  return groups
}

const dimension = (svg: string, name: 'width' | 'height') => Number(svg.match(new RegExp(`<svg[^>]*\\s${name}="([\\d.]+)mm"`))?.[1]) || 0

// Normaliza un SVG exportado por CorelDRAW: quita metadatos, ids y clases y deja solo <path d>, para que
// el compositor controle el relleno. Los fills de capas fijas se resuelven desde las clases CSS.
export function importCorelSvg(svg: string, spec: CorelTemplateSpec): CorelImport {
  const issues: ValidationIssue[] = []
  const viewBox = svg.match(/<svg[^>]*\sviewBox="([^"]+)"/)?.[1]
  if (!viewBox) issues.push({ path: 'svg', code: 'missing-viewbox', message: 'The SVG has no viewBox' })

  const groups = new Map(parseGroups(svg, issues).map((group) => [group.id, group]))
  const used = new Set<string>()
  const assets: LayerAssets = {}

  for (const { sourceId, layer } of spec.layers) {
    const group = groups.get(sourceId)
    if (!group) {
      issues.push({ path: layer.id, code: 'missing-group', message: `Source group "${sourceId}" not found for layer "${layer.id}"` })
      continue
    }
    used.add(sourceId)
    if (layer.kind === 'photo' || layer.kind === 'text') continue
    if (layer.kind === 'fixed') {
      const gradient = group.paths.find((path) => path.fill?.startsWith('url('))
      if (gradient) {
        issues.push({ path: layer.id, code: 'fixed-gradient', message: `Fixed layer "${layer.id}" uses a gradient; make it an editable color layer` })
        continue
      }
      assets[layer.id] = group.paths.map((path) => `<path d="${path.d}"${path.fill ? ` fill="${path.fill}"` : ''}/>`).join('')
      continue
    }
    assets[layer.id] = group.paths.map((path) => `<path d="${path.d}"/>`).join('')
  }

  for (const id of groups.keys()) {
    if (!used.has(id)) issues.push({ path: id, code: 'unmapped-group', message: `Source group "${id}" is not mapped to any layer` })
  }

  return {
    template: { id: spec.id, version: spec.version, viewBox: viewBox ?? '', layers: spec.layers.map((entry) => entry.layer) },
    assets,
    size: { widthMm: dimension(svg, 'width'), heightMm: dimension(svg, 'height') },
    issues,
  }
}

// Píxeles necesarios para imprimir un área del viewBox a cierta densidad.
export function requiredPixels(areaUnits: number, viewBoxWidth: number, widthMm: number, ppi = 300) {
  return Math.ceil((areaUnits / viewBoxWidth) * (widthMm / 25.4) * ppi)
}
