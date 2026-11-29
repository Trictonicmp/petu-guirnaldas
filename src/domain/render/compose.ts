import { photoCoverSize } from './photoFrame'
import type { Layer, Overrides, PhotoLayer, Rect, Template, TextLayer } from '../template/types'
import { escapeXml, gradientMarkup, type FillDef, type RenderContext } from './fills'
import { layoutPrintedLayer } from './textLayout'

// Markup interno (sin <svg>) de cada capa. Las capas editables (color/pattern) no deben traer fill propio.
export type LayerAssets = Record<string, string>

const AVG_CHAR_WIDTH_EM = 0.55
const SHADOW_UNIT = 0.004

const round = (value: number) => Math.round(value * 100) / 100
const precise = (value: number) => Math.round(value * 1000000) / 1000000

export function fitTextSize(text: string, area: Rect): number {
  const byWidth = area.width / (Math.max(text.length, 1) * AVG_CHAR_WIDTH_EM)
  return round(Math.min(area.height, byWidth))
}

export function textFitsMinSize(text: string, layer: Pick<TextLayer, 'area' | 'minFontSize'>): boolean {
  return fitTextSize([...text].join(''), layer.area) >= (layer.minFontSize ?? 0)
}

function getAsset(assets: LayerAssets, layer: Layer) {
  const markup = assets[layer.id]
  if (markup === undefined) throw new Error(`Missing asset for layer "${layer.id}"`)
  return markup
}

