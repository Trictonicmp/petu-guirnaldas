import type { FillDef, PatternDef, RenderContext } from './fills'
import mascotaMini from '../../public/assets/patterns/patron-mascota-mini.svg?raw'
import rayasSvg from '../../public/assets/patterns/patron-rayas.svg?raw'

// DATOS PROVISIONALES: valores de ejemplo hasta recibir los colores y patrones definitivos del diseñador.

export const coloresCatalogo = {
  blanco: '#FFFFFF',
  'rojo-navidad': '#AF0F2A',
  'verde-pino': '#2B5033',
  'verde-heno': '#A5B1A4',
  'verde-musgo': '#606535',
  'verde-pastel': '#DCE897',
  rosa: '#FECDDC',
  'rosa-pastel': '#F9DAE0',
  kraft: '#BA8F4E',
} as const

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
  kraft: { type: 'solid', color: coloresCatalogo.kraft },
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

const patternPaths = (svg: string, name: string) => {
  const paths = [...svg.matchAll(/<path\s+[^>]*\bd="([^"]+)"[^>]*\/>/g)]
    .map((match) => `<path d="${match[1]}"/>`).join('')
  if (!paths) throw new Error(`El patrón ${name} no contiene rutas SVG.`)
  return paths
}
const mascotaPath = patternPaths(mascotaMini, 'mascota')
const unitsPerMm = 1054.05 / 99.6088
const tileWidth = 11.8478 * unitsPerMm
const tileHeight = 11.2908 * unitsPerMm
const mascotaPattern = (color: string): PatternDef => ({
  width: tileWidth,
  height: tileHeight,
  previewColor: color,
  unitsPerMm,
  tile: `<rect width="${tileWidth}" height="${tileHeight}" fill="${coloresCatalogo.blanco}"/><svg width="${tileWidth}" height="${tileHeight}" viewBox="0 0 99.73 95.04"><g fill="${color}" fill-rule="evenodd">${mascotaPath}</g></svg>`,
})

const verdeMetalico = metal(135, '#1E4A2C', '#559064', '#C7E4CB', '#397A4A', '#1B4829')
const blancoGlitter = metal(135, '#D8D8D8', '#FFFFFF', '#E4E4E4', '#FFFFFF', '#D8D8D8')
const rosaSuave: FillDef = { type: 'solid', color: '#F9DAE0' }

const rayasUnitsPerMm = 88.32 / 11.1978
const rayasWidth = 11.1978 * rayasUnitsPerMm
const rayasHeight = 11.1976 * rayasUnitsPerMm
const rayasPath = patternPaths(rayasSvg, 'rayas')
const rayasPattern = (color: string, background: string = coloresCatalogo.blanco): PatternDef => ({
  width: rayasWidth,
  height: rayasHeight,
  previewColor: color,
  unitsPerMm: rayasUnitsPerMm,
  tile: `<rect width="${rayasWidth}" height="${rayasHeight}" fill="${background}"/><svg width="${rayasWidth}" height="${rayasHeight}" viewBox="0 0 88.32 88.32" preserveAspectRatio="none"><g fill="${color}" fill-rule="evenodd">${rayasPath}</g></svg>`,
})

const mascotaColors = {
  'rosa-pastel': coloresCatalogo['rosa-pastel'],
  rosa: coloresCatalogo.rosa,
  'verde-pastel': coloresCatalogo['verde-pastel'],
  'verde-heno': coloresCatalogo['verde-heno'],
  'rojo-navidad': coloresCatalogo['rojo-navidad'],
  'verde-musgo': coloresCatalogo['verde-musgo'],
  'verde-pino': coloresCatalogo['verde-pino'],
}
const mascotaOptions = Object.fromEntries(Object.entries(mascotaColors).map(([id, color]) => [id, mascotaPattern(color)]))
const mascotaMixedOptions = Object.fromEntries(Object.entries(mascotaOptions).map(([id, pattern]) => [`mascota-${id}`, pattern]))
const rayasMixedOptions = Object.fromEntries(Object.entries(mascotaColors).map(([id, color]) => [`rayas-${id}`, rayasPattern(color)]))
const solidPattern = (fill: FillDef): PatternDef => ({
  width: 1, height: 1, tile: '<rect width="1" height="1"/>', fill,
  previewColor: fill.type === 'solid' ? fill.color : fill.stops[0].color,
})

