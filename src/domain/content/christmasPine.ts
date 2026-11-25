import { importCorelSvg, type CorelImport, type CorelTemplateSpec } from './corel'

export const CHRISTMAS_PINE_TEMPLATE_ID = 'navidad-pino'
export const CHRISTMAS_PINE_SVG = '/assets/christmas/pino-navidad-texto.svg'

// El área del texto sale del rectángulo del grupo guía `texto` del SVG.
// DATOS PROVISIONALES: fuentes y tamaño mínimo hasta definir la tipografía del proyecto.
export const christmasPineSpec: CorelTemplateSpec = {
  id: CHRISTMAS_PINE_TEMPLATE_ID,
  version: 1,
  ignoreSources: ['Capa_x0020_1'],
  layers: [
    { sourceId: 'base', layer: { id: 'fixed-base', kind: 'fixed', z: 0 } },
    { sourceId: 'pino', layer: { id: 'color-pino', kind: 'color', z: 1, paletteId: 'papeles' } },
    { sourceId: 'estrella', layer: { id: 'color-estrella', kind: 'color', z: 2, paletteId: 'metalicos', elevation: 1 } },
    { sourceId: 'tronco', layer: { id: 'fixed-tronco', kind: 'fixed', z: 3 } },
    {
      sourceId: 'texto',
      areaFromSource: true,
      layer: {
        id: 'text-nombre',
        kind: 'text',
        z: 4,
        area: { x: 0, y: 0, width: 1, height: 1 },
        maxLength: 20,
        minFontSize: 80,
        fontIds: ['writing-christmas', 'thick', 'mama', 'holiday-seasons', 'christmas', 'andryan'],
        colorPaletteId: 'tipografia',
      },
    },
  ],
}

export function importChristmasPine(svg: string): CorelImport {
  return importCorelSvg(svg, christmasPineSpec)
}