export function composeSvg(
  template: Template,
  assets: LayerAssets,
  overrides: Overrides,
  context: RenderContext,
  scope = 'b',
): string {
  const viewBoxWidth = Number(template.viewBox.trim().split(/\s+/)[2]) || 1000
  const defs: string[] = []
  const body: string[] = []
  const prefix = `${scope}-`
  const layers = [...template.layers].sort((a, b) => a.z - b.z)
  const layerById = new Map(layers.map((layer) => [layer.id, layer]))

  const fillRef = (fill: FillDef, key: string) => {
    if (fill.type === 'solid') return escapeXml(fill.color)
    const id = `${prefix}grad-${key}`
    defs.push(gradientMarkup(id, fill))
    return `url(#${id})`
  }

  const shadowAttr = (layer: Layer) => {
    if (!layer.elevation) return ''
    const id = `${prefix}shadow-${layer.elevation}`
    if (!defs.some((def) => def.includes(`id="${id}"`))) {
      const amount = round(layer.elevation * viewBoxWidth * SHADOW_UNIT)
      defs.push(`<filter id="${id}" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="${amount}" stdDeviation="${amount}" flood-color="#000" flood-opacity="0.3"/></filter>`)
    }
    return ` filter="url(#${id})"`
  }

  const group = (layer: Layer, content: string, extra = '') =>
    body.push(`<g id="${prefix}${layer.id}"${extra}${shadowAttr(layer)}>${content}</g>`)

  const renderText = (layer: TextLayer) => {
    const override = overrides[layer.id]
    if (override?.kind !== 'text' || !override.text.trim()) return
    const swatch = context.swatches[layer.colorPaletteId]?.[override.colorId]
    const fill = swatch ? fillRef(swatch, layer.id) : '#000'
    const family = escapeXml(context.fonts[override.fontId] ?? 'sans-serif')
    if (layer.printed) {
      if (!context.measureText) throw new Error(`Font measurements required for layer "${layer.id}"`)
      const layout = layoutPrintedLayer(template, layer, override.text, override.fontId, override.sizePt ?? layer.printed.defaultSizePt, context.measureText)
      const clipId = `${prefix}text-clip-${layer.id}`
      defs.push(`<clipPath id="${clipId}"><rect x="${layer.area.x}" y="${layer.area.y}" width="${layer.area.width}" height="${layer.area.height}"/></clipPath>`)
      const outlineText = context.outlineText
      if (outlineText) {
        const paths = layout.lines.map(({ text, y }) => outlineText(text, override.fontId, layout.centerX, layout.centerY + y, layout.fontSize)).join('')
        group(layer, `<g fill="${fill}">${paths}</g>`, ` clip-path="url(#${clipId})"`)
        return
      }
      const lines = layout.lines.map(({ text, y }) => `<tspan x="${precise(layout.centerX)}" y="${precise(layout.centerY + y)}">${escapeXml(text)}</tspan>`).join('')
      group(layer, `<text text-anchor="middle" xml:space="preserve" font-family="${family}" font-size="${precise(layout.fontSize)}" fill="${fill}">${lines}</text>`, ` clip-path="url(#${clipId})"`)
      return
    }
    if (layer.fitMode === 'glyph-bounds') {
      if (!context.measureText) throw new Error(`Font measurements required for layer "${layer.id}"`)
      const { left, right, ascent, descent } = context.measureText(override.text, override.fontId)
      const width = left + right
      const height = ascent + descent
      if (![left, right, ascent, descent, width, height].every(Number.isFinite) || width <= 0 || height <= 0) {
        throw new Error(`Invalid font measurements for layer "${layer.id}"`)
      }
      const rotated = layer.rotation !== undefined || layer.guideRotation !== undefined
      const availableWidth = layer.rotation !== undefined ? layer.area.height : layer.area.width
      const availableHeight = layer.rotation !== undefined ? layer.area.width : layer.area.height
      const scale = Math.min(availableWidth / width, availableHeight / height)
      const cx = layer.area.x + layer.area.width / 2
      const cy = layer.area.y + layer.area.height / 2
      const x = (rotated ? 0 : cx) + (left - right) * scale / 2
      const y = (rotated ? 0 : cy) + (ascent - descent) * scale / 2
      const transform = rotated ? ` transform="translate(${precise(cx)} ${precise(cy)}) rotate(${precise(layer.guideRotation ?? layer.rotation ?? 0)})"` : ''
      if (context.outlineText) {
        group(layer, `<g${transform} fill="${fill}">${context.outlineText(override.text, override.fontId, x, y, scale)}</g>`)
        return
      }
      group(layer, `<text x="${precise(x)}" y="${precise(y)}"${transform} text-anchor="middle" xml:space="preserve" font-family="${family}" font-size="${precise(scale)}" fill="${fill}">${escapeXml(override.text)}</text>`)
      return
    }
    const size = fitTextSize(override.text, layer.area)
    const cx = round(layer.area.x + layer.area.width / 2)
    const cy = round(layer.area.y + layer.area.height / 2)
    if (context.outlineText) throw new Error(`Text layout not supported for production: "${layer.id}"`)
    group(layer, `<text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-family="${family}" font-size="${size}" fill="${fill}">${escapeXml(override.text)}</text>`)
  }

  const renderPhoto = (layer: PhotoLayer) => {
    const override = overrides[layer.id]
    if (override?.kind !== 'photo') return
    const clipId = `${prefix}clip-${layer.id}`
    const maskLayer = layer.maskLayerId ? layerById.get(layer.maskLayerId) : undefined
    const clipShape = maskLayer ? getAsset(assets, maskLayer) : `<rect x="${layer.area.x}" y="${layer.area.y}" width="${layer.area.width}" height="${layer.area.height}"/>`
    defs.push(`<clipPath id="${clipId}">${clipShape}</clipPath>`)

    const { x, y, scale, rotation } = override.transform
    const cx = layer.area.x + layer.area.width / 2
    const cy = layer.area.y + layer.area.height / 2
    const size = photoCoverSize(layer.area, override.aspect)
    const imageX = round(cx - size.width / 2)
    const imageY = round(cy - size.height / 2)
    const width = round(size.width)
    const height = round(size.height)
    if (context.flattenPhotoTransforms) {
      const tx = round(cx + x)
      const ty = round(cy + y)
      const factor = round(scale)
      const angle = round(rotation)
      const rotate = angle ? ` transform="rotate(${angle} ${tx} ${ty})"` : ''
      const image = `<image href="${escapeXml(override.url)}" x="${precise(tx + factor * (imageX + round(-cx)))}" y="${precise(ty + factor * (imageY + round(-cy)))}" width="${precise(factor * width)}" height="${precise(factor * height)}"${rotate} preserveAspectRatio="none"/>`
      group(layer, image, ` clip-path="url(#${clipId})"`)
      return
    }
    const transform = `translate(${round(cx + x)} ${round(cy + y)}) rotate(${round(rotation)}) scale(${round(scale)}) translate(${round(-cx)} ${round(-cy)})`
    const image = `<image href="${escapeXml(override.url)}" x="${imageX}" y="${imageY}" width="${width}" height="${height}" preserveAspectRatio="none"/>`
    group(layer, `<g transform="${transform}">${image}</g>`, ` clip-path="url(#${clipId})"`)
  }

  for (const layer of layers) {
    switch (layer.kind) {
      case 'mask':
        break
      case 'fixed':
        group(layer, getAsset(assets, layer))
        break
      case 'color': {
        const options = context.swatches[layer.paletteId] ?? {}
        const override = overrides[layer.id]
        const optionId = override?.kind === 'color' ? override.optionId : layer.optionIds?.[0] ?? Object.keys(options)[0]
        const fill = optionId ? options[optionId] : undefined
        group(layer, getAsset(assets, layer), fill ? ` fill="${fillRef(fill, layer.id)}"` : '')
        break
      }
      case 'pattern': {
        const options = context.patterns[layer.paletteId] ?? {}
        const override = overrides[layer.id]
        const optionId = override?.kind === 'pattern' ? override.optionId : layer.optionIds?.[0] ?? Object.keys(options)[0]
        const pattern = optionId ? options[optionId] : undefined
        if (!pattern) {
          group(layer, getAsset(assets, layer))
          break
        }
        if (pattern.fill) {
          group(layer, getAsset(assets, layer), ` fill="${fillRef(pattern.fill, layer.id)}"`)
          break
        }
        const patternId = `${prefix}fill-${layer.id}`
        const patternScale = pattern.unitsPerMm && template.unitsPerMm ? template.unitsPerMm / pattern.unitsPerMm : 1
        defs.push(`<pattern id="${patternId}" patternUnits="userSpaceOnUse" width="${pattern.width}" height="${pattern.height}"${patternScale === 1 ? '' : ` patternTransform="scale(${patternScale})"`}>${pattern.tile}</pattern>`)
        group(layer, getAsset(assets, layer), ` fill="url(#${patternId})"`)
        break
      }
      case 'text':
        renderText(layer)
        break
      case 'photo':
        renderPhoto(layer)
        break
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${escapeXml(template.viewBox)}"><defs>${defs.join('')}</defs>${body.join('')}</svg>`
}
