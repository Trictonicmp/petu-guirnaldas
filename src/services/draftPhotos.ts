import type { LayeredSlot } from '../domain/garland/layered'

const DATABASE = 'petu-draft-photos'
const STORE = 'photos'

export type DraftPhoto = {
  original: Blob
  previewUrl: string
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onerror = () => reject(request.error ?? new Error('No se pudo abrir el almacenamiento de fotos.'))
    request.onblocked = () => reject(new Error('El almacenamiento de fotos está bloqueado por otra pestaña.'))
    request.onsuccess = () => resolve(request.result)
  })
}

export async function saveDraftPhoto(id: string, photo: DraftPhoto): Promise<void> {
  const db = await openDatabase()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE, 'readwrite')
      transaction.objectStore(STORE).put(photo, id)
      transaction.oncomplete = () => resolve()
      transaction.onabort = () => reject(transaction.error ?? new Error('No se pudo guardar la foto.'))
      transaction.onerror = () => reject(transaction.error ?? new Error('No se pudo guardar la foto.'))
    })
  } finally {
    db.close()
  }
}

export async function loadDraftPhoto(id: string): Promise<DraftPhoto | undefined> {
  const db = await openDatabase()
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, 'readonly')
      const request = transaction.objectStore(STORE).get(id)
      request.onsuccess = () => {
        const value: unknown = request.result
        if (value === undefined) {
          resolve(undefined)
        } else if (typeof value === 'object' && value !== null && 'original' in value && value.original instanceof Blob &&
          'previewUrl' in value && typeof value.previewUrl === 'string') {
          resolve({ original: value.original, previewUrl: value.previewUrl })
        } else {
          reject(new Error('No se pudo leer la foto guardada.'))
        }
      }
      request.onerror = () => reject(request.error ?? new Error('No se pudo leer la foto guardada.'))
      transaction.onabort = () => reject(transaction.error ?? new Error('No se pudo leer la foto guardada.'))
    })
  } finally {
    db.close()
  }
}

export async function restoreDraftPhotos(
  slots: LayeredSlot[],
  load: typeof loadDraftPhoto = loadDraftPhoto,
): Promise<{ slots: LayeredSlot[]; missing: boolean }> {
  let missing = false
  const cached = new Map<string, Promise<DraftPhoto | undefined>>()
  const restored = await Promise.all(slots.map(async (slot) => {
    if (!slot) return null
    const entries = await Promise.all(Object.entries(slot.overrides).map(async ([key, value]) => {
      if (value.kind !== 'photo' || !value.url.startsWith('local:')) return [key, value] as const
      if (!value.photoId || value.url !== `local:${value.photoId}`) throw new Error('La referencia de una foto guardada no es válida.')
      let photo = cached.get(value.photoId)
      if (!photo) {
        photo = load(value.photoId)
        cached.set(value.photoId, photo)
      }
      const saved = await photo
      if (!saved) {
        missing = true
        return undefined
      }
      return [key, { ...value, url: saved.previewUrl }] as const
    }))
    return { ...slot, overrides: Object.fromEntries(entries.filter((entry) => entry !== undefined)) }
  }))
  return { slots: restored, missing }
}
