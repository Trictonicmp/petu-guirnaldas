import type { GarlandItem, GarlandSlot } from '../garland/types'
import type { ConfiguredBanderin, Overrides } from './types'

export const LEGACY_TEMPLATE_VERSION = 1
export const LEGACY_COLOR_LAYER_ID = 'color-banderin'
export const LEGACY_NAME_LAYER_ID = 'text-nombre'
export const LEGACY_NAME_FONT_ID = 'guirnaldas'
export const LEGACY_NAME_COLOR_ID = 'blanco'

export const getLegacyTemplateId = (shape: GarlandItem['shape'], designId: string) => `legacy-${designId}-${shape}`

export function legacyItemToConfigured(item: GarlandItem): ConfiguredBanderin {
  const overrides: Overrides = { [LEGACY_COLOR_LAYER_ID]: { kind: 'color', optionId: item.colorId } }
  const name = item.customization?.name?.trim()
  if (name) overrides[LEGACY_NAME_LAYER_ID] = { kind: 'text', text: name, fontId: LEGACY_NAME_FONT_ID, colorId: LEGACY_NAME_COLOR_ID }

  return {
    id: item.id,
    templateId: getLegacyTemplateId(item.shape, item.designId),
    version: LEGACY_TEMPLATE_VERSION,
    overrides,
  }
}

export const legacySlotsToConfigured = (slots: GarlandSlot[]): (ConfiguredBanderin | null)[] =>
  slots.map((slot) => (slot ? legacyItemToConfigured(slot) : null))
