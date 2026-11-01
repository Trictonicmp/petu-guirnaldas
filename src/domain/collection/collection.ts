import type { ConfiguredBanderin, ValidationIssue } from '../template/types'

export type Collection = {
  id: string
  slug: string
  name: string
  description: string
  published: boolean
  season?: string
  templateIds: string[]
  themeId?: string
  version?: number
}

export const MAX_BANDERINES_PER_GARLAND = 10

const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/

export const isValidSlug = (slug: string) => SLUG_PATTERN.test(slug)

export function validateCollections(collections: Collection[]): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  const ids = new Set<string>()
  const slugs = new Set<string>()

  for (const [index, collection] of collections.entries()) {
    const path = `collections[${index}]`
    const add = (code: string, message: string) => issues.push({ path, code, message })

    if (!collection.id) add('missing-id', 'Collection id is required')
    else if (ids.has(collection.id)) add('duplicate-id', `Duplicate collection id "${collection.id}"`)
    ids.add(collection.id)

    if (!isValidSlug(collection.slug ?? '')) add('invalid-slug', `Slug "${collection.slug}" must be lowercase letters, digits and hyphens`)
    else if (slugs.has(collection.slug)) add('duplicate-slug', `Duplicate slug "${collection.slug}"`)
    slugs.add(collection.slug)

    if (!collection.name?.trim()) add('missing-name', 'Collection name is required')
    if (new Set(collection.templateIds).size !== collection.templateIds.length) add('duplicate-template', 'templateIds contains duplicates')
    if (collection.published && collection.templateIds.length === 0) add('empty-published', 'A published collection needs at least one template')
  }

  return issues
}

// Una colección sin publicar no se resuelve por ruta pública.
export const findCollectionBySlug = (collections: Collection[], slug: string) =>
  collections.find((collection) => collection.slug === slug && collection.published)

export const isTemplateInCollection = (collection: Collection, templateId: string) => collection.templateIds.includes(templateId)

export type ConfiguredGarland = {
  id: string
  collectionId: string
  items: (ConfiguredBanderin | null)[]
}

export const createEmptyGarland = (id: string, collectionId: string): ConfiguredGarland => ({
  id,
  collectionId,
  items: Array.from({ length: MAX_BANDERINES_PER_GARLAND }, () => null),
})

export function validateGarlandMembership(garland: ConfiguredGarland, collection: Collection): ValidationIssue[] {
  const issues: ValidationIssue[] = []

  if (garland.collectionId !== collection.id) {
    issues.push({ path: 'collectionId', code: 'collection-mismatch', message: `Garland belongs to "${garland.collectionId}", not "${collection.id}"` })
  }
  if (garland.items.length !== MAX_BANDERINES_PER_GARLAND) {
    issues.push({ path: 'items', code: 'invalid-slot-count', message: `Garland must have exactly ${MAX_BANDERINES_PER_GARLAND} slots` })
  }
  for (const [index, item] of garland.items.entries()) {
    if (item && !isTemplateInCollection(collection, item.templateId)) {
      issues.push({ path: `items[${index}]`, code: 'foreign-template', message: `Template "${item.templateId}" is not part of "${collection.id}"` })
    }
  }

  return issues
}

export type PlaceResult =
  | { ok: true; garland: ConfiguredGarland }
  | { ok: false; code: 'foreign-template' | 'invalid-slot' | 'collection-mismatch' }

export function placeBanderin(garland: ConfiguredGarland, collection: Collection, slot: number, item: ConfiguredBanderin | null): PlaceResult {
  if (garland.collectionId !== collection.id) return { ok: false, code: 'collection-mismatch' }
  if (!Number.isInteger(slot) || slot < 0 || slot >= garland.items.length) return { ok: false, code: 'invalid-slot' }
  if (item && !isTemplateInCollection(collection, item.templateId)) return { ok: false, code: 'foreign-template' }

  const items = garland.items.slice()
  items[slot] = item
  return { ok: true, garland: { ...garland, items } }
}
