import { importCorelSvg, type CorelImport, type CorelTemplateSpec } from './corel'

export const CHRISTMAS_SPHERE_TEMPLATE_ID = 'navidad-esfera'
export const CHRISTMAS_SPHERE_SVG = '/assets/christmas/esferas navidad petu.svg'
export const christmasSpherePhotoArea = { x: 266.05, y: 484.17, width: 750.28, height: 750.28 }

export const christmasSphereSpec: CorelTemplateSpec = {
  id: CHRISTMAS_SPHERE_TEMPLATE_ID,
  version: 1,
  layers: [
    { sourceId: 'base', layer: { id: 'fixed-base', kind: 'fixed', z: 0 } },
    { sourceId: 'verde-6177', layer: { id: 'color-verde', kind: 'color', z: 1, paletteId: 'papeles' } },
    { sourceId: 'foto', layer: { id: 'fixed-foto-base', kind: 'fixed', z: 2 } },
    { sourceId: 'foto', layer: { id: 'mask-foto', kind: 'mask', z: 3 } },
    { sourceId: 'foto', layer: { id: 'photo-foto', kind: 'photo', z: 4, area: christmasSpherePhotoArea, maskLayerId: 'mask-foto' } },
    { sourceId: 'texto', areaFromSource: true, optional: true, layer: { id: 'text-nombre', kind: 'text', z: 6, area: { x: 0, y: 0, width: 1, height: 1 }, maxLength: 20, fontIds: ['writing-christmas', 'thick', 'mama', 'holiday-seasons', 'christmas', 'andryan'], colorPaletteId: 'tipografia' } },
    { sourceId: 'Rojo-metalico', layer: { id: 'color-mono', kind: 'color', z: 5, paletteId: 'metalicos', elevation: 1 } },
  ],
}

export function importChristmasSphere(svg: string): CorelImport {
  return importCorelSvg(svg, christmasSphereSpec)
}
