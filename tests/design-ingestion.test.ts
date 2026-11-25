import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { inspectCorelSvg } from '../src/domain/content/corel'
import { designFromManifest, parseDesignManifest } from '../src/domain/content/designManifest'
import { defaultOverrides } from '../src/domain/content/designs'
import { composeSvg } from '../src/domain/render/compose'
import { toPalettes } from '../src/domain/render/fills'
import { coloresCatalogo, defaultRenderContext } from '../src/domain/render/palettes'
import { loadDesignImports } from '../src/services/banderinPreview'
import { validateTemplate } from '../src/domain/template/manifest'
import { validateOverrides } from '../src/domain/template/overrides'
import generatedDesigns from '../src/domain/content/generated-designs.json'

const svg = readFileSync('src/public/assets/christmas/instantanea-con-nombre.svg', 'utf8')
const raw: unknown = {
  id: 'prueba-instantanea', nombre: 'Prueba', svg: 'instantanea-con-nombre.svg', version: 1,
  ancho_mm: 99.4118, viewbox_ancho: 2170.36,
  capas: [
    { origen: 'Capa_x0020_1', tipo: 'fijo' },
    { origen: 'patron-mascota', tipo: 'patron', etiqueta: 'Patrón', paleta: 'mascota-mini', opciones: ['rosa', 'verde-pino'], predeterminado: 'rosa' },
    { origen: 'area-foto', tipo: 'foto', mascara: 'rectangular' },
    { origen: 'marco-instantanea', tipo: 'color', etiqueta: 'Marco', paleta: 'hueso', predeterminado: 'blanco-natural' },
    { origen: 'estrella', tipo: 'color', etiqueta: 'Estrella', paleta: 'estrella-instantanea', predeterminado: 'dorado' },
    { origen: 'area-texto', tipo: 'texto', maximo_caracteres: 20, fuentes: ['writing-christmas', 'thick', 'mama', 'holiday-seasons', 'christmas', 'andryan'], fuente_predeterminada: 'thick', paleta_color: 'texto-huesito', color_predeterminado: 'rojo-navidad' },
    { origen: 'ojillo', tipo: 'fijo' },
  ],
}
const manifest = parseDesignManifest(raw)
const design = designFromManifest(manifest)
const imported = design.importSvg(svg)
const palettes = toPalettes(defaultRenderContext)

test('el catálogo separa las fuentes navideñas de las fuentes para frases largas', () => {
  const christmasFonts = ['writing-christmas', 'thick', 'mama', 'holiday-seasons', 'christmas', 'andryan']
  const longTextFonts = ['emilys-candy', 'normal', 'jolly-scriptble']
  const textLayers = generatedDesigns.flatMap((entry) => entry.capas.filter((layer) => layer.tipo === 'texto'))
  expect(textLayers.length).toBeGreaterThan(0)
  for (const layer of textLayers) {
    const expectedFonts = layer.modo === 'frase' ? longTextFonts : christmasFonts
    expect(layer.fuentes).toEqual(expectedFonts)
    expect(layer.fuente_predeterminada).toBe(layer.modo === 'frase' ? 'jolly-scriptble' : 'thick')
  }
})

test('importa la instantánea con patrón, polígono y guías', () => {
  expect(inspectCorelSvg(svg).issues).toEqual([])
  expect(imported.issues).toEqual([])
  expect(validateTemplate(imported.template, palettes)).toEqual([])
  expect(imported.assets['pattern-patron-mascota']).toContain('<path d="M86.81 0')
  expect(imported.assets['color-estrella']).toContain('<path d="M1856.43 298.5L')
  expect(imported.template.layers.find((layer) => layer.kind === 'photo')).toMatchObject({
    area: { x: 379.65, y: 466.13, width: 1411.06, height: 1411.06 },
  })
})

test('admite rectángulos redondeados en capas editables', () => {
  const withRect = svg.replace(/(<g id="patron-mascota">[\s\S]*?)<path [^>]+\/>/, '$1<rect x="1" y="2" width="100" height="200" rx="8" ry="8"/>')
  expect(design.importSvg(withRect).assets['pattern-patron-mascota']).toContain('rx="8" ry="8"')
})

test('la ficha limita las opciones y conserva la medida física del patrón', () => {
  const defaults = defaultOverrides(design)
  expect(validateOverrides(imported.template, defaults, palettes)).toEqual([])
  expect(validateOverrides(imported.template, { ...defaults, 'pattern-patron-mascota': { kind: 'pattern', optionId: 'rojo-navidad' } }, palettes).some((issue) => issue.code === 'invalid-option')).toBe(true)
  const output = composeSvg(imported.template, imported.assets, defaults, defaultRenderContext)
  const pattern = defaultRenderContext.patterns['mascota-mini'].rosa
  const scale = Number(output.match(/patternTransform="scale\(([^)]+)\)"/)?.[1])
  expect(pattern.width * scale / design.unitsPerMm).toBeCloseTo(11.8478, 4)
  expect(pattern.height * scale / design.unitsPerMm).toBeCloseTo(11.2908, 4)
})

test('rechaza fichas incompletas y transformaciones no soportadas', () => {
  expect(() => parseDesignManifest({ id: 'sin-configurar' })).toThrow()
  expect(() => parseDesignManifest({ ...manifest, variantes: [] })).toThrow('campos no admitidos')
  const transformed = svg.replace('<g id="area-texto">', '<g id="area-texto" transform="rotate(60)">')
  expect(inspectCorelSvg(transformed).issues.some((issue) => issue.code === 'unsupported-groups')).toBe(true)
})

