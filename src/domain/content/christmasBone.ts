import { importCorelSvg, type CorelImport, type CorelTemplateSpec } from './corel'

export const CHRISTMAS_BONE_TEMPLATE_ID = 'navidad-marco-huesito-foto'
export const CHRISTMAS_BONE_SVG = '/assets/christmas/marco-huesito-foto.svg'

export const christmasBoneSpec: CorelTemplateSpec = {
  id: CHRISTMAS_BONE_TEMPLATE_ID,
  version: 1,
  layers: [
    { sourceId: 'patron-mascota', layer: { id: 'pattern-fondo', kind: 'pattern', z: 0, paletteId: 'mascota-mini' } },
    { sourceId: 'foto-area', areaFromSource: true, layer: { id: 'photo-foto', kind: 'photo', z: 1, area: { x: 0, y: 0, width: 1, height: 1 } } },
    { sourceId: 'marco-dorado', layer: { id: 'color-marco', kind: 'color', z: 2, paletteId: 'marco-huesito' } },
    { sourceId: 'hueso', layer: { id: 'color-hueso', kind: 'color', z: 3, paletteId: 'hueso' } },
    { sourceId: 'area-texto', areaFromSource: true, layer: { id: 'text-nombre', kind: 'text', z: 4, area: { x: 0, y: 0, width: 1, height: 1 }, maxLength: 20, fontIds: ['writing-christmas', 'thick', 'mama', 'holiday-seasons', 'christmas', 'andryan'], colorPaletteId: 'texto-huesito', fitMode: 'glyph-bounds' } },
    { sourceId: 'ojillo', layer: { id: 'fixed-ojillo', kind: 'fixed', z: 5 } },
  ],
}

export function importChristmasBone(svg: string): CorelImport {
  return importCorelSvg(svg, christmasBoneSpec)
}
