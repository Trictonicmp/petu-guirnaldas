import type { LayerAssets } from '../render/compose'
import type { Layer, Rect, Template, ValidationIssue } from '../template/types'

export type CorelLayerSpec = {
  sourceId: string
  layer: Layer
  /** El área de una capa de texto/foto se toma del rectángulo que envuelve al grupo guía. */
  areaFromSource?: boolean
  /** Invierte 180° el sentido de una guía rectangular transformada. */
  invertGuide?: boolean
  /** Si el grupo no existe, la capa se omite sin error. */
  optional?: boolean
}
export type CorelTemplateSpec = {
  id: string
  version: number
  layers: CorelLayerSpec[]
  /** Grupos del SVG que se ignoran a propósito (p. ej. texto de ejemplo del diseñador). */
  ignoreSources?: string[]
}
export type CorelImport = {
  template: Template
  assets: LayerAssets
  size: { widthMm: number; heightMm: number }
  issues: ValidationIssue[]
}

type SourcePath = { d: string; fill?: string; stroke?: { color: string; width: number; miterLimit?: number } }
type SourceRect = Rect & { rx?: number; ry?: number; fill?: string; guideRotation?: number }
type SourceCircle = { cx: number; cy: number; r: number; fill?: string }
type SourceGroup = {
  id: string
  paths: SourcePath[]
  rects: SourceRect[]
  circles: SourceCircle[]
  images: string[]
  order: { kind: 'path' | 'rect' | 'circle' | 'image'; index: number; position: number }[]
}
const ALLOWED_PATH_ATTRIBUTES = new Set(['id', 'class', 'd'])

const attributes = (source: string) => {
  const result: Record<string, string> = {}
  for (const match of source.matchAll(/([\w:-]+)="([^"]*)"/g)) result[match[1]] = match[2]
  return result
}

function transformedGuideRect(rect: Rect, transform: string): (Rect & { guideRotation: number }) | undefined {
  const matrix = transform.match(/^matrix\(\s*([^()]*)\s*\)$/)
  if (!matrix) return undefined
  const values = matrix[1].trim().split(/[\s,]+/)
  if (values.length !== 6 || values.some((value) => !value || !Number.isFinite(Number(value)))) return undefined
  const [a, b, c, d, e, f] = values.map(Number)
  const scaleX = Math.hypot(a, b)
  const scaleY = Math.hypot(c, d)
  if (!scaleX || !scaleY || a * d - b * c <= 0 || Math.abs(a * c + b * d) > 0.00001 * scaleX * scaleY) return undefined
  const centerX = rect.x + rect.width / 2
  const centerY = rect.y + rect.height / 2
  const width = rect.width * scaleX
  const height = rect.height * scaleY
  const x = a * centerX + c * centerY + e - width / 2
  const y = b * centerX + d * centerY + f - height / 2
  if (![x, y, width, height].every(Number.isFinite)) return undefined
  return { x, y, width, height, guideRotation: Math.atan2(b, a) * 180 / Math.PI }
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

const parseClassStrokes = (svg: string) => {
  const strokes = new Map<string, { color: string; width: number; miterLimit?: number } | null>()
  const style = svg.match(/<style[^>]*>([\s\S]*?)<\/style>/)?.[1] ?? ''
  for (const rule of style.matchAll(/\.([\w-]+)\s*\{([^}]*)\}/g)) {
    const declarations = [...rule[2].matchAll(/(?:^|;)\s*(stroke(?:-[\w-]+)?)\s*:\s*([^;}\s]+)/g)]
    if (!declarations.length) continue
    const props = Object.fromEntries(declarations.map((match) => [match[1], match[2]]))
    const width = props['stroke-width'] === undefined ? 1 : Number(props['stroke-width'])
    const miterLimit = props['stroke-miterlimit'] === undefined ? undefined : Number(props['stroke-miterlimit'])
    if (declarations.some((match) => !['stroke', 'stroke-width', 'stroke-miterlimit'].includes(match[1])) ||
        !/^(?:#[0-9a-f]{3,4}|#[0-9a-f]{6}|#[0-9a-f]{8}|none)$/i.test(props.stroke ?? '') ||
        !Number.isFinite(width) || width < 0 ||
        (miterLimit !== undefined && (!Number.isFinite(miterLimit) || miterLimit < 1))) {
      strokes.set(rule[1], null)
    } else strokes.set(rule[1], { color: props.stroke, width, miterLimit })
  }
  return strokes
}

