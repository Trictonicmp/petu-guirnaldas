import { findCollectionBySlug, type Collection } from './collection'
import { legacyCollection, resolveCurrentCollection } from './legacyCollection'

// Catálogo estático: las colecciones viven en el build, una nueva temporada se agrega aquí.
export const collections: Collection[] = [legacyCollection()]

export const getCollectionBySlug = (slug: string) => findCollectionBySlug(collections, slug)

export const getCurrentCollection = () => resolveCurrentCollection(collections)
