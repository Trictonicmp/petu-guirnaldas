export type PreviewCache<T> = {
  get(key: string, create: () => Promise<T>): Promise<T>
  peek(key: string): T | undefined
  has(key: string): boolean
  clear(): void
  readonly size: number
}

type Options<T> = { maxEntries: number; onEvict?: (value: T, key: string) => void }

// LRU en memoria con deduplicación de peticiones en curso (misma clave → una sola creación).
export function createPreviewCache<T>({ maxEntries, onEvict }: Options<T>): PreviewCache<T> {
  const entries = new Map<string, T>()
  const pending = new Map<string, Promise<T>>()

  const touch = (key: string, value: T) => {
    entries.delete(key)
    entries.set(key, value)
    while (entries.size > maxEntries) {
      const [oldestKey, oldest] = entries.entries().next().value as [string, T]
      entries.delete(oldestKey)
      onEvict?.(oldest, oldestKey)
    }
  }

  return {
    async get(key, create) {
      if (entries.has(key)) {
        const value = entries.get(key) as T
        touch(key, value)
        return value
      }
      const inFlight = pending.get(key)
      if (inFlight) return inFlight

      const promise = create()
        .then((value) => {
          touch(key, value)
          return value
        })
        .finally(() => pending.delete(key))
      pending.set(key, promise)
      return promise
    },
    peek: (key) => entries.get(key),
    has: (key) => entries.has(key),
    clear() {
      for (const [key, value] of entries) onEvict?.(value, key)
      entries.clear()
    },
    get size() {
      return entries.size
    },
  }
}