test('importa Listón frase con el ojillo anidado y valida su texto', () => {
  const phraseSvg = readFileSync('src/public/assets/christmas/liston-frase.svg', 'utf8')
  const phraseManifest = parseDesignManifest(JSON.parse(readFileSync('designs/borradores/liston-frase.json', 'utf8')))
  const phraseDesign = designFromManifest(phraseManifest)
  const phrase = phraseDesign.importSvg(phraseSvg)
  const defaults = defaultOverrides(phraseDesign)
  expect(inspectCorelSvg(phraseSvg).issues).toEqual([])
  expect(phrase.issues).toEqual([])
  expect(validateTemplate(phrase.template, palettes)).toEqual([])
  expect(validateOverrides(phrase.template, defaults, palettes)).toEqual([])
  expect(phrase.assets['fixed-ojillo']).toContain('<image ')
  expect(phrase.assets['fixed-ojillo']).toContain('<circle ')
  expect(inspectCorelSvg(phraseSvg.replace('<g id="ojillo_5">', '<g id="ojillo_5" transform="rotate(5)">')).issues.some((issue) => issue.code === 'unsupported-groups')).toBe(true)
  const text = defaults['text-area-texto-impresion']
  if (text.kind !== 'text') throw new Error('Missing phrase text')
  expect(validateOverrides(phrase.template, { ...defaults, 'text-area-texto-impresion': { ...text, text: Array(31).fill('hola').join(' ') } }, palettes).some((issue) => issue.code === 'too-many-words')).toBe(true)
  expect(validateOverrides(phrase.template, { ...defaults, 'text-area-texto-impresion': { ...text, sizePt: 9 } }, palettes).some((issue) => issue.code === 'invalid-text-size')).toBe(true)
  const measureText = (value: string) => ({ left: value.length * 0.1, right: value.length * 0.1, ascent: value ? 0.8 : 0, descent: value ? 0.2 : 0 })
  const output = composeSvg(phrase.template, phrase.assets, defaults, { ...defaultRenderContext, measureText })
  expect(output.match(/<tspan /g)).toHaveLength(5)
  expect(output).toContain('text-clip-text-area-texto-impresion')
  expect(output).toContain('Santa Claus</tspan>')
})

test('importa la máscara vectorial de Marco vintage y la usa para recortar la foto', () => {
  const source = readFileSync('src/public/assets/christmas/marco-vintage.svg', 'utf8')
  const rawManifest = JSON.parse(readFileSync('designs/borradores/marco-vintage.json', 'utf8'))
  const vintage = designFromManifest(parseDesignManifest(rawManifest))
  const result = vintage.importSvg(source)
  const defaults = defaultOverrides(vintage)
  expect(result.issues).toEqual([])
  expect(validateTemplate(result.template, palettes)).toEqual([])
  expect(validateOverrides(result.template, defaults, palettes)).toEqual([])
  const photo = result.template.layers.find((layer) => layer.kind === 'photo')
  expect(photo?.kind === 'photo' && photo.maskLayerId).toBe('mask-area-foto')
  expect(result.assets['mask-area-foto']).toContain('clip-rule="evenodd"')
  const withPhoto = { ...defaults, 'photo-area-foto': { kind: 'photo' as const, url: 'https://example.test/photo.png', transform: { x: 0, y: 0, scale: 1, rotation: 0 } } }
  const output = composeSvg(result.template, result.assets, withPhoto, defaultRenderContext)
  expect(output).toContain(`<clipPath id="b-clip-photo-area-foto">${result.assets['mask-area-foto']}</clipPath>`)
  expect(output).toContain('clip-path="url(#b-clip-photo-area-foto)"')
  expect(validateOverrides(result.template, { ...defaults, 'color-base-color': { kind: 'color', optionId: 'rosa-metalico' } }, palettes).some((issue) => issue.code === 'invalid-option')).toBe(true)
})

test('importa Corazón foto cottage con máscara vectorial y colores independientes', () => {
  const source = readFileSync('src/public/assets/christmas/corazon-foto-cottage.svg', 'utf8')
  const design = designFromManifest(parseDesignManifest(JSON.parse(readFileSync('designs/borradores/corazon-foto-cottage.json', 'utf8'))))
  const result = design.importSvg(source)
  const defaults = defaultOverrides(design)
  expect(result.issues).toEqual([])
  expect(validateTemplate(result.template, palettes)).toEqual([])
  expect(validateOverrides(result.template, defaults, palettes)).toEqual([])
  expect(defaults['pattern-base-patron-mascota']).toEqual({ kind: 'pattern', optionId: 'rosa-pastel' })
  expect(defaults['color-marco']).toEqual({ kind: 'color', optionId: 'rosa-pastel' })
  expect(result.assets['fixed-ojillo']).toContain('<image ')
  const photo = result.template.layers.find((layer) => layer.kind === 'photo')
  expect(photo?.kind === 'photo' && photo.maskLayerId).toBe('mask-area-foto')
  expect(result.assets['mask-area-foto']).toContain('clip-rule="evenodd"')
  for (const optionId of ['rosa-pastel', 'rosa', 'verde-pastel', 'verde-heno', 'rojo-navidad', 'verde-musgo', 'verde-pino']) {
    expect(validateOverrides(result.template, { ...defaults, 'pattern-base-patron-mascota': { kind: 'pattern', optionId } }, palettes)).toEqual([])
  }
  for (const optionId of ['rosa', 'rosa-pastel', 'rojo-navidad', 'rojo-metalico', 'dorado', 'plateado', 'verde-metalico']) {
    expect(validateOverrides(result.template, { ...defaults, 'color-marco': { kind: 'color', optionId } }, palettes)).toEqual([])
  }
  expect(validateOverrides(result.template, { ...defaults, 'color-marco': { kind: 'color', optionId: 'verde-pino' } }, palettes).some((issue) => issue.code === 'invalid-option')).toBe(true)
  const withPhoto = {
    ...defaults,
    'pattern-base-patron-mascota': { kind: 'pattern' as const, optionId: 'verde-pino' },
    'color-marco': { kind: 'color' as const, optionId: 'dorado' },
    'photo-area-foto': { kind: 'photo' as const, url: 'https://example.test/photo.png', transform: { x: 0, y: 0, scale: 1, rotation: 0 } },
  }
  expect(validateOverrides(result.template, withPhoto, palettes)).toEqual([])
  const output = composeSvg(result.template, result.assets, withPhoto, defaultRenderContext)
  expect(output).toContain(`<clipPath id="b-clip-photo-area-foto">${result.assets['mask-area-foto']}</clipPath>`)
  expect(output).toContain('clip-path="url(#b-clip-photo-area-foto)"')
  expect(output.indexOf('id="b-pattern-base-patron-mascota"')).toBeLessThan(output.indexOf('id="b-photo-area-foto"'))
  expect(output.indexOf('id="b-photo-area-foto"')).toBeLessThan(output.indexOf('id="b-color-marco"'))
  expect(output.indexOf('id="b-color-marco"')).toBeLessThan(output.indexOf('id="b-fixed-ojillo"'))
})

