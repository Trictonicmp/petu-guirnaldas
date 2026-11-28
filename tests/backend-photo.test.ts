import { expect, test } from 'bun:test'
import { MAX_PHOTO_BYTES, checkPhotoSignature } from '../supabase/functions/_shared/photoValidation'

test('reconoce las firmas y tipos de foto autorizados', () => {
  expect(checkPhotoSignature(new Uint8Array([0xff, 0xd8, 0xff]), 'image/jpeg')).toBe('image/jpeg')
  expect(checkPhotoSignature(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), 'image/png')).toBe('image/png')
  expect(checkPhotoSignature(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]), 'image/webp')).toBe('image/webp')
})

test('rechaza archivos vacíos, demasiado grandes o con tipo distinto al contenido', () => {
  const maximum = new Uint8Array(MAX_PHOTO_BYTES)
  maximum.set([0xff, 0xd8, 0xff])
  expect(checkPhotoSignature(maximum, 'image/jpeg')).toBe('image/jpeg')
  expect(() => checkPhotoSignature(new Uint8Array(), 'image/jpeg')).toThrow()
  expect(() => checkPhotoSignature(new Uint8Array(MAX_PHOTO_BYTES + 1), 'image/jpeg')).toThrow()
  expect(() => checkPhotoSignature(new Uint8Array([0xff, 0xd8, 0xff]), 'image/png')).toThrow()
  expect(() => checkPhotoSignature(new Uint8Array([0xff, 0xd8, 0xff]), 'image/gif')).toThrow()
})
