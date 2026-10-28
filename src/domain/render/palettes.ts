import type { FillDef, PatternDef, RenderContext } from './fills'

// DATOS PROVISIONALES: valores de ejemplo hasta recibir los colores y patrones definitivos del diseñador.

const metal = (angle: number, ...colors: string[]): FillDef => ({
  type: 'gradient',
  angle,
  stops: colors.map((color, index) => ({ offset: index / (colors.length - 1), color })),
})

export const metalicos: Record<string, FillDef> = {
  dorado: metal(135, '#8A6A1F', '#E8C86A', '#FFF1B8', '#C79A33', '#7A5A14'),
  plateado: metal(135, '#7D8184', '#D9DCDE', '#FFFFFF', '#A5A9AC', '#6E7275'),
  rosa: metal(135, '#B76E79', '#F2B8C0', '#FFE3E7', '#D68A96', '#9C5560'),
  'rojo-metalico': metal(90, '#C91215', '#FF2B2B', '#FFDBDC', '#B50003', '#FF4040'),
}

export const papeles: Record<string, FillDef> = {
  'verde-pino': { type: 'solid', color: '#2F6B4A' },
  'verde-claro': { type: 'solid', color: '#86B089' },
  rojo: { type: 'solid', color: '#C8383A' },
  azul: { type: 'solid', color: '#2F5FA8' },
  blanco: { type: 'solid', color: '#FEFEFE' },
  kraft: { type: 'solid', color: '#C9A877' },
}

export const tipografia: Record<string, FillDef> = {
  blanco: { type: 'solid', color: '#FFFFFF' },
  negro: { type: 'solid', color: '#2B2B2B' },
  dorado: metalicos.dorado,
  plateado: metalicos.plateado,
}

export const telas: Record<string, PatternDef> = {
  'cuadros-rojo': {
    width: 40,
    height: 40,
    tile: '<rect width="40" height="40" fill="#FFFFFF"/><rect width="20" height="40" fill="#C8383A" fill-opacity="0.55"/><rect width="40" height="20" fill="#C8383A" fill-opacity="0.55"/>',
  },
  'cuadros-verde': {
    width: 40,
    height: 40,
    tile: '<rect width="40" height="40" fill="#FFFFFF"/><rect width="20" height="40" fill="#2F6B4A" fill-opacity="0.55"/><rect width="40" height="20" fill="#2F6B4A" fill-opacity="0.55"/>',
  },
  'tela-mascota': {
    width: 60,
    height: 60,
    tile: '<rect width="60" height="60" fill="#F6E7D2"/><g fill="#B98B5A"><circle cx="15" cy="18" r="4"/><circle cx="25" cy="14" r="4"/><circle cx="35" cy="18" r="4"/><ellipse cx="25" cy="27" rx="8" ry="6"/></g><g fill="#B98B5A" opacity="0.6"><circle cx="45" cy="48" r="3"/><circle cx="53" cy="45" r="3"/><circle cx="59" cy="50" r="3"/><ellipse cx="52" cy="54" rx="6" ry="4.5"/></g>',
  },
}

// Familias de Google Fonts (OFL). Los glifos del español se verifican en el spike 0.4.
export const fonts: Record<string, string> = {
  guirnaldas: 'Guirnaldas',
  lobster: 'Lobster',
  pacifico: 'Pacifico',
  fredoka: 'Fredoka',
  'dancing-script': 'Dancing Script',
}

export const defaultRenderContext: RenderContext = {
  swatches: { metalicos, papeles, tipografia },
  patterns: { telas },
  fonts,
}
