import { importCorelSvg, type CorelLayerSpec, type CorelTemplateSpec } from './corel'
import type { DesignEntry } from './designs'
import type { Layer } from '../template/types'

type BasicLayer = { origen: string; tipo: 'fijo' } | { origen: string; tipo: 'foto'; mascara: 'rectangular' | 'vectorial' }
type ChoiceLayer = { origen: string; tipo: 'color' | 'patron'; etiqueta: string; paleta: string; opciones?: string[]; predeterminado: string }
type TextLayer = {
  origen: string
  tipo: 'texto'
  maximo_caracteres: number
  fuentes: string[]
  fuente_predeterminada: string
  paleta_color: string
  colores_permitidos?: string[]
  color_predeterminado: string
  angulo?: -90 | 90
  invertir_guia?: boolean
  modo?: 'frase'
  maximo_palabras?: number
  tamanos_pt?: number[]
  tamano_predeterminado?: number
  texto_predeterminado?: string
}
export type DesignManifest = {
  id: string
  nombre: string
  svg: string
  version: number
  ancho_mm: number
  viewbox_ancho: number
  capas: (BasicLayer | ChoiceLayer | TextLayer)[]
}

function record(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${path}: se esperaba un objeto`)
  return value as Record<string, unknown>
}

function text(value: unknown, path: string): string {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${path}: escribe un valor`)
  return value
}

function positive(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) throw new Error(`${path}: escribe un número positivo`)
  return value
}

function onlyKeys(value: Record<string, unknown>, allowed: string[], path: string) {
  const unexpected = Object.keys(value).filter((key) => !allowed.includes(key))
  if (unexpected.length) throw new Error(`${path}: campos no admitidos: ${unexpected.join(', ')}`)
}

function optionalList(value: unknown, path: string): string[] | undefined {
  if (value === undefined) return undefined
  if (!Array.isArray(value) || !value.length) throw new Error(`${path}: indica una lista no vacía`)
  const result = value.map((item: unknown) => text(item, path))
  if (new Set(result).size !== result.length) throw new Error(`${path}: hay opciones repetidas`)
  return result
}