test('rechaza guías con rutas no medibles aunque incluyan un rectángulo', () => {
  const source = readFileSync('src/public/assets/christmas/marco-vintage.svg', 'utf8')
  const vintage = designFromManifest(parseDesignManifest(JSON.parse(readFileSync('designs/borradores/marco-vintage.json', 'utf8'))))
  const invalid = source.replace(/(<g id="area-foto">[\s\S]*?)<path [^>]+\/>/, '$1<rect x="1" y="2" width="100" height="100"/><path d="M0 0 A5 5 0 0 1 10 10"/>')
  expect(vintage.importSvg(invalid).issues.some((issue) => issue.code === 'invalid-guide')).toBe(true)
})

test('importa Ballerina con moño independiente, contorno y máscara de foto', () => {
  const source = readFileSync('src/public/assets/christmas/ballerina-christmas.svg', 'utf8')
  const ballerina = designFromManifest(parseDesignManifest(JSON.parse(readFileSync('designs/borradores/ballerina-christmas.json', 'utf8'))))
  const result = ballerina.importSvg(source)
  const defaults = defaultOverrides(ballerina)
  expect(result.issues).toEqual([])
  expect(validateTemplate(result.template, palettes)).toEqual([])
  expect(validateOverrides(result.template, defaults, palettes)).toEqual([])
  expect(defaults['color-mono']).toEqual({ kind: 'color', optionId: 'rojo-navidad' })
  expect(result.assets['color-color-base']).toContain('stroke="#FEFEFE" stroke-width="3.02" stroke-miterlimit="22.9256"')
  expect(validateOverrides(result.template, { ...defaults, 'color-mono': { kind: 'color', optionId: 'verde-heno' } }, palettes)).toEqual([])
  expect(validateOverrides(result.template, { ...defaults, 'color-mono': { kind: 'color', optionId: 'negro' } }, palettes).some((issue) => issue.code === 'invalid-option')).toBe(true)
  const withPhoto = { ...defaults, 'photo-area-foto': { kind: 'photo' as const, url: 'https://example.test/photo.png', transform: { x: 0, y: 0, scale: 1, rotation: 0 } } }
  const output = composeSvg(result.template, result.assets, withPhoto, defaultRenderContext)
  expect(output).toContain(`<clipPath id="b-clip-photo-area-foto">${result.assets['mask-area-foto']}</clipPath>`)
})

test('rechaza trazos de rutas no compatibles en lugar de omitirlos', () => {
  const source = readFileSync('src/public/assets/christmas/ballerina-christmas.svg', 'utf8')
  const unsupported = source.replace('stroke-width:3.02', 'stroke-width:3.02;stroke-dasharray:2,2')
  expect(inspectCorelSvg(unsupported).issues.some((issue) => issue.code === 'unsupported-stroke')).toBe(true)
})

test('importa Foquito cute con nombre vertical y opciones independientes', () => {
  const source = readFileSync('src/public/assets/christmas/foquito-cute.svg', 'utf8')
  const raw = JSON.parse(readFileSync('designs/borradores/foquito-cute.json', 'utf8'))
  const design = designFromManifest(parseDesignManifest(raw))
  const result = design.importSvg(source)
  const defaults = defaultOverrides(design)
  expect(result.issues).toEqual([])
  expect(validateTemplate(result.template, palettes)).toEqual([])
  expect(validateOverrides(result.template, defaults, palettes)).toEqual([])
  expect(result.template.layers.find((layer) => layer.kind === 'text')).toMatchObject({ rotation: -90, maxLength: 20 })
  expect(defaults['color-base']).toEqual({ kind: 'color', optionId: 'rosa' })
  expect(defaults['color-color-foco']).toEqual({ kind: 'color', optionId: 'rosa-suave' })
  expect(defaults['text-area-texto']).toMatchObject({ colorId: 'blanco', fontId: 'thick' })
  expect(validateOverrides(result.template, { ...defaults, 'color-color-foco': { kind: 'color', optionId: 'verde-dulce' } }, palettes)).toEqual([])
  const textConfig = raw.capas.find((layer: { tipo: string }) => layer.tipo === 'texto')
  textConfig.angulo = 45
  expect(() => parseDesignManifest(raw)).toThrow('angulo')
})

test('importa Pinito caramelo y conserva la medida física del patrón de rayas', () => {
  const source = readFileSync('src/public/assets/christmas/pinito-caramelo.svg', 'utf8')
  const pinito = designFromManifest(parseDesignManifest(JSON.parse(readFileSync('designs/borradores/pinito-caramelo.json', 'utf8'))))
  const result = pinito.importSvg(source)
  const defaults = defaultOverrides(pinito)
  expect(result.issues).toEqual([])
  expect(validateTemplate(result.template, palettes)).toEqual([])
  expect(validateOverrides(result.template, defaults, palettes)).toEqual([])
  expect(defaults['pattern-base-patron']).toEqual({ kind: 'pattern', optionId: 'rojo-navidad' })
  expect(defaults['color-color-base']).toEqual({ kind: 'color', optionId: 'rosa-light' })
  expect(defaults['text-area-texto']).toMatchObject({ fontId: 'thick', colorId: 'dorado' })
  expect(validateOverrides(result.template, { ...defaults, 'color-color-base': { kind: 'color', optionId: 'blanco-glitter' } }, palettes)).toEqual([])
  expect(validateOverrides(result.template, { ...defaults, 'text-area-texto': { kind: 'text', text: 'Ana', fontId: 'thick', colorId: 'rojo-navidad' } }, palettes).some((issue) => issue.code === 'invalid-option')).toBe(true)
  const output = composeSvg(result.template, result.assets, defaults, defaultRenderContext)
  const pattern = defaultRenderContext.patterns.rayas['rojo-navidad']
  const scale = Number(output.match(/patternTransform="scale\(([^)]+)\)"/)?.[1])
  expect(pattern.width * scale / pinito.unitsPerMm).toBeCloseTo(11.1978, 4)
  expect(pattern.height * scale / pinito.unitsPerMm).toBeCloseTo(11.1976, 4)
  expect(pattern.tile).toContain('fill="#FFFFFF"')
  expect(pattern.tile).toContain('fill="#AF0F2A"')
})

