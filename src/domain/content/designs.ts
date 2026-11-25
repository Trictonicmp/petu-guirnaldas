import { CHRISTMAS_PINE_SVG, CHRISTMAS_PINE_TEMPLATE_ID, importChristmasPine } from './christmasPine'
import { CHRISTMAS_SPHERE_SVG, CHRISTMAS_SPHERE_TEMPLATE_ID, importChristmasSphere } from './christmasSphere'
import { CHRISTMAS_BONE_SVG, CHRISTMAS_BONE_TEMPLATE_ID, importChristmasBone } from './christmasBone'
import { designFromManifest, parseDesignManifest } from './designManifest'
import generatedCatalog from './generated-designs.json'
import type { CorelImport } from './corel'
import type { Overrides } from '../template/types'

export type ColorControl = { layerId: string; label: string; defaultOptionId: string; kind?: 'color' | 'pattern' }

export type DesignEntry = {
  id: string
  name: string
  svgUrl: string
  importSvg: (svg: string) => CorelImport
  /** Unidades del viewBox por milímetro de tamaño físico. */
  unitsPerMm: number
  /** Controles de color en el orden en que se muestran; la paleta sale de la capa. */
  colorControls: ColorControl[]
  textDefaults?: { layerId: string; fontId: string; colorId: string; text?: string; sizePt?: number }
}

const generatedDesigns = generatedCatalog.map((entry) => designFromManifest(parseDesignManifest(entry)))

export const christmasDesigns: DesignEntry[] = [
  {
    id: CHRISTMAS_BONE_TEMPLATE_ID,
    name: 'Marco huesito foto',
    svgUrl: CHRISTMAS_BONE_SVG,
    importSvg: importChristmasBone,
    unitsPerMm: 1054.05 / 99.6088,
    colorControls: [
      { layerId: 'pattern-fondo', label: 'Color del patrón', kind: 'pattern', defaultOptionId: 'rojo-navidad' },
      { layerId: 'color-marco', label: 'Color del marco', defaultOptionId: 'dorado' },
      { layerId: 'color-hueso', label: 'Acabado del hueso', defaultOptionId: 'blanco-natural' },
    ],
    textDefaults: { layerId: 'text-nombre', fontId: 'guirnaldas', colorId: 'rojo-navidad' },
  },
  {
    id: CHRISTMAS_SPHERE_TEMPLATE_ID,
    name: 'Esfera',
    svgUrl: CHRISTMAS_SPHERE_SVG,
    importSvg: importChristmasSphere,
    unitsPerMm: 1282.38 / 84.7531,
    colorControls: [
      { layerId: 'color-verde', label: 'Color del papel', defaultOptionId: 'verde-claro' },
      { layerId: 'color-mono', label: 'Color del moño', defaultOptionId: 'rojo-metalico' },
    ],
  },
  {
    id: CHRISTMAS_PINE_TEMPLATE_ID,
    name: 'Pino',
    svgUrl: CHRISTMAS_PINE_SVG,
    importSvg: importChristmasPine,
    unitsPerMm: 1158.38 / 144.787,
    colorControls: [
      { layerId: 'color-pino', label: 'Color del pino', defaultOptionId: 'verde-pino' },
      { layerId: 'color-estrella', label: 'Color de la estrella', defaultOptionId: 'dorado' },
    ],
  },
  ...generatedDesigns,
]

// Los SVG anteriores fueron retirados temporalmente; se conservan sus nombres para borradores existentes.
export const availableChristmasDesigns = [christmasDesigns[0], ...generatedDesigns]

export function defaultOverrides(design: DesignEntry): Overrides {
  const overrides: Overrides = Object.fromEntries(design.colorControls.map(({ layerId, defaultOptionId, kind }) => [layerId, { kind: kind ?? 'color', optionId: defaultOptionId }]))
  if (design.textDefaults) {
    const { layerId, fontId, colorId, text = '', sizePt } = design.textDefaults
    overrides[layerId] = { kind: 'text', text, fontId, colorId, ...(sizePt === undefined ? {} : { sizePt }) }
  }
  return overrides
}