export function parseDesignManifest(value: unknown): DesignManifest {
  const data = record(value, 'ficha')
  onlyKeys(data, ['id', 'nombre', 'svg', 'version', 'ancho_mm', 'viewbox_ancho', 'capas'], 'ficha')
  const id = text(data.id, 'id')
  const svg = text(data.svg, 'svg')
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) throw new Error('id: usa minúsculas, números y guiones')
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*\.svg$/.test(svg)) throw new Error('svg: usa el nombre de archivo sin carpetas, con minúsculas y guiones')
  const version = positive(data.version, 'version')
  if (!Number.isInteger(version)) throw new Error('version: debe ser un número entero')
  if (!Array.isArray(data.capas) || !data.capas.length) throw new Error('capas: se necesita al menos una capa')
  const capas = data.capas.map((item, index): BasicLayer | ChoiceLayer | TextLayer => {
    const path = `capas[${index}]`
    const layer = record(item, path)
    const origen = text(layer.origen, `${path}.origen`)
    const tipo = text(layer.tipo, `${path}.tipo`)
    if (tipo === 'fijo') {
      onlyKeys(layer, ['origen', 'tipo'], path)
      return { origen, tipo }
    }
    if (tipo === 'foto') {
      onlyKeys(layer, ['origen', 'tipo', 'mascara'], path)
      if (layer.mascara !== 'rectangular' && layer.mascara !== 'vectorial') throw new Error(`${path}.mascara: usa rectangular o vectorial`)
      return { origen, tipo, mascara: layer.mascara }
    }
    if (tipo === 'color' || tipo === 'patron') {
      onlyKeys(layer, ['origen', 'tipo', 'etiqueta', 'paleta', 'opciones', 'predeterminado'], path)
      return { origen, tipo, etiqueta: text(layer.etiqueta, `${path}.etiqueta`), paleta: text(layer.paleta, `${path}.paleta`), opciones: optionalList(layer.opciones, `${path}.opciones`), predeterminado: text(layer.predeterminado, `${path}.predeterminado`) }
    }
    if (tipo === 'texto') {
      onlyKeys(layer, ['origen', 'tipo', 'maximo_caracteres', 'fuentes', 'fuente_predeterminada', 'paleta_color', 'colores_permitidos', 'color_predeterminado', 'angulo', 'invertir_guia', 'modo', 'maximo_palabras', 'tamanos_pt', 'tamano_predeterminado', 'texto_predeterminado'], path)
      const maximo = positive(layer.maximo_caracteres, `${path}.maximo_caracteres`)
      if (!Number.isInteger(maximo)) throw new Error(`${path}.maximo_caracteres: debe ser entero`)
      if (!Array.isArray(layer.fuentes) || !layer.fuentes.length) throw new Error(`${path}.fuentes: indica al menos una fuente`)
      const fuentes = layer.fuentes.map((font: unknown) => text(font, `${path}.fuentes`))
      const fuentePredeterminada = text(layer.fuente_predeterminada, `${path}.fuente_predeterminada`)
      if (!fuentes.includes(fuentePredeterminada)) throw new Error(`${path}.fuente_predeterminada: no está en fuentes`)
      const angulo = layer.angulo
      if (angulo !== undefined && angulo !== -90 && angulo !== 90) throw new Error(`${path}.angulo: usa -90 o 90`)
      if (angulo !== undefined && layer.modo === 'frase') throw new Error(`${path}.angulo: no está disponible para frases`)
      const invertirGuia = layer.invertir_guia
      if (invertirGuia !== undefined && typeof invertirGuia !== 'boolean') throw new Error(`${path}.invertir_guia: usa true o false`)
      if (invertirGuia && (angulo !== undefined || layer.modo === 'frase')) throw new Error(`${path}.invertir_guia: no se combina con angulo ni frases`)
      let printed: Pick<TextLayer, 'modo' | 'maximo_palabras' | 'tamanos_pt' | 'tamano_predeterminado' | 'texto_predeterminado'> = {}
      if (layer.modo !== undefined) {
        if (layer.modo !== 'frase') throw new Error(`${path}.modo: usa frase`)
        const maxWords = positive(layer.maximo_palabras, `${path}.maximo_palabras`)
        if (!Number.isInteger(maxWords)) throw new Error(`${path}.maximo_palabras: debe ser entero`)
        if (!Array.isArray(layer.tamanos_pt) || !layer.tamanos_pt.length) throw new Error(`${path}.tamanos_pt: indica tamaños`)
        const sizes = layer.tamanos_pt.map((size: unknown) => positive(size, `${path}.tamanos_pt`))
        if (new Set(sizes).size !== sizes.length) throw new Error(`${path}.tamanos_pt: hay tamaños repetidos`)
        const defaultSize = positive(layer.tamano_predeterminado, `${path}.tamano_predeterminado`)
        if (!sizes.includes(defaultSize)) throw new Error(`${path}.tamano_predeterminado: no está en tamanos_pt`)
        if (layer.texto_predeterminado !== undefined && typeof layer.texto_predeterminado !== 'string') throw new Error(`${path}.texto_predeterminado: debe ser texto`)
        printed = { modo: 'frase', maximo_palabras: maxWords, tamanos_pt: sizes, tamano_predeterminado: defaultSize, texto_predeterminado: layer.texto_predeterminado }
      } else if (['maximo_palabras', 'tamanos_pt', 'tamano_predeterminado', 'texto_predeterminado'].some((key) => layer[key] !== undefined)) {
        throw new Error(`${path}: los campos de frase requieren modo frase`)
      }
      return {
        origen, tipo, maximo_caracteres: maximo, fuentes, fuente_predeterminada: fuentePredeterminada,
        paleta_color: text(layer.paleta_color, `${path}.paleta_color`),
        colores_permitidos: optionalList(layer.colores_permitidos, `${path}.colores_permitidos`),
        color_predeterminado: text(layer.color_predeterminado, `${path}.color_predeterminado`),
        angulo,
        invertir_guia: invertirGuia,
        ...printed,
      }
    }
    throw new Error(`${path}.tipo: usa fijo, color, patron, texto o foto`)
  })
  if (new Set(capas.map((layer) => layer.origen)).size !== capas.length) throw new Error('capas: hay grupos repetidos')
  if (capas.filter((layer) => layer.tipo === 'texto').length > 1 || capas.filter((layer) => layer.tipo === 'foto').length > 1) {
    throw new Error('El editor admite como máximo un texto y una foto por diseño')
  }
  return { id, nombre: text(data.nombre, 'nombre'), svg, version, ancho_mm: positive(data.ancho_mm, 'ancho_mm'), viewbox_ancho: positive(data.viewbox_ancho, 'viewbox_ancho'), capas }
}