test('importa Bastón cute con colores independientes y nombre inclinado', () => {
  const source = readFileSync('src/public/assets/christmas/baston-cute.svg', 'utf8')
  const catalog: unknown[] = JSON.parse(readFileSync('src/domain/content/generated-designs.json', 'utf8'))
  const manifest = catalog.map(parseDesignManifest).find((item) => item.id === 'baston-cute')
  if (!manifest) throw new Error('Bastón cute no está registrado')
  const baston = designFromManifest(manifest)
  const result = baston.importSvg(source)
  const defaults = defaultOverrides(baston)
  expect(inspectCorelSvg(source).issues).toEqual([])
  expect(result.issues).toEqual([])
  expect(validateTemplate(result.template, palettes)).toEqual([])
  expect(validateOverrides(result.template, defaults, palettes)).toEqual([])
  expect(defaults['color-base-color']).toEqual({ kind: 'color', optionId: 'blanco-natural' })
  expect(defaults['color-color-baston']).toEqual({ kind: 'color', optionId: 'rosa' })
  expect(defaults['text-area-texto']).toMatchObject({ fontId: 'thick', colorId: 'dorado' })
  const text = result.template.layers.find((layer) => layer.kind === 'text')
  if (!text || text.kind !== 'text' || text.guideRotation === undefined) throw new Error('Falta la guía inclinada')
  expect(text.maxLength).toBe(12)
  expect(text.guideRotation).toBeCloseTo(-60, 3)
  expect(text.area.x + text.area.width / 2).toBeCloseTo(1105.04, 1)
  expect(text.area.y + text.area.height / 2).toBeCloseTo(1886.1, 0)
  expect(text.area.width).toBeCloseTo(1950.33, 1)
  expect(text.area.height).toBeCloseTo(1425.94, 1)
  expect(manifest.ancho_mm).toBe(result.size.widthMm)
  expect(manifest.viewbox_ancho).toBe(2210.08)
  for (const colorId of ['dorado', 'plateado', 'rojo-metalico', 'verde-metalico', 'rojo-navidad', 'verde-pino']) {
    expect(validateOverrides(result.template, {
      ...defaults, 'text-area-texto': { kind: 'text', text: 'Navidad', fontId: 'thick', colorId },
    }, palettes)).toEqual([])
  }
  expect(validateOverrides(result.template, {
    ...defaults, 'text-area-texto': { kind: 'text', text: '1234567890123', fontId: 'thick', colorId: 'dorado' },
  }, palettes).some((issue) => issue.code === 'text-too-long')).toBe(true)
  const output = composeSvg(result.template, result.assets, {
    ...defaults, 'text-area-texto': { kind: 'text', text: 'Ana', fontId: 'thick', colorId: 'dorado' },
  }, { ...defaultRenderContext, measureText: () => ({ left: 0.3, right: 0.5, ascent: 0.7, descent: 0.3 }) })
  expect(output).toContain(`rotate(${Math.round(text.guideRotation * 1000000) / 1000000})`)
  expect(output).toContain('>Ana</text>')
  expect(result.assets['fixed-ojillo']).toContain('<image ')
  for (const optionId of ['rosa', 'rojo-navidad', 'verde-pino', 'verde-heno', 'rojo-metalico', 'verde-metalico', 'dorado', 'plateado']) {
    expect(validateOverrides(result.template, {
      ...defaults,
      'color-base-color': { kind: 'color', optionId: 'blanco-glitter' },
      'color-color-baston': { kind: 'color', optionId },
    }, palettes)).toEqual([])
  }
  expect(validateOverrides(result.template, {
    ...defaults, 'color-color-baston': { kind: 'color', optionId: 'negro' },
  }, palettes).some((issue) => issue.code === 'invalid-option')).toBe(true)
})

test('importa Huellita cute con dos patrones, colores independientes y nombre', () => {
  const source = readFileSync('src/public/assets/christmas/huellita-cute.svg', 'utf8')
  const huellita = designFromManifest(parseDesignManifest(JSON.parse(readFileSync('designs/borradores/huellita-cute.json', 'utf8'))))
  const result = huellita.importSvg(source)
  const defaults = defaultOverrides(huellita)
  expect(result.issues).toEqual([])
  expect(validateTemplate(result.template, palettes)).toEqual([])
  expect(validateOverrides(result.template, defaults, palettes)).toEqual([])
  expect(defaults['pattern-patron-mascota']).toEqual({ kind: 'pattern', optionId: 'mascota-rojo-navidad' })
  expect(defaults['color-marco']).toEqual({ kind: 'color', optionId: 'dorado' })
  expect(defaults['color-huella']).toEqual({ kind: 'color', optionId: 'blanco' })
  expect(defaults['text-area-texto']).toMatchObject({ fontId: 'thick', colorId: 'dorado' })
  expect(result.assets['fixed-capa-x0020-1']).toContain('<image ')
  const colors = { 'rojo-navidad': '#AF0F2A', 'rosa-pastel': '#F9DAE0', 'verde-musgo': '#606535' }
  for (const kind of ['mascota', 'rayas']) {
    for (const [name, color] of Object.entries(colors)) {
      const optionId = `${kind}-${name}`
      const pattern = defaultRenderContext.patterns['patrones-huellita'][optionId]
      const overrides = { ...defaults, 'pattern-patron-mascota': { kind: 'pattern' as const, optionId } }
      expect(validateOverrides(result.template, overrides, palettes)).toEqual([])
      const output = composeSvg(result.template, result.assets, overrides, defaultRenderContext)
      const scale = Number(output.match(/patternTransform="scale\(([^)]+)\)"/)?.[1])
      expect(pattern.tile).toContain('fill="#FFFFFF"')
      expect(pattern.tile).toContain(`fill="${color}"`)
      expect(pattern.width * scale / huellita.unitsPerMm).toBeCloseTo(kind === 'mascota' ? 11.8478 : 11.1978, 4)
      expect(pattern.height * scale / huellita.unitsPerMm).toBeCloseTo(kind === 'mascota' ? 11.2908 : 11.1976, 4)
    }
  }
  for (const optionId of ['plateado', 'dorado', 'rojo-metalico', 'verde-metalico', 'rojo-navidad', 'verde-pino', 'blanco']) {
    expect(validateOverrides(result.template, {
      ...defaults,
      'color-marco': { kind: 'color', optionId },
      'color-huella': { kind: 'color', optionId },
      'text-area-texto': { kind: 'text', text: '1234567890', fontId: 'thick', colorId: optionId },
    }, palettes)).toEqual([])
  }
  expect(validateOverrides(result.template, {
    ...defaults, 'text-area-texto': { kind: 'text', text: '12345678901', fontId: 'thick', colorId: 'dorado' },
  }, palettes).some((issue) => issue.code === 'text-too-long')).toBe(true)
})

