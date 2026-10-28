import { describe, expect, test } from 'bun:test'
import { createPreviewCache } from '../src/services/previewCache'
import { createPreviewService, previewKey, type PreviewRequest } from '../src/services/previewService'
import { inlineExternalImages } from '../src/services/rasterize'
import { defaultRenderContext } from '../src/domain/render/palettes'
import type { Template } from '../src/domain/template/types'

describe('createPreviewCache', () => {
  test('dedupes concurrent requests for the same key', async () => {
    const cache = createPreviewCache<string>({ maxEntries: 5 })
    let calls = 0
    const create = async () => {
      calls += 1
      return 'v'
    }
    const [a, b] = await Promise.all([cache.get('k', create), cache.get('k', create)])
    expect([a, b, calls]).toEqual(['v', 'v', 1])
    await cache.get('k', create)
    expect(calls).toBe(1)
  })

  test('evicts least recently used entries and calls onEvict', async () => {
    const evicted: string[] = []
    const cache = createPreviewCache<string>({ maxEntries: 2, onEvict: (_, key) => evicted.push(key) })
    await cache.get('a', async () => '1')
    await cache.get('b', async () => '2')
    await cache.get('a', async () => 'x')
    await cache.get('c', async () => '3')
    expect(evicted).toEqual(['b'])
    expect(cache.has('a') && cache.has('c') && !cache.has('b')).toBe(true)
  })

  test('does not cache failures and allows retry', async () => {
    const cache = createPreviewCache<string>({ maxEntries: 2 })
    await expect(cache.get('k', async () => Promise.reject(new Error('boom')))).rejects.toThrow('boom')
    expect(await cache.get('k', async () => 'ok')).toBe('ok')
  })

  test('clear evicts everything', async () => {
    const evicted: string[] = []
    const cache = createPreviewCache<string>({ maxEntries: 3, onEvict: (_, key) => evicted.push(key) })
    await cache.get('a', async () => '1')
    await cache.get('b', async () => '2')
    cache.clear()
    expect(evicted.sort()).toEqual(['a', 'b'])
    expect(cache.size).toBe(0)
  })
})

describe('inlineExternalImages', () => {
  test('replaces each distinct http(s) href once with a data url', async () => {
    const fetched: string[] = []
    const fetcher = async (url: string) => {
      fetched.push(url)
      return `data:image/png;base64,${fetched.length}`
    }
    const svg = '<image href="https://a.dev/x.jpg?a=1&amp;b=2"/><image href="https://a.dev/x.jpg?a=1&amp;b=2"/><image href="https://b.dev/y.jpg"/><use href="#local"/>'
    const result = await inlineExternalImages(svg, fetcher)
    expect(fetched).toEqual(['https://a.dev/x.jpg?a=1&b=2', 'https://b.dev/y.jpg'])
    expect(result).not.toContain('https://')
    expect(result).toContain('href="#local"')
  })

  test('returns the svg untouched without external images and propagates fetch errors', async () => {
    expect(await inlineExternalImages('<svg/>', async () => 'x')).toBe('<svg/>')
    await expect(inlineExternalImages('<image href="https://a.dev/x.jpg"/>', async () => Promise.reject(new Error('cors')))).rejects.toThrow('cors')
  })
})

describe('createPreviewService', () => {
  const template: Template = {
    id: 'demo',
    version: 1,
    viewBox: '0 0 1000 2000',
    layers: [
      { id: 'color-aro', kind: 'color', z: 1, paletteId: 'metalicos' },
      { id: 'photo-principal', kind: 'photo', z: 2, area: { x: 0, y: 0, width: 100, height: 100 } },
    ],
  }
  const request = (overrides: PreviewRequest['overrides'] = {}, width = 200): PreviewRequest => ({
    template,
    assets: { 'color-aro': '<path d="M0 0h1v1z"/>' },
    overrides,
    context: defaultRenderContext,
    width,
  })

  const setup = () => {
    const log = { rasterized: [] as { svg: string; width: number; height: number }[], revoked: [] as string[], fetched: [] as string[] }
    let counter = 0
    const service = createPreviewService({
      maxEntries: 2,
      rasterize: async (svg, { width, height }) => {
        log.rasterized.push({ svg, width, height })
        return new Blob([svg])
      },
      fetchDataUrl: async (url) => {
        log.fetched.push(url)
        return 'data:image/jpeg;base64,AAA'
      },
      createObjectUrl: () => `blob:${(counter += 1)}`,
      revokeObjectUrl: (url) => log.revoked.push(url),
    })
    return { service, log }
  }

  test('derives height from the viewBox aspect ratio and keys by config and size', () => {
    expect(previewKey(request()).height).toBe(400)
    expect(previewKey(request({}, 200)).key).not.toBe(previewKey(request({}, 300)).key)
    expect(previewKey(request({ 'color-aro': { kind: 'color', optionId: 'dorado' } })).key).not.toBe(previewKey(request()).key)
  })

  test('cache hit does not recompose or rasterize again', async () => {
    const { service, log } = setup()
    const first = await service.getPreviewUrl(request())
    const second = await service.getPreviewUrl(request())
    expect(second).toBe(first)
    expect(log.rasterized).toHaveLength(1)
    expect(log.rasterized[0]).toMatchObject({ width: 200, height: 400 })
    expect(service.getCachedUrl(request())).toBe(first)
  })

  test('changing an override invalidates (new key, new raster)', async () => {
    const { service, log } = setup()
    const a = await service.getPreviewUrl(request({ 'color-aro': { kind: 'color', optionId: 'dorado' } }))
    const b = await service.getPreviewUrl(request({ 'color-aro': { kind: 'color', optionId: 'plateado' } }))
    expect(a).not.toBe(b)
    expect(log.rasterized).toHaveLength(2)
  })

  test('inlines photos before rasterizing', async () => {
    const { service, log } = setup()
    const photo = { kind: 'photo' as const, url: 'https://img.dev/a.jpg', transform: { x: 0, y: 0, scale: 1, rotation: 0 } }
    await service.getPreviewUrl(request({ 'photo-principal': photo }))
    expect(log.fetched).toEqual(['https://img.dev/a.jpg'])
    expect(log.rasterized[0].svg).toContain('href="data:image/jpeg;base64,AAA"')
    expect(log.rasterized[0].svg).not.toContain('https://img.dev')
  })

  test('revokes object urls of evicted previews and on clear', async () => {
    const { service, log } = setup()
    await service.getPreviewUrl(request({}, 100))
    await service.getPreviewUrl(request({}, 200))
    await service.getPreviewUrl(request({}, 300))
    expect(log.revoked).toEqual(['blob:1'])
    service.clear()
    expect(log.revoked.sort()).toEqual(['blob:1', 'blob:2', 'blob:3'])
  })
})