// Familias de Google Fonts (OFL). Los glifos del español se verifican en el spike 0.4.
export const fonts: Record<string, string> = {
  'writing-christmas': 'Writing Christmas',
  thick: 'Thick',
  mama: 'Mama',
  'holiday-seasons': 'Holiday Seasons',
  christmas: 'Christmas',
  andryan: 'Andryan',
  'emilys-candy': 'Emilys Candy',
  normal: 'Normal',
  'jolly-scriptble': 'Jolly Scriptble',
}

export const defaultRenderContext: RenderContext = {
  swatches: {
    metalicos, papeles, tipografia,
    'marco-huesito': { dorado: metalicos.dorado, plateado: metalicos.plateado, 'rojo-metalico': metalicos['rojo-metalico'], 'verde-metalico': verdeMetalico },
    hueso: { 'blanco-natural': { type: 'solid', color: '#FEFEFE' }, 'blanco-glitter': blancoGlitter },
    'texto-huesito': {
      'rojo-navidad': { type: 'solid', color: coloresCatalogo['rojo-navidad'] },
      'verde-pino': { type: 'solid', color: coloresCatalogo['verde-pino'] },
      dorado: metalicos.dorado, plateado: metalicos.plateado,
      'verde-metalico': verdeMetalico, 'rojo-metalico': metalicos['rojo-metalico'],
    },
    'estrella-instantanea': {
      dorado: metalicos.dorado, plateado: metalicos.plateado,
      'rojo-metalico': metalicos['rojo-metalico'], 'verde-metalico': verdeMetalico, 'rosa-metalico': metalicos.rosa,
      'rojo-navidad': { type: 'solid', color: coloresCatalogo['rojo-navidad'] },
      'verde-pino': { type: 'solid', color: coloresCatalogo['verde-pino'] },
      rosa: { type: 'solid', color: coloresCatalogo.rosa },
    },
    'texto-frase': {
      'rojo-navidad': { type: 'solid', color: coloresCatalogo['rojo-navidad'] },
      'verde-pino': { type: 'solid', color: coloresCatalogo['verde-pino'] },
      'verde-heno': { type: 'solid', color: coloresCatalogo['verde-heno'] },
      negro: { type: 'solid', color: '#000000' },
      rosa: { type: 'solid', color: coloresCatalogo.rosa },
    },
    'marco-vintage': {
      'blanco-natural': { type: 'solid', color: '#FEFEFE' },
      'blanco-glitter': blancoGlitter,
      rosa: { type: 'solid', color: coloresCatalogo.rosa },
      'verde-heno': { type: 'solid', color: coloresCatalogo['verde-heno'] },
      dorado: metalicos.dorado,
      plateado: metalicos.plateado,
    },
    'foquito-cute': {
      'rosa-suave': rosaSuave,
      'verde-dulce': { type: 'solid', color: '#D1E0D8' },
      dorado: metalicos.dorado,
      plateado: metalicos.plateado,
    },
    'texto-foquito': {
      blanco: { type: 'solid', color: '#FFFFFF' },
      dorado: metalicos.dorado,
      plateado: metalicos.plateado,
      'rojo-navidad': { type: 'solid', color: coloresCatalogo['rojo-navidad'] },
      'verde-pino': { type: 'solid', color: coloresCatalogo['verde-pino'] },
      rosa: { type: 'solid', color: coloresCatalogo.rosa },
      'verde-metalico': verdeMetalico,
      'rojo-metalico': metalicos['rojo-metalico'],
    },
    'base-pinito': { 'rosa-light': rosaSuave, 'blanco-glitter': blancoGlitter },
    'baston-cute': {
      rosa: { type: 'solid', color: coloresCatalogo.rosa },
      'rojo-navidad': { type: 'solid', color: coloresCatalogo['rojo-navidad'] },
      'verde-pino': { type: 'solid', color: coloresCatalogo['verde-pino'] },
      'verde-heno': { type: 'solid', color: coloresCatalogo['verde-heno'] },
      'rojo-metalico': metalicos['rojo-metalico'],
      'verde-metalico': verdeMetalico,
      dorado: metalicos.dorado,
      plateado: metalicos.plateado,
    },
    'colores-huellita': {
      plateado: metalicos.plateado,
      dorado: metalicos.dorado,
      'rojo-metalico': metalicos['rojo-metalico'],
      'verde-metalico': verdeMetalico,
      'rojo-navidad': { type: 'solid', color: coloresCatalogo['rojo-navidad'] },
      'verde-pino': { type: 'solid', color: coloresCatalogo['verde-pino'] },
      blanco: { type: 'solid', color: '#FFFFFF' },
    },
    'base-huellita-nombre': {
      rosa: { type: 'solid', color: coloresCatalogo.rosa },
      'rosa-pastel': { type: 'solid', color: coloresCatalogo['rosa-pastel'] },
      dorado: metalicos.dorado,
      'rojo-metalico': metalicos['rojo-metalico'],
      'verde-metalico': verdeMetalico,
    },
    'fondo-corazon': {
      rosa: { type: 'solid', color: coloresCatalogo.rosa },
      'rojo-navidad': { type: 'solid', color: coloresCatalogo['rojo-navidad'] },
      'verde-pino': { type: 'solid', color: coloresCatalogo['verde-pino'] },
      'verde-heno': { type: 'solid', color: coloresCatalogo['verde-heno'] },
      'rojo-metalico': metalicos['rojo-metalico'],
      dorado: metalicos.dorado,
      plateado: metalicos.plateado,
      'blanco-glitter': blancoGlitter,
      'verde-metalico': verdeMetalico,
    },
    'texto-corazon': {
      blanco: { type: 'solid', color: coloresCatalogo.blanco },
      dorado: metalicos.dorado,
      plateado: metalicos.plateado,
      'rojo-navidad': { type: 'solid', color: coloresCatalogo['rojo-navidad'] },
      rosa: { type: 'solid', color: coloresCatalogo.rosa },
      'verde-heno': { type: 'solid', color: coloresCatalogo['verde-heno'] },
    },
    'texto-huesito-nombre': {
      dorado: metalicos.dorado,
      plateado: metalicos.plateado,
      blanco: { type: 'solid', color: coloresCatalogo.blanco },
      'rojo-navidad': { type: 'solid', color: coloresCatalogo['rojo-navidad'] },
      'verde-pino': { type: 'solid', color: coloresCatalogo['verde-pino'] },
    },
    'pecesito-color': {
      rojo: papeles.rojo,
      blanco: { type: 'solid', color: coloresCatalogo.blanco },
      'blanco-glitter': blancoGlitter,
      'verde-pino': { type: 'solid', color: coloresCatalogo['verde-pino'] },
      'verde-musgo': { type: 'solid', color: coloresCatalogo['verde-musgo'] },
      rosa: { type: 'solid', color: coloresCatalogo.rosa },
    },
    'felpa-botita': {
      'rosa-pastel': { type: 'solid', color: coloresCatalogo['rosa-pastel'] },
      blanco: { type: 'solid', color: coloresCatalogo.blanco },
      'blanco-glitter': blancoGlitter,
    },
    'texto-botita': {
      blanco: { type: 'solid', color: coloresCatalogo.blanco },
      'rojo-navidad': { type: 'solid', color: coloresCatalogo['rojo-navidad'] },
    },
    'color-gatito': {
      'rosa-pastel': { type: 'solid', color: coloresCatalogo['rosa-pastel'] },
      dorado: metalicos.dorado,
      'rojo-metalico': metalicos['rojo-metalico'],
      plateado: metalicos.plateado,
      'verde-metalico': verdeMetalico,
      'rojo-navidad': { type: 'solid', color: coloresCatalogo['rojo-navidad'] },
      'verde-musgo': { type: 'solid', color: coloresCatalogo['verde-musgo'] },
    },
    'texto-gatito': {
      blanco: { type: 'solid', color: coloresCatalogo.blanco },
      'rojo-navidad': { type: 'solid', color: coloresCatalogo['rojo-navidad'] },
      'verde-pino': { type: 'solid', color: coloresCatalogo['verde-pino'] },
      dorado: metalicos.dorado,
      plateado: metalicos.plateado,
      'verde-metalico': verdeMetalico,
      'rojo-metalico': metalicos['rojo-metalico'],
      'rosa-pastel': { type: 'solid', color: coloresCatalogo['rosa-pastel'] },
    },
    'texto-pecesito': {
      dorado: metalicos.dorado,
      plateado: metalicos.plateado,
      blanco: { type: 'solid', color: coloresCatalogo.blanco },
      'rojo-navidad': { type: 'solid', color: coloresCatalogo['rojo-navidad'] },
      'verde-pino': { type: 'solid', color: coloresCatalogo['verde-pino'] },
    },
    'marco-corazon-foto': {
      rosa: { type: 'solid', color: coloresCatalogo.rosa },
      'rosa-pastel': { type: 'solid', color: coloresCatalogo['rosa-pastel'] },
      'rojo-navidad': { type: 'solid', color: coloresCatalogo['rojo-navidad'] },
      'rojo-metalico': metalicos['rojo-metalico'],
      dorado: metalicos.dorado,
      plateado: metalicos.plateado,
      'verde-metalico': verdeMetalico,
    },

  },
  patterns: {
    telas,
    'mascota-mini': mascotaOptions,
    rayas: { 'rojo-navidad': rayasPattern(coloresCatalogo['rojo-navidad']) },
    'patrones-huellita': {
      ...mascotaMixedOptions,
      'rayas-rojo-navidad': rayasPattern(coloresCatalogo['rojo-navidad']),
      'rayas-rosa-pastel': rayasPattern(coloresCatalogo['rosa-pastel']),
      'rayas-verde-musgo': rayasPattern(coloresCatalogo['verde-musgo']),
    },
    'patrones-corazon': {
      ...mascotaMixedOptions,
      'rayas-rosa-pastel': rayasPattern(coloresCatalogo['rosa-pastel']),
      'rayas-rojo-navidad': rayasPattern(coloresCatalogo['rojo-navidad']),
      'rayas-verde-pino': rayasPattern(coloresCatalogo['verde-pino']),
      'rayas-verde-heno': rayasPattern(coloresCatalogo['verde-heno']),
    },
    'patrones-huesito-nombre': {
      ...mascotaMixedOptions,
      ...rayasMixedOptions,
      'liso-rosa-pastel': solidPattern({ type: 'solid', color: coloresCatalogo['rosa-pastel'] }),
      'liso-rosa': solidPattern({ type: 'solid', color: coloresCatalogo.rosa }),
      'liso-verde-musgo': solidPattern({ type: 'solid', color: coloresCatalogo['verde-musgo'] }),
      'liso-verde-pino': solidPattern({ type: 'solid', color: coloresCatalogo['verde-pino'] }),
      'liso-verde-heno': solidPattern({ type: 'solid', color: coloresCatalogo['verde-heno'] }),
      'liso-blanco': solidPattern({ type: 'solid', color: coloresCatalogo.blanco }),
      'liso-plateado': solidPattern(metalicos.plateado),
      'liso-dorado': solidPattern(metalicos.dorado),
      'liso-verde-metalico': solidPattern(verdeMetalico),
      'liso-rojo-metalico': solidPattern(metalicos['rojo-metalico']),
    },
    'patrones-estrella-inicial': {
      'kraft-rayas-rojo-navidad': rayasPattern(coloresCatalogo['rojo-navidad'], coloresCatalogo.kraft),
      'kraft-rayas-verde-musgo': rayasPattern(coloresCatalogo['verde-musgo'], coloresCatalogo.kraft),
      'blanco-mascota-rosa': mascotaPattern(coloresCatalogo.rosa),
      'blanco-mascota-rojo-navidad': mascotaPattern(coloresCatalogo['rojo-navidad']),
      'blanco-mascota-verde-musgo': mascotaPattern(coloresCatalogo['verde-musgo']),
    },
    'rayas-pecesito': {
      ...Object.fromEntries(Object.entries(mascotaColors).map(([id, color]) => [id, rayasPattern(color)])),
    },
  },
  fonts,
}