test('importa Huellita nombre con base editable y contornos fijos', () => {
  const source = readFileSync('src/public/assets/christmas/huellita-nombre.svg', 'utf8')
  const manifest = parseDesignManifest(JSON.parse(readFileSync('designs/borradores/huellita-nombre.json', 'utf8')))
  const design = designFromManifest(manifest)
  const result = design.importSvg(source)
  const defaults = defaultOverrides(design)
  expect(manifest.nombre).toBe('Huellita nombre')
  expect(inspectCorelSvg(source).issues).toEqual([])
  expect(result.issues).toEqual([])
  expect(validateTemplate(result.template, palettes)).toEqual([])
  expect(validateOverrides(result.template, defaults, palettes)).toEqual([])
  expect(defaults['color-base']).toEqual({ kind: 'color', optionId: 'rosa-pastel' })
  expect(defaults['text-area-texto']).toMatchObject({ fontId: 'thick', colorId: 'dorado' })
  expect(result.assets['fixed-contornos']).toContain('<path ')
  expect(result.assets['fixed-ojillo']).toContain('<image ')
  for (const optionId of ['rosa', 'rosa-pastel', 'dorado', 'rojo-metalico', 'verde-metalico']) {
    expect(validateOverrides(result.template, {
      ...defaults, 'color-base': { kind: 'color', optionId },
    }, palettes)).toEqual([])
  }
  expect(validateOverrides(result.template, {
    ...defaults, 'color-base': { kind: 'color', optionId: 'plateado' },
  }, palettes).some((issue) => issue.code === 'invalid-option')).toBe(true)
  expect(validateOverrides(result.template, {
    ...defaults, 'text-area-texto': { kind: 'text', text: '12345678901', fontId: 'thick', colorId: 'dorado' },
  }, palettes).some((issue) => issue.code === 'text-too-long')).toBe(true)
})

test('importa Estrella inicial con borde metálico, rellenos limitados e inicial', () => {
  const source = readFileSync('src/public/assets/christmas/estrella-inicial.svg', 'utf8')
  const manifest = parseDesignManifest(JSON.parse(readFileSync('designs/borradores/estrella-inicial.json', 'utf8')))
  const design = designFromManifest(manifest)
  const result = design.importSvg(source)
  const defaults = defaultOverrides(design)
  expect(manifest.nombre).toBe('Estrella inicial')
  expect(inspectCorelSvg(source).issues).toEqual([])
  expect(result.issues).toEqual([])
  expect(validateTemplate(result.template, palettes)).toEqual([])
  expect(validateOverrides(result.template, defaults, palettes)).toEqual([])
  expect(defaults['color-base']).toEqual({ kind: 'color', optionId: 'plateado' })
  expect(defaults['pattern-base-patron']).toEqual({ kind: 'pattern', optionId: 'kraft-rayas-rojo-navidad' })
  expect(defaults['text-area-inicial']).toMatchObject({ fontId: 'thick', colorId: 'dorado' })
  expect(result.assets['fixed-ojillo']).toContain('<image ')
  const patternOptions = [
    'kraft-rayas-rojo-navidad',
    'kraft-rayas-verde-musgo',
    'blanco-mascota-rosa',
    'blanco-mascota-rojo-navidad',
    'blanco-mascota-verde-musgo',
  ]
  const starPatterns = defaultRenderContext.patterns['patrones-estrella-inicial']
  expect(starPatterns['kraft-rayas-rojo-navidad'].tile).toContain(`fill="${coloresCatalogo.kraft}"`)
  expect(starPatterns['kraft-rayas-rojo-navidad'].tile).toContain(`fill="${coloresCatalogo['rojo-navidad']}"`)
  expect(starPatterns['blanco-mascota-rosa'].tile).toContain(`fill="${coloresCatalogo.blanco}"`)
  expect(starPatterns['blanco-mascota-rosa'].tile).toContain(`fill="${coloresCatalogo.rosa}"`)
  for (const optionId of patternOptions) {
    expect(validateOverrides(result.template, {
      ...defaults, 'pattern-base-patron': { kind: 'pattern', optionId },
    }, palettes)).toEqual([])
  }
  for (const optionId of ['plateado', 'dorado', 'verde-metalico', 'rojo-metalico']) {
    expect(validateOverrides(result.template, {
      ...defaults, 'color-base': { kind: 'color', optionId },
    }, palettes)).toEqual([])
  }
  expect(validateOverrides(result.template, {
    ...defaults, 'text-area-inicial': { kind: 'text', text: 'AB', fontId: 'thick', colorId: 'dorado' },
  }, palettes).some((issue) => issue.code === 'text-too-long')).toBe(true)
})

