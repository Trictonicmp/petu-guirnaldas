import { CHRISTMAS_PINE_SVG, CHRISTMAS_PINE_TEMPLATE_ID, importChristmasPine } from './christmasPine'
import { CHRISTMAS_SPHERE_SVG, CHRISTMAS_SPHERE_TEMPLATE_ID, importChristmasSphere } from './christmasSphere'
import type { CorelImport } from './corel'
import type { Overrides } from '../template/types'

export type ColorControl = { layerId: string; label: string; defaultOptionId: string }

export type DesignEntry = {
  id: string
  name: string
  svgUrl: string
  importSvg: (svg: string) => CorelImport
  /** Unidades del viewBox por milímetro de tamaño físico. */
  unitsPerMm: number
  /** Controles de color en el orden en que se muestran; la paleta sale de la capa. */
  colorControls: ColorControl[]
}

export const christmasDesigns: DesignEntry[] = [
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
]

export function defaultOverrides(design: DesignEntry): Overrides {
  return Object.fromEntries(design.colorControls.map(({ layerId, defaultOptionId }) => [layerId, { kind: 'color', optionId: defaultOptionId }]))
}
