import { describe, expect, test } from 'bun:test'
import {
  createMemoryOrderRepository,
  createSupabaseOrderRepository,
  MAX_PHOTO_BYTES,
  OrderError,
  prepareOrderSlots,
  type OrderSlots,
  type SupabaseLike,
} from '../src/services/orderRepository'
import type { Template } from '../src/domain/template/types'

const item = { id: 'a', templateId: 'esfera', version: 1, overrides: { 'color-aro': { kind: 'color' as const, optionId: 'dorado' } } }
const slots = (): OrderSlots => [structuredClone(item), null, { ...structuredClone(item), id: 'b' }]
const blob = (type: string, size = 10) => new Blob([new Uint8Array(size)], { type })

const code = async (promise: Promise<unknown>) => {
  try {
    await promise
  } catch (error) {
    return (error as OrderError).code
  }
}

test('prepara las diez posiciones con la versión de plantilla y valida sus opciones', () => {
  const template: Template = {
    id: 'esfera',
    version: 3,
    viewBox: '0 0 100 100',
    layers: [{ id: 'color-aro', kind: 'color', z: 1, paletteId: 'marco' }],
  }
  const source = Array.from({ length: 10 }, (_, index) => ({
    id: String(index),
    designId: 'esfera',
    overrides: { 'color-aro': { kind: 'color' as const, optionId: 'dorado' } },
  }))
  const result = prepareOrderSlots(source, { esfera: template }, { marco: ['dorado'] })
  expect(result).toHaveLength(10)
  expect(result[0]).toEqual({ id: '0', templateId: 'esfera', version: 3, overrides: source[0].overrides })
  source[0].overrides['color-aro'].optionId = 'otro'
  expect(result[0]?.overrides['color-aro']).toEqual({ kind: 'color', optionId: 'dorado' })
  expect(() => prepareOrderSlots(source, { esfera: template }, { marco: ['dorado'] })).toThrow()
  expect(() => prepareOrderSlots(source.slice(0, 9), { esfera: template }, { marco: ['dorado'] })).toThrow()
  expect(() => prepareOrderSlots(source, {}, { marco: ['dorado'] })).toThrow()
})

describe('memory order repository', () => {
  test('round-trips an order without sharing references', async () => {
    const repo = createMemoryOrderRepository()
    const input = slots()
    const id = await repo.saveOrder(input)
    input[0]!.overrides = {}
    expect(await repo.loadOrder(id)).toEqual(slots())
  })

  test('returns undefined for unknown ids', async () => {
    expect(await createMemoryOrderRepository().loadOrder('nope')).toBeUndefined()
  })

  test('rejects empty and oversized orders', async () => {
    const repo = createMemoryOrderRepository()
    expect(await code(repo.saveOrder([null, null]))).toBe('empty')
    expect(await code(repo.saveOrder(Array(11).fill(item)))).toBe('too-many-slots')
  })

  test('validates photo type and size but never judges quality', async () => {
    const repo = createMemoryOrderRepository()
    expect(await code(repo.uploadPhoto(blob('image/gif')))).toBe('photo-type')
    expect(await code(repo.uploadPhoto(blob('image/jpeg', MAX_PHOTO_BYTES + 1)))).toBe('photo-size')
    expect(await repo.uploadPhoto(blob('image/png', 1))).toMatch(/\.png$/)
  })
})

describe('supabase order repository', () => {
  const setup = (rpcResult: { data: unknown; error: { message: string } | null } = { data: 'abc123', error: null }, uploadError: { message: string } | null = null) => {
    const calls = { rpc: [] as [string, Record<string, unknown>][], uploads: [] as { path: string; contentType: string; upsert: boolean }[] }
    const client: SupabaseLike = {
      rpc: async (fn, args) => {
        calls.rpc.push([fn, args])
        return rpcResult
      },
      storage: {
        from: (bucket) => ({
          upload: async (path, _file, options) => {
            expect(bucket).toBe('photos')
            calls.uploads.push({ path, ...options })
            return { error: uploadError }
          },
          getPublicUrl: (path) => ({ data: { publicUrl: `https://x.supabase.co/storage/v1/object/public/photos/${path}` } }),
        }),
      },
    }
    return { repo: createSupabaseOrderRepository(client, () => '11111111-1111-4111-8111-111111111111'), calls }
  }

  test('saveOrder calls create_order and returns the id', async () => {
    const { repo, calls } = setup()
    expect(await repo.saveOrder(slots())).toBe('abc123')
    expect(calls.rpc[0][0]).toBe('create_order')
    expect(calls.rpc[0][1]).toEqual({ p_items: slots() })
  })

  test('saveOrder validates locally before any network call', async () => {
    const { repo, calls } = setup()
    expect(await code(repo.saveOrder([null]))).toBe('empty')
    expect(calls.rpc).toHaveLength(0)
  })

  test('saveOrder surfaces server errors', async () => {
    const { repo } = setup({ data: null, error: { message: 'order too large' } })
    expect(await code(repo.saveOrder(slots()))).toBe('network')
  })

  test('loadOrder calls get_order and handles missing orders', async () => {
    const found = setup({ data: slots(), error: null })
    expect(await found.repo.loadOrder('abc')).toEqual(slots())
    expect(found.calls.rpc[0]).toEqual(['get_order', { p_id: 'abc' }])
    expect(await setup({ data: null, error: null }).repo.loadOrder('abc')).toBeUndefined()
  })

  test('uploadPhoto uses a uuid path without overwrite and returns the public url', async () => {
    const { repo, calls } = setup()
    const url = await repo.uploadPhoto(blob('image/webp'))
    expect(calls.uploads).toEqual([{ path: '11111111-1111-4111-8111-111111111111.webp', contentType: 'image/webp', upsert: false }])
    expect(url).toBe('https://x.supabase.co/storage/v1/object/public/photos/11111111-1111-4111-8111-111111111111.webp')
  })

  test('uploadPhoto validates locally and surfaces storage errors', async () => {
    const { repo, calls } = setup()
    expect(await code(repo.uploadPhoto(blob('application/pdf')))).toBe('photo-type')
    expect(calls.uploads).toHaveLength(0)
    expect(await code(setup(undefined, { message: 'denied' }).repo.uploadPhoto(blob('image/png')))).toBe('network')
  })
})