test('importa Corazón cottage core con patrones, colores y texto en el sentido elegido', () => {
  const source = readFileSync('src/public/assets/christmas/corazon-cottage-core.svg', 'utf8')
  const raw = JSON.parse(readFileSync('designs/borradores/corazon-cottage-core.json', 'utf8'))
  const design = designFromManifest(parseDesignManifest(raw))
  const result = design.importSvg(source)
  const defaults = defaultOverrides(design)
  expect(inspectCorelSvg(source).issues).toEqual([])
  expect(result.issues).toEqual([])
  expect(validateTemplate(result.template, palettes)).toEqual([])
  expect(validateOverrides(result.template, defaults, palettes)).toEqual([])
  expect(defaults['pattern-base-patron-mascota']).toEqual({ kind: 'pattern', optionId: 'mascota-rosa-pastel' })
  expect(defaults['color-fondo']).toEqual({ kind: 'color', optionId: 'rosa' })
  expect(defaults['text-area-texto']).toMatchObject({ fontId: 'thick', colorId: 'blanco' })
  expect(result.assets['fixed-ojillo']).toContain('<image ')
  const text = result.template.layers.find((layer) => layer.kind === 'text')
  if (!text || text.kind !== 'text' || text.guideRotation === undefined) throw new Error('Falta la guía inclinada')
  expect(text.maxLength).toBe(12)
  expect(text.guideRotation).toBeCloseTo(48.99, 1)
  const colors = { 'rosa-pastel': '#F9DAE0', 'rojo-navidad': '#AF0F2A', 'verde-pino': '#2B5033', 'verde-heno': '#A5B1A4' }
  for (const kind of ['mascota', 'rayas']) {
    for (const [name, color] of Object.entries(colors)) {
      const optionId = `${kind}-${name}`
      const pattern = defaultRenderContext.patterns['patrones-corazon'][optionId]
      const overrides = { ...defaults, 'pattern-base-patron-mascota': { kind: 'pattern' as const, optionId } }
      expect(validateOverrides(result.template, overrides, palettes)).toEqual([])
      const output = composeSvg(result.template, result.assets, overrides, defaultRenderContext)
      const scale = Number(output.match(/patternTransform="scale\(([^)]+)\)"/)?.[1])
      expect(pattern.tile).toContain('fill="#FFFFFF"')
      expect(pattern.tile).toContain(`fill="${color}"`)
      expect(pattern.width * scale / design.unitsPerMm).toBeCloseTo(kind === 'mascota' ? 11.8478 : 11.1978, 4)
      expect(pattern.height * scale / design.unitsPerMm).toBeCloseTo(kind === 'mascota' ? 11.2908 : 11.1976, 4)
    }
  }
  for (const optionId of ['rosa', 'rojo-navidad', 'verde-pino', 'verde-heno', 'rojo-metalico', 'dorado', 'plateado', 'blanco-glitter', 'verde-metalico']) {
    expect(validateOverrides(result.template, { ...defaults, 'color-fondo': { kind: 'color', optionId } }, palettes)).toEqual([])
  }
  for (const colorId of ['blanco', 'dorado', 'plateado', 'rojo-navidad', 'rosa', 'verde-heno']) {
    expect(validateOverrides(result.template, { ...defaults, 'text-area-texto': { kind: 'text', text: '123456789012', fontId: 'thick', colorId } }, palettes)).toEqual([])
  }
  expect(validateOverrides(result.template, { ...defaults, 'text-area-texto': { kind: 'text', text: '1234567890123', fontId: 'thick', colorId: 'blanco' } }, palettes).some((issue) => issue.code === 'text-too-long')).toBe(true)
  const output = composeSvg(result.template, result.assets, { ...defaults, 'text-area-texto': { kind: 'text', text: 'Ana', fontId: 'thick', colorId: 'blanco' } }, { ...defaultRenderContext, measureText: () => ({ left: 0.3, right: 0.5, ascent: 0.7, descent: 0.3 }) })
  expect(output).toContain(`rotate(${Math.round(text.guideRotation * 1000000) / 1000000})`)
  expect(output).toContain('>Ana</text>')
  raw.capas.find((layer: { tipo: string }) => layer.tipo === 'texto').invertir_guia = 'si'
  expect(() => parseDesignManifest(raw)).toThrow('invertir_guia')
})

test('importa Huesito nombre con base kraft, papeles y texto independientes', () => {
  const source = readFileSync('src/public/assets/christmas/huesito-nombre.svg', 'utf8')
  const design = designFromManifest(parseDesignManifest(JSON.parse(readFileSync('designs/borradores/huesito-nombre.json', 'utf8'))))
  const result = design.importSvg(source)
  const defaults = defaultOverrides(design)
  expect(result.issues).toEqual([])
  expect(validateTemplate(result.template, palettes)).toEqual([])
  expect(validateOverrides(result.template, defaults, palettes)).toEqual([])
  expect(defaults['color-base-color']).toEqual({ kind: 'color', optionId: 'kraft' })
  expect(defaults['pattern-patron-mascota']).toEqual({ kind: 'pattern', optionId: 'mascota-rosa-pastel' })
  expect(defaults['text-area-texto']).toMatchObject({ fontId: 'thick', colorId: 'rojo-navidad' })
  expect(result.assets['fixed-ojillo']).toContain('<image ')
  const colors = { 'rosa-pastel': '#F9DAE0', rosa: '#FECDDC', 'verde-pastel': '#DCE897', 'verde-heno': '#A5B1A4', 'rojo-navidad': '#AF0F2A', 'verde-musgo': '#606535', 'verde-pino': '#2B5033' }
  for (const kind of ['mascota', 'rayas']) {
    for (const [name, color] of Object.entries(colors)) {
      const optionId = `${kind}-${name}`
      const pattern = defaultRenderContext.patterns['patrones-huesito-nombre'][optionId]
      const overrides = { ...defaults, 'pattern-patron-mascota': { kind: 'pattern' as const, optionId } }
      expect(validateOverrides(result.template, overrides, palettes)).toEqual([])
      const output = composeSvg(result.template, result.assets, overrides, defaultRenderContext)
      const scale = Number(output.match(/patternTransform="scale\(([^)]+)\)"/)?.[1])
      expect(output).toContain('fill="#BA8F4E"')
      expect(pattern.tile).toContain('fill="#FFFFFF"')
      expect(pattern.tile).toContain(`fill="${color}"`)
      expect(pattern.width * scale / design.unitsPerMm).toBeCloseTo(kind === 'mascota' ? 11.8478 : 11.1978, 4)
      expect(pattern.height * scale / design.unitsPerMm).toBeCloseTo(kind === 'mascota' ? 11.2908 : 11.1976, 4)
    }
  }
  for (const [optionId, color] of Object.entries({ 'liso-rosa-pastel': '#F9DAE0', 'liso-rosa': '#FECDDC', 'liso-verde-musgo': '#606535', 'liso-verde-pino': '#2B5033', 'liso-verde-heno': '#A5B1A4', 'liso-blanco': '#FFFFFF' })) {
    const overrides = { ...defaults, 'pattern-patron-mascota': { kind: 'pattern' as const, optionId } }
    expect(validateOverrides(result.template, overrides, palettes)).toEqual([])
    expect(composeSvg(result.template, result.assets, overrides, defaultRenderContext)).toContain(`fill="${color}"`)
  }
  for (const optionId of ['liso-dorado', 'liso-plateado', 'liso-verde-metalico', 'liso-rojo-metalico']) {
    const overrides = { ...defaults, 'pattern-patron-mascota': { kind: 'pattern' as const, optionId } }
    expect(validateOverrides(result.template, overrides, palettes)).toEqual([])
    expect(composeSvg(result.template, result.assets, overrides, defaultRenderContext)).toContain('fill="url(#b-grad-pattern-patron-mascota)"')
  }
  for (const colorId of ['dorado', 'plateado', 'blanco', 'rojo-navidad', 'verde-pino']) {
    expect(validateOverrides(result.template, { ...defaults, 'text-area-texto': { kind: 'text', text: '123456789012', fontId: 'thick', colorId } }, palettes)).toEqual([])
  }
  expect(validateOverrides(result.template, { ...defaults, 'text-area-texto': { kind: 'text', text: '1234567890123', fontId: 'thick', colorId: 'rojo-navidad' } }, palettes).some((issue) => issue.code === 'text-too-long')).toBe(true)
})