export function designFromManifest(manifest: DesignManifest): DesignEntry {
  const layers: CorelLayerSpec[] = []
  const colorControls: DesignEntry['colorControls'] = []
  let textDefaults: DesignEntry['textDefaults']
  for (const [z, config] of manifest.capas.entries()) {
    const suffix = config.origen.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    if (!suffix) throw new Error(`Capa "${config.origen}": no se puede generar un ID`)
    const area = { x: 0, y: 0, width: 1, height: 1 }
    let layer: Layer
    if (config.tipo === 'fijo') layer = { id: `fixed-${suffix}`, kind: 'fixed', z }
    else if (config.tipo === 'foto') {
      const maskLayerId = config.mascara === 'vectorial' ? `mask-${suffix}` : undefined
      layer = { id: `photo-${suffix}`, kind: 'photo', z, area, ...(maskLayerId ? { maskLayerId } : {}) }
      if (maskLayerId) layers.push({ sourceId: config.origen, layer: { id: maskLayerId, kind: 'mask', z: z + 0.5 } })
    }
    else if (config.tipo === 'texto') {
      layer = { id: `text-${suffix}`, kind: 'text', z, area, maxLength: config.maximo_caracteres, fontIds: config.fuentes, colorPaletteId: config.paleta_color, colorOptionIds: config.colores_permitidos,
        ...(config.modo === 'frase' && config.maximo_palabras && config.tamanos_pt && config.tamano_predeterminado
          ? { printed: { maxWords: config.maximo_palabras, sizesPt: config.tamanos_pt, defaultSizePt: config.tamano_predeterminado } }
          : { fitMode: 'glyph-bounds', rotation: config.angulo }) }
      textDefaults = { layerId: layer.id, fontId: config.fuente_predeterminada, colorId: config.color_predeterminado, text: config.texto_predeterminado, sizePt: config.tamano_predeterminado }
    } else {
      const kind = config.tipo === 'color' ? 'color' : 'pattern'
      layer = { id: `${kind}-${suffix}`, kind, z, paletteId: config.paleta, optionIds: config.opciones }
      colorControls.push({ layerId: layer.id, label: config.etiqueta, kind, defaultOptionId: config.predeterminado })
    }
    layers.push({ sourceId: config.origen, layer, areaFromSource: config.tipo === 'texto' || config.tipo === 'foto',
      invertGuide: config.tipo === 'texto' ? config.invertir_guia : undefined })
  }
  const spec: CorelTemplateSpec = { id: manifest.id, version: manifest.version, layers }
  return {
    id: manifest.id, name: manifest.nombre, svgUrl: `/assets/christmas/${manifest.svg}`,
    unitsPerMm: manifest.viewbox_ancho / manifest.ancho_mm, colorControls, textDefaults,
    importSvg: (svg) => importCorelSvg(svg, spec),
  }
}