const parseGroups = (svg: string, issues: ValidationIssue[], ignored: Set<string>) => {
  const classFills = parseClassFills(svg)
  const classStrokes = parseClassStrokes(svg)
  const fillFor = (classes: string | undefined) => classes?.split(/\s+/).map((name) => classFills.get(name)).find((fill) => fill !== undefined)
  const groups: SourceGroup[] = []
  for (const { id, content: rawContent } of topLevelGroups(svg)) {
    if (ignored.has(id)) continue
    const content = rawContent.replace(/<metadata[^>]*\/>/g, '').replace(/<\/?g(?:\s[^>]*?)?>/g, '')
    const paths: SourcePath[] = []
    const order: SourceGroup['order'] = []
    for (const pathMatch of content.matchAll(/<path\s+([^>]*?)\/?>/g)) {
      const attrs = attributes(pathMatch[1])
      for (const name of Object.keys(attrs)) {
        if (!ALLOWED_PATH_ATTRIBUTES.has(name)) issues.push({ path: id, code: 'unsupported-attribute', message: `Group "${id}" has a path with unsupported attribute "${name}"` })
      }
      if (!attrs.d) continue
      const strokeClasses = (attrs.class ?? '').split(/\s+/).filter((name) => classStrokes.has(name))
      const stroke = strokeClasses.length === 1 ? classStrokes.get(strokeClasses[0]) : undefined
      if (strokeClasses.length > 1 || stroke === null) {
        issues.push({ path: id, code: 'unsupported-stroke', message: `Group "${id}" has an unsupported path stroke` })
      }
      order.push({ kind: 'path', index: paths.length, position: pathMatch.index })
      paths.push({ d: attrs.d, fill: fillFor(attrs.class), stroke: stroke ?? undefined })
    }
    for (const polygon of content.matchAll(/<polygon\s+([^>]*?)\/?>/g)) {
      const attrs = attributes(polygon[1])
      const points = attrs.points ?? ''
      const coordinates = points.trim().split(/[\s,]+/).map(Number)
      const supported = Object.keys(attrs).every((name) => ['id', 'class', 'points'].includes(name))
      if (!supported || !/^[\d\s,.\-+eE]+$/.test(points) || coordinates.length < 6 ||
          coordinates.length % 2 !== 0 || !coordinates.every(Number.isFinite)) {
        issues.push({ path: id, code: 'unsupported-polygon', message: `Group "${id}" has an unsupported polygon` })
        continue
      }
      const pairs = Array.from({ length: coordinates.length / 2 }, (_, index) => `${coordinates[index * 2]} ${coordinates[index * 2 + 1]}`)
      order.push({ kind: 'path', index: paths.length, position: polygon.index })
      paths.push({ d: `M${pairs.join('L')}Z`, fill: fillFor(attrs.class) })
    }
    const rects: SourceRect[] = []
    for (const rectMatch of content.matchAll(/<rect\s+([^>]*?)\/?>/g)) {
      const attrs = attributes(rectMatch[1])
      const rect = { x: Number(attrs.x ?? 0), y: Number(attrs.y ?? 0), width: Number(attrs.width), height: Number(attrs.height) }
      const rx = attrs.rx === undefined ? undefined : Number(attrs.rx)
      const ry = attrs.ry === undefined ? undefined : Number(attrs.ry)
      const supported = Object.keys(attrs).every((name) => ['id', 'class', 'x', 'y', 'width', 'height', 'rx', 'ry', 'transform'].includes(name))
      const transformed = attrs.transform === undefined ? undefined : transformedGuideRect(rect, attrs.transform)
      if (supported && Object.values(rect).every(Number.isFinite) && rect.width > 0 && rect.height > 0 &&
          (attrs.transform === undefined || (transformed && rx === undefined && ry === undefined)) &&
          (rx === undefined || (Number.isFinite(rx) && rx >= 0)) && (ry === undefined || (Number.isFinite(ry) && ry >= 0))) {
        order.push({ kind: 'rect', index: rects.length, position: rectMatch.index })
        rects.push({ ...(transformed ?? rect), rx, ry, fill: fillFor(attrs.class) })
      } else issues.push({ path: id, code: 'invalid-rect', message: `Group "${id}" has an unsupported rectangle` })
    }
    const images: string[] = []
    const circles: SourceCircle[] = []
    for (const circleMatch of content.matchAll(/<circle\s+([^>]*?)\/?>/g)) {
      const attrs = attributes(circleMatch[1])
      const circle = { cx: Number(attrs.cx), cy: Number(attrs.cy), r: Number(attrs.r), fill: fillFor(attrs.class) }
      if (!Object.keys(attrs).every((name) => ['id', 'class', 'cx', 'cy', 'r'].includes(name)) ||
          ![circle.cx, circle.cy, circle.r].every(Number.isFinite) || circle.r <= 0 ||
          attrs.cx === undefined || attrs.cy === undefined || attrs.r === undefined) {
        issues.push({ path: id, code: 'invalid-circle', message: `Group "${id}" has an unsupported circle` })
        continue
      }
      order.push({ kind: 'circle', index: circles.length, position: circleMatch.index })
      circles.push(circle)
    }
    for (const imageMatch of content.matchAll(/<image\s+([^>]*?)\/>/g)) {
      const attrs = attributes(imageMatch[1])
      const href = (attrs.href ?? attrs['xlink:href'] ?? '').replace(/\s/g, '')
      const geometry = [attrs.x, attrs.y, attrs.width, attrs.height].map(Number)
      const supported = Object.keys(attrs).every((name) => ['id', 'x', 'y', 'width', 'height', 'href', 'xlink:href'].includes(name))
      if (!supported || !/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(href) ||
        !geometry.every(Number.isFinite) || geometry[2] <= 0 || geometry[3] <= 0) {
        issues.push({ path: id, code: 'unsupported-image', message: `Group "${id}" has an unsupported embedded image` })
        continue
      }
      order.push({ kind: 'image', index: images.length, position: imageMatch.index })
      images.push(`<image x="${geometry[0]}" y="${geometry[1]}" width="${geometry[2]}" height="${geometry[3]}" href="${href}"/>`)
    }
    const rest = content.replace(/<path\s+[^>]*?\/?>/g, '').replace(/<rect\s+[^>]*?\/?>/g, '').replace(/<polygon\s+[^>]*?\/?>/g, '').replace(/<circle\s+[^>]*?\/?>/g, '').replace(/<image\s+[^>]*?\/>/g, '').trim()
    if (rest) issues.push({ path: id, code: 'unsupported-element', message: `Group "${id}" has elements other than paths` })
    groups.push({ id, paths, rects, circles, images, order: order.sort((a, b) => a.position - b.position) })
  }
  return groups
}