test('todos los diseños con mascota ofrecen los siete colores estandarizados', () => {
  const colors = ['rosa-pastel', 'rosa', 'verde-pastel', 'verde-heno', 'rojo-navidad', 'verde-musgo', 'verde-pino']
  const catalog: unknown[] = JSON.parse(readFileSync('src/domain/content/generated-designs.json', 'utf8'))
  for (const id of ['instantanea-con-nombre', 'liston-frase', 'huellita-cute', 'corazon-cottage-core', 'huesito-nombre', 'corazon-foto-cottage', 'botita-nombre']) {
    const manifest = catalog.map(parseDesignManifest).find((item) => item.id === id)
    if (!manifest) throw new Error(`Falta ${id} en el catálogo`)
    const design = designFromManifest(manifest)
    const source = readFileSync(`src/public/assets/christmas/${manifest.svg}`, 'utf8')
    const result = design.importSvg(source)
    const layer = result.template.layers.find((item) => item.kind === 'pattern' && item.paletteId.startsWith('mascota'))
      ?? result.template.layers.find((item) => item.kind === 'pattern' && item.id.includes('mascota'))
    if (!layer || layer.kind !== 'pattern') throw new Error(`Falta el patrón de ${id}`)
    for (const color of colors) {
      const optionId = layer.paletteId === 'mascota-mini' ? color : `mascota-${color}`
      expect(validateOverrides(result.template, { ...defaultOverrides(design), [layer.id]: { kind: 'pattern', optionId } }, palettes)).toEqual([])
    }
  }
})

test('importa Pececito nombre con rayas, cuerpo y texto independientes', () => {
  const source = readFileSync('src/public/assets/christmas/pecesito-nombre.svg', 'utf8')
  const design = designFromManifest(parseDesignManifest(JSON.parse(readFileSync('designs/borradores/pecesito-nombre.json', 'utf8'))))
  const result = design.importSvg(source)
  const defaults = defaultOverrides(design)
  expect(result.issues).toEqual([])
  expect(validateTemplate(result.template, palettes)).toEqual([])
  expect(validateOverrides(result.template, defaults, palettes)).toEqual([])
  expect(defaults['pattern-base']).toEqual({ kind: 'pattern', optionId: 'rojo-navidad' })
  expect(defaults['color-color']).toEqual({ kind: 'color', optionId: 'rosa' })
  expect(defaults['text-area-texto']).toMatchObject({ fontId: 'thick', colorId: 'blanco' })
  expect(result.assets['fixed-ojillo']).toContain('<image ')
  const patternColors = ['rosa-pastel', 'rosa', 'verde-pastel', 'verde-heno', 'rojo-navidad', 'verde-musgo', 'verde-pino']
  for (const optionId of patternColors) {
    const pattern = defaultRenderContext.patterns['rayas-pecesito'][optionId]
    const output = composeSvg(result.template, result.assets, {
      ...defaults, 'pattern-base': { kind: 'pattern', optionId },
    }, defaultRenderContext)
    const scale = Number(output.match(/patternTransform="scale\(([^)]+)\)"/)?.[1])
    expect(validateOverrides(result.template, { ...defaults, 'pattern-base': { kind: 'pattern', optionId } }, palettes)).toEqual([])
    expect(pattern.tile).toContain(`fill="${coloresCatalogo[optionId as keyof typeof coloresCatalogo]}"`)
    expect(pattern.width * scale / design.unitsPerMm).toBeCloseTo(11.1978, 4)
    expect(pattern.height * scale / design.unitsPerMm).toBeCloseTo(11.1976, 4)
  }
  for (const optionId of ['rojo', 'blanco', 'blanco-glitter', 'verde-pino', 'verde-musgo', 'rosa']) {
    expect(validateOverrides(result.template, { ...defaults, 'color-color': { kind: 'color', optionId } }, palettes)).toEqual([])
  }
  for (const colorId of ['dorado', 'plateado', 'blanco', 'rojo-navidad', 'verde-pino']) {
    expect(validateOverrides(result.template, {
      ...defaults, 'text-area-texto': { kind: 'text', text: 'Pececito', fontId: 'thick', colorId },
    }, palettes)).toEqual([])
  }
  expect(validateOverrides(result.template, {
    ...defaults, 'text-area-texto': { kind: 'text', text: '1234567890123', fontId: 'thick', colorId: 'blanco' },
  }, palettes).some((issue) => issue.code === 'text-too-long')).toBe(true)
})

test('importa Botita nombre con patrón de mascota, felpa y texto configurables', () => {
  const source = readFileSync('src/public/assets/christmas/botita-nombre.svg', 'utf8')
  const design = designFromManifest(parseDesignManifest(JSON.parse(readFileSync('designs/borradores/botita-nombre.json', 'utf8'))))
  const result = design.importSvg(source)
  const defaults = defaultOverrides(design)
  expect(inspectCorelSvg(source).issues).toEqual([])
  expect(result.issues).toEqual([])
  expect(validateTemplate(result.template, palettes)).toEqual([])
  expect(validateOverrides(result.template, defaults, palettes)).toEqual([])
  expect(defaults['pattern-base']).toEqual({ kind: 'pattern', optionId: 'rosa' })
  expect(defaults['color-felpa']).toEqual({ kind: 'color', optionId: 'rosa-pastel' })
  expect(defaults['text-area-texto']).toMatchObject({ fontId: 'thick', colorId: 'rojo-navidad' })
  expect(result.assets['fixed-ojillo']).toContain('<image ')
  const patternColors = ['rosa-pastel', 'rosa', 'verde-pastel', 'verde-heno', 'rojo-navidad', 'verde-musgo', 'verde-pino']
  for (const optionId of patternColors) {
    const pattern = defaultRenderContext.patterns['mascota-mini'][optionId]
    expect(validateOverrides(result.template, { ...defaults, 'pattern-base': { kind: 'pattern', optionId } }, palettes)).toEqual([])
    expect(pattern.tile).toContain(`fill="${coloresCatalogo[optionId as keyof typeof coloresCatalogo]}"`)
  }
  for (const optionId of ['rosa-pastel', 'blanco', 'blanco-glitter']) {
    expect(validateOverrides(result.template, { ...defaults, 'color-felpa': { kind: 'color', optionId } }, palettes)).toEqual([])
  }
  for (const colorId of ['blanco', 'rojo-navidad']) {
    expect(validateOverrides(result.template, {
      ...defaults, 'text-area-texto': { kind: 'text', text: 'Botita linda', fontId: 'thick', colorId },
    }, palettes)).toEqual([])
  }
  expect(validateOverrides(result.template, {
    ...defaults, 'text-area-texto': { kind: 'text', text: '1234567890123', fontId: 'thick', colorId: 'rojo-navidad' },
  }, palettes).some((issue) => issue.code === 'text-too-long')).toBe(true)
  const text = result.template.layers.find((layer) => layer.kind === 'text')
  if (!text || text.kind !== 'text' || text.guideRotation === undefined) throw new Error('Falta la guía inclinada')
  expect(text.maxLength).toBe(12)
  expect(text.guideRotation).toBeCloseTo(-16, 1)
})

