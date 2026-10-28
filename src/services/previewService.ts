import { composeSvg, type LayerAssets } from '../domain/render/compose'
import type { RenderContext } from '../domain/render/fills'
import { hashConfiguration } from '../domain/template/hash'
import type { Overrides, Template } from '../domain/template/types'
import { createPreviewCache, type PreviewCache } from './previewCache'
import { inlineExternalImages, rasterizeSvgInBrowser, type DataUrlFetcher, type Rasterizer } from './rasterize'

export type PreviewRequest = {
  template: Template
  assets: LayerAssets
  overrides: Overrides
  context: RenderContext
  width: number
  height?: number
}

export type PreviewServiceDeps = {
  rasterize?: Rasterizer
  fetchDataUrl?: DataUrlFetcher
  createObjectUrl?: (blob: Blob) => string
  revokeObjectUrl?: (url: string) => void
  maxEntries?: number
}

export type PreviewService = {
  getPreviewUrl(request: PreviewRequest): Promise<string>
  getCachedUrl(request: PreviewRequest): string | undefined
  clear(): void
}

export const previewKey = ({ template, overrides, width, height }: Pick<PreviewRequest, 'template' | 'overrides' | 'width' | 'height'>) => {
  const [, , viewWidth, viewHeight] = template.viewBox.trim().split(/\s+/).map(Number)
  const resolvedHeight = height ?? Math.round(width * (viewHeight / viewWidth))
  return { key: `${hashConfiguration(template.id, template.version, overrides)}:${width}x${resolvedHeight}`, height: resolvedHeight }
}

export function createPreviewService(deps: PreviewServiceDeps = {}): PreviewService {
  const rasterize = deps.rasterize ?? rasterizeSvgInBrowser
  const createObjectUrl = deps.createObjectUrl ?? ((blob: Blob) => URL.createObjectURL(blob))
  const revokeObjectUrl = deps.revokeObjectUrl ?? ((url: string) => URL.revokeObjectURL(url))
  const cache: PreviewCache<string> = createPreviewCache<string>({ maxEntries: deps.maxEntries ?? 60, onEvict: revokeObjectUrl })

  return {
    getPreviewUrl(request) {
      const { key, height } = previewKey(request)
      return cache.get(key, async () => {
        const svg = composeSvg(request.template, request.assets, request.overrides, request.context, 'p')
        const inlined = await inlineExternalImages(svg, deps.fetchDataUrl)
        const blob = await rasterize(inlined, { width: request.width, height })
        return createObjectUrl(blob)
      })
    },
    getCachedUrl: (request) => cache.peek(previewKey(request).key),
    clear: () => cache.clear(),
  }
}
