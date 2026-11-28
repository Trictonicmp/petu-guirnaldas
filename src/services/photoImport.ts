const EDIT_MAX_SIDE = 1600

export type PreparedPhoto = {
  url: string
  aspect: number
  originalWidth: number
  originalHeight: number
}

function readDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('No se pudo leer la foto.'))
    reader.onerror = () => reject(reader.error ?? new Error('No se pudo leer la foto.'))
    reader.readAsDataURL(blob)
  })
}

/** Versión de edición: respeta EXIF y reduce a ~1600 px solo si hace falta; si no, conserva el archivo sin recomprimir. */
export async function prepareEditPhoto(file: File): Promise<PreparedPhoto> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const { width, height } = bitmap
  try {
    const longSide = Math.max(width, height)
    if (longSide <= EDIT_MAX_SIDE) {
      return { url: await readDataUrl(file), aspect: width / height, originalWidth: width, originalHeight: height }
    }
    const ratio = EDIT_MAX_SIDE / longSide
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const type = file.type === 'image/png' || file.type === 'image/webp' ? file.type : 'image/jpeg'
    return { url: canvas.toDataURL(type, 0.92), aspect: width / height, originalWidth: width, originalHeight: height }
  } finally {
    bitmap.close()
  }
}