test('recarga los SVG importados cuando se agregan diseños al catálogo', async () => {
  const catalog: unknown[] = JSON.parse(readFileSync('src/domain/content/generated-designs.json', 'utf8'))
  const entries = ['pecesito-nombre', 'botita-nombre'].map((id) => {
    const manifest = catalog.map(parseDesignManifest).find((item) => item.id === id)
    if (!manifest) throw new Error(`Falta ${id} en el catálogo`)
    return designFromManifest(manifest)
  })
  const originalFetch = globalThis.fetch
  const requested: string[] = []
  globalThis.fetch = async (input) => {
    const path = new URL(input.toString(), 'http://localhost').pathname
    requested.push(path)
    return new Response(readFileSync(`src/public${path}`, 'utf8'))
  }
  try {
    const initial = await loadDesignImports([entries[0]])
    expect(initial['pecesito-nombre']).toBeDefined()
    const refreshed = await loadDesignImports(entries)
    expect(refreshed['botita-nombre']).toBeDefined()
    expect(requested).toContain('/assets/christmas/botita-nombre.svg')
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('importa Esfera familia con base estampada y texto personalizable', () => {
  const source = readFileSync('src/public/assets/christmas/esfera-familia.svg', 'utf8')
  const design = designFromManifest(parseDesignManifest(JSON.parse(readFileSync('designs/borradores/esfera-familia.json', 'utf8'))))
  const result = design.importSvg(source)
  const defaults = defaultOverrides(design)
  expect(inspectCorelSvg(source).issues).toEqual([])
  expect(result.issues).toEqual([])
  expect(validateTemplate(result.template, palettes)).toEqual([])
  expect(validateOverrides(result.template, defaults, palettes)).toEqual([])
  expect(defaults['pattern-base']).toEqual({ kind: 'pattern', optionId: 'mascota-rosa-pastel' })
  expect(defaults['color-corazon']).toEqual({ kind: 'color', optionId: 'rosa' })
  expect(defaults['text-area-texto']).toMatchObject({ fontId: 'thick', colorId: 'dorado' })
  expect(result.assets['fixed-color-estatico']).toContain('fill="#F9DAE0"')
  expect(result.assets['fixed-texto-predeterminado']).toBeDefined()
  expect(result.assets['fixed-adorno']).toBeDefined()
  expect(result.assets['fixed-ojillo']).toContain('<image ')
  const patterns = ['mascota-rosa-pastel', 'mascota-rosa', 'mascota-rojo-navidad', 'mascota-verde-musgo', 'liso-dorado', 'liso-plateado']
  for (const optionId of patterns) {
    expect(validateOverrides(result.template, { ...defaults, 'pattern-base': { kind: 'pattern', optionId } }, palettes)).toEqual([])
  }
  for (const optionId of ['rosa', 'rosa-pastel', 'rojo-navidad', 'dorado', 'plateado']) {
    expect(validateOverrides(result.template, { ...defaults, 'color-corazon': { kind: 'color', optionId } }, palettes)).toEqual([])
  }
  for (const colorId of ['dorado', 'plateado', 'rojo-metalico', 'verde-metalico']) {
    expect(validateOverrides(result.template, {
      ...defaults, 'text-area-texto': { kind: 'text', text: '12345678901234567890', fontId: 'thick', colorId },
    }, palettes)).toEqual([])
  }
  expect(validateOverrides(result.template, {
    ...defaults, 'text-area-texto': { kind: 'text', text: '123456789012345678901', fontId: 'thick', colorId: 'dorado' },
  }, palettes).some((issue) => issue.code === 'text-too-long')).toBe(true)
})

test('importa Gatito nombre con base editable, cuerpo kraft y texto personalizable', () => {
  const source = readFileSync('src/public/assets/christmas/gatito-nombre.svg', 'utf8')
  const design = designFromManifest(parseDesignManifest(JSON.parse(readFileSync('designs/borradores/gatito-nombre.json', 'utf8'))))
  const result = design.importSvg(source)
  const defaults = defaultOverrides(design)
  expect(inspectCorelSvg(source).issues).toEqual([])
  expect(result.issues).toEqual([])
  expect(validateTemplate(result.template, palettes)).toEqual([])
  expect(validateOverrides(result.template, defaults, palettes)).toEqual([])
  expect(defaults['color-base']).toEqual({ kind: 'color', optionId: 'rosa-pastel' })
  expect(defaults['text-area-texto']).toMatchObject({ fontId: 'thick', colorId: 'rosa-pastel' })
  expect(result.assets['fixed-color']).toContain('fill="#BA8F4E"')
  expect(result.assets['fixed-ojillo']).toContain('<image ')
  for (const optionId of ['rosa-pastel', 'dorado', 'rojo-metalico', 'plateado', 'verde-metalico', 'rojo-navidad', 'verde-musgo']) {
    expect(validateOverrides(result.template, { ...defaults, 'color-base': { kind: 'color', optionId } }, palettes)).toEqual([])
  }
  for (const colorId of ['blanco', 'rojo-navidad', 'verde-pino', 'dorado', 'plateado', 'verde-metalico', 'rojo-metalico', 'rosa-pastel']) {
    expect(validateOverrides(result.template, {
      ...defaults, 'text-area-texto': { kind: 'text', text: 'Gatito feliz', fontId: 'thick', colorId },
    }, palettes)).toEqual([])
  }
  expect(validateOverrides(result.template, {
    ...defaults, 'text-area-texto': { kind: 'text', text: '1234567890123', fontId: 'thick', colorId: 'rosa-pastel' },
  }, palettes).some((issue) => issue.code === 'text-too-long')).toBe(true)
})