const dimension = (svg: string, name: 'width' | 'height') =>
  Number(svg.match(new RegExp(`<svg[^>]*\\s${name}="([\\d.]+)mm"`))?.[1]) || 0

function topLevelGroups(svg: string): { id: string; content: string }[] {
  const groups: { id: string; content: string }[] = []
  let depth = 0
  let start = 0
  let id = ''
  for (const match of svg.matchAll(/<\/?g(?:\s[^>]*?)?>/g)) {
    if (match[0].startsWith('</')) {
      depth--
      if (depth === 0 && id) groups.push({ id, content: svg.slice(start, match.index) })
    } else {
      if (depth === 0) {
        id = match[0].match(/^<g id="([^"]+)">$/)?.[1] ?? ''
        start = match.index + match[0].length
      }
      depth++
    }
  }
  return groups
}

function validateGroupStructure(svg: string, issues: ValidationIssue[]) {
  const ids = new Set<string>()
  let depth = 0
  for (const match of svg.matchAll(/<\/?g(?:\s[^>]*?)?>/g)) {
    const tag = match[0]
    if (tag.startsWith('</')) {
      depth--
      if (depth < 0) break
      continue
    }
    const id = tag.match(/^<g id="([^"]+)">$/)?.[1]
    if ((!id && !(depth > 0 && tag === '<g>')) || (id && ids.has(id))) {
      issues.push({ path: 'svg', code: 'unsupported-groups', message: 'El SVG contiene grupos duplicados, anidados o con atributos no admitidos' })
      return
    }
    if (id) ids.add(id)
    depth++
  }
  if (depth !== 0) issues.push({ path: 'svg', code: 'unsupported-groups', message: 'El SVG contiene grupos sin cerrar' })
}

