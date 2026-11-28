export const MAX_PHOTO_BYTES = 15 * 1024 * 1024

type PhotoType = 'image/jpeg' | 'image/png' | 'image/webp'
export class InvalidPhoto extends Error {}

export function checkPhotoSignature(bytes: Uint8Array, contentType: string): PhotoType {
  if (!bytes.length || bytes.length > MAX_PHOTO_BYTES) {
    throw new InvalidPhoto('La foto debe tener contenido y pesar como máximo 15 MB.')
  }

  const isJpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  const isPng = bytes.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((value, index) => bytes[index] === value)
  const isWebp = bytes.length >= 12 &&
    [0x52, 0x49, 0x46, 0x46].every((value, index) => bytes[index] === value) &&
    [0x57, 0x45, 0x42, 0x50].every((value, index) => bytes[index + 8] === value)

  if ((contentType === 'image/jpeg' && isJpeg) ||
      (contentType === 'image/png' && isPng) ||
      (contentType === 'image/webp' && isWebp)) return contentType
  throw new InvalidPhoto('El tipo o la firma de la foto no está permitido.')
}