export function inspectCorelSvg(svg: string) {
  const issues: ValidationIssue[] = []
  validateGroupStructure(svg, issues)
  const groups = parseGroups(svg, issues, new Set())
  const ids = groups.map((group) => group.id)
  return {
    groups: ids,
    size: { widthMm: dimension(svg, 'width'), heightMm: dimension(svg, 'height') },
    viewBox: svg.match(/<svg[^>]*\sviewBox="([^"]+)"/)?.[1] ?? '',
    issues,
  }
}

function unionRects(rects: Rect[]): Rect | undefined {
  if (!rects.length) return undefined
  const minX = Math.min(...rects.map((rect) => rect.x))
  const minY = Math.min(...rects.map((rect) => rect.y))
  const maxX = Math.max(...rects.map((rect) => rect.x + rect.width))
  const maxY = Math.max(...rects.map((rect) => rect.y + rect.height))
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}

const ARGUMENTS: Record<string, number> = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, z: 0 }

/** Rectángulo que envuelve los puntos (incluidos los de control) de rutas M/L/H/V/C/S/Q/T/Z. */
export function pathsBounds(paths: string[]): Rect | undefined {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  const add = (x: number, y: number) => {
    minX = Math.min(minX, x)
    minY = Math.min(minY, y)
    maxX = Math.max(maxX, x)
    maxY = Math.max(maxY, y)
  }
  for (const d of paths) {
    let x = 0
    let y = 0
    let startX = 0
    let startY = 0
    for (const segment of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
      const command = segment[1]
      const lower = command.toLowerCase()
      const count = ARGUMENTS[lower]
      if (count === undefined) return undefined
      const relative = command === lower
      const values = (segment[2].match(/-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? []).map(Number)
      if (lower === 'z') {
        x = startX
        y = startY
        continue
      }
      for (let index = 0; index + count <= values.length; index += count) {
        const args = values.slice(index, index + count)
        const baseX = relative ? x : 0
        const baseY = relative ? y : 0
        if (lower === 'h') {
          x = baseX + args[0]
          add(x, y)
        } else if (lower === 'v') {
          y = baseY + args[0]
          add(x, y)
        } else {
          for (let point = 0; point < args.length; point += 2) add(baseX + args[point], baseY + args[point + 1])
          x = baseX + args[args.length - 2]
          y = baseY + args[args.length - 1]
        }
        if (lower === 'm') {
          startX = x
          startY = y
        }
      }
    }
  }
  return Number.isFinite(minX) ? { x: minX, y: minY, width: maxX - minX, height: maxY - minY } : undefined
}

export function importCorelSvg(svg: string, spec: CorelTemplateSpec): CorelImport {
  const issues: ValidationIssue[] = []
  validateGroupStructure(svg, issues)
  const viewBox = svg.match(/<svg[^>]*\sviewBox="([^"]+)"/)?.[1]
  if (!viewBox) issues.push({ path: 'svg', code: 'missing-viewbox', message: 'The SVG has no viewBox' })
  const ignored = new Set(spec.ignoreSources)
  const groups = new Map(parseGroups(svg, issues, ignored).map((group) => [group.id, group]))
  const used = new Set<string>()
  const assets: LayerAssets = {}
  const layers: Layer[] = []

  for (const { sourceId, layer: specLayer, areaFromSource, invertGuide, optional } of spec.layers) {
    let layer = specLayer
    const group = groups.get(sourceId)
    if (!group) {
      if (optional) continue
      issues.push({ path: layer.id, code: 'missing-group', message: `Source group "${sourceId}" not found for layer "${layer.id}"` })
      continue
    }
    used.add(sourceId)
    const transformedRects = group.rects.filter((rect) => rect.guideRotation !== undefined)
    if (invertGuide && !transformedRects.length) {
      issues.push({ path: layer.id, code: 'invalid-guide', message: `Guide "${sourceId}" must have a transformed rectangle to reverse its direction` })
      continue
    }
    if (transformedRects.length && !(areaFromSource && layer.kind === 'text' && layer.fitMode === 'glyph-bounds' &&
        !layer.printed && layer.rotation === undefined && group.rects.length === 1 && !group.paths.length && !group.circles.length && !group.images.length)) {
      issues.push({ path: layer.id, code: 'invalid-guide', message: `Transformed rectangle in "${sourceId}" requires a single glyph-bounds text guide without another rotation` })
      continue
    }
    if (group.images.length && layer.kind !== 'fixed') {
      issues.push({ path: layer.id, code: 'unsupported-image', message: `Images are only supported in fixed layers: "${layer.id}"` })
      continue
    }
    if (areaFromSource && (layer.kind === 'text' || layer.kind === 'photo')) {
      if (group.circles.length) {
        issues.push({ path: layer.id, code: 'invalid-guide', message: `Guide group "${sourceId}" contains an unsupported circle` })
        continue
      }
      const boxes = [...group.rects]
      const pathBox = pathsBounds(group.paths.map((path) => path.d))
      if (group.paths.length && !pathBox) {
        issues.push({ path: layer.id, code: 'invalid-guide', message: `Guide group "${sourceId}" has an unsupported path` })
        continue
      }
      if (pathBox) boxes.push(pathBox)
      const area = unionRects(boxes)
      if (!area || area.width <= 0 || area.height <= 0) {
        issues.push({ path: layer.id, code: 'invalid-guide', message: `Guide group "${sourceId}" has no measurable area` })
        continue
      }
      const guideRotation = transformedRects[0]?.guideRotation
      layer = layer.kind === 'text' && guideRotation !== undefined
        ? { ...layer, area, guideRotation: guideRotation + (invertGuide ? 180 : 0) }
        : { ...layer, area }
    }
    layers.push(layer)
    if (layer.kind === 'photo' || layer.kind === 'text') continue
    if (layer.kind === 'fixed') {
      const gradient = [...group.paths, ...group.rects, ...group.circles].find((shape) => shape.fill?.startsWith('url('))
      if (gradient) {
        issues.push({ path: layer.id, code: 'fixed-gradient', message: `Fixed layer "${layer.id}" uses a gradient; make it an editable color layer` })
        continue
      }
      assets[layer.id] = groupMarkup(group, true)
      continue
    }
    assets[layer.id] = groupMarkup(group, false, layer.kind === 'mask')
  }

  for (const id of groups.keys()) {
    if (!used.has(id)) issues.push({ path: id, code: 'unmapped-group', message: `Source group "${id}" is not mapped to any layer` })
  }

  return {
    template: { id: spec.id, version: spec.version, viewBox: viewBox ?? '', layers, unitsPerMm: dimension(svg, 'width') > 0 ? Number((viewBox ?? '').trim().split(/\s+/)[2]) / dimension(svg, 'width') : undefined },
    assets,
    size: { widthMm: dimension(svg, 'width'), heightMm: dimension(svg, 'height') },
    issues,
  }

  function rectMarkup(rect: SourceRect, fixed: boolean): string {
    return `<rect x="${rect.x}" y="${rect.y}" width="${rect.width}" height="${rect.height}"${rect.rx === undefined ? '' : ` rx="${rect.rx}"`}${rect.ry === undefined ? '' : ` ry="${rect.ry}"`}${fixed && rect.fill ? ` fill="${rect.fill}"` : ''}/>`
  }

  function groupMarkup(group: SourceGroup, fixed: boolean, mask = false): string {
    return group.order.map(({ kind, index }) => {
      if (kind === 'rect') return rectMarkup(group.rects[index], fixed)
      if (kind === 'image') return group.images[index]
      if (kind === 'circle') {
        const circle = group.circles[index]
        return `<circle cx="${circle.cx}" cy="${circle.cy}" r="${circle.r}"${fixed && circle.fill ? ` fill="${circle.fill}"` : ''}/>`
      }
      const path = group.paths[index]
      const stroke = !mask && path.stroke
        ? ` stroke="${path.stroke.color}" stroke-width="${path.stroke.width}"${path.stroke.miterLimit === undefined ? '' : ` stroke-miterlimit="${path.stroke.miterLimit}"`}`
        : ''
      return `<path d="${path.d}"${fixed ? (path.fill ? ` fill="${path.fill}"` : '') : ` fill-rule="evenodd"${mask ? ' clip-rule="evenodd"' : ''}`}${stroke}/>`
    }).join('')
  }
}
