import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { inspectCorelSvg } from '../src/domain/content/corel'
import { designFromManifest, parseDesignManifest } from '../src/domain/content/designManifest'
import { christmasDesigns, defaultOverrides } from '../src/domain/content/designs'
import { toPalettes } from '../src/domain/render/fills'
import { defaultRenderContext } from '../src/domain/render/palettes'
import { validateTemplate } from '../src/domain/template/manifest'
import { validateOverrides } from '../src/domain/template/overrides'
import { editorFonts } from '../src/services/banderinPreview'

const svgDir = join(process.cwd(), 'src', 'public', 'assets', 'christmas')
const draftsDir = join(process.cwd(), 'designs', 'borradores')
const catalogPath = join(process.cwd(), 'src', 'domain', 'content', 'generated-designs.json')

function readSvg(name: string) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*\.svg$/.test(name)) throw new Error(`Nombre SVG no admitido: ${name}`)
  return readFileSync(join(svgDir, name), 'utf8')
}

function inspect(svg: string, name: string) {
  const inspection = inspectCorelSvg(svg)
  if (inspection.issues.length) throw new Error(inspection.issues.map((issue) => `${issue.path}: ${issue.message}`).join('\n'))
  const viewBox = inspection.viewBox.trim().split(/\s+/).map(Number)
  if (viewBox.length !== 4 || !viewBox.every(Number.isFinite) || viewBox[2] <= 0 || viewBox[3] <= 0 || !inspection.size.widthMm || !inspection.size.heightMm) {
    throw new Error(`${name}: faltan dimensiones físicas en mm o un viewBox válido`)
  }
  const scaleX = viewBox[2] / inspection.size.widthMm
  const scaleY = viewBox[3] / inspection.size.heightMm
  if (Math.abs(scaleX / scaleY - 1) > 0.001) throw new Error(`${name}: el viewBox y las dimensiones físicas tienen proporciones incompatibles`)
  if (!inspection.groups.length) throw new Error(`${name}: no se encontraron grupos`)
  return { inspection, viewBox }
}

function analyze(name: string) {
  const svg = readSvg(name)
  const { inspection, viewBox } = inspect(svg, name)
  const id = basename(name, '.svg')
  const destination = join(draftsDir, `${id}.json`)
  if (existsSync(destination)) {
    console.log(`Sin cambios: ${destination} ya existe.`)
    return
  }
  mkdirSync(draftsDir, { recursive: true })
  const draft = {
    id,
    nombre: id,
    svg: name,
    version: 1,
    ancho_mm: inspection.size.widthMm,
    viewbox_ancho: viewBox[2],
    capas: inspection.groups.map((origen) => ({ origen, tipo: null })),
  }
  writeFileSync(destination, `${JSON.stringify(draft, null, 2)}\n`, { flag: 'wx' })
  console.log(`Ficha creada: ${destination}`)
}

function validate(path: string) {
  const manifest = parseDesignManifest(JSON.parse(readFileSync(path, 'utf8')))
  const svg = readSvg(manifest.svg)
  const { inspection, viewBox } = inspect(svg, manifest.svg)
  if (manifest.ancho_mm !== inspection.size.widthMm || manifest.viewbox_ancho !== viewBox[2]) {
    throw new Error('Las dimensiones de la ficha no coinciden con el SVG; actualízalas antes de registrar.')
  }
  for (const layer of manifest.capas) {
    if (layer.tipo === 'texto') {
      for (const font of layer.fuentes) {
        if (!editorFonts.some((entry) => entry.id === font)) throw new Error(`Fuente no disponible: ${font}`)
      }
    }
  }
  const design = designFromManifest(manifest)
  const imported = design.importSvg(svg)
  for (const layer of imported.template.layers) {
    if (layer.kind === 'color' && !defaultRenderContext.swatches[layer.paletteId]) throw new Error(`${layer.id}: la paleta debe contener colores`)
    if (layer.kind === 'pattern' && !defaultRenderContext.patterns[layer.paletteId]) throw new Error(`${layer.id}: la paleta debe contener patrones`)
    if (layer.kind === 'text' && !defaultRenderContext.swatches[layer.colorPaletteId]) throw new Error(`${layer.id}: la paleta de texto debe contener colores`)
  }
  const palettes = toPalettes(defaultRenderContext)
  const issues = [...inspection.issues, ...imported.issues, ...validateTemplate(imported.template, palettes), ...validateOverrides(imported.template, defaultOverrides(design), palettes)]
  if (issues.length) throw new Error(issues.map((issue) => `${issue.path}: ${issue.message}`).join('\n'))
  return manifest
}

function register(path: string, update = false) {
  const manifest = validate(path)
  const current: unknown = JSON.parse(readFileSync(catalogPath, 'utf8'))
  if (!Array.isArray(current)) throw new Error('El catálogo generado no es una lista')
  const catalog = current.map(parseDesignManifest)
  const previous = catalog.find((item) => item.id === manifest.id)
  if (previous && JSON.stringify(previous) === JSON.stringify(manifest)) {
    console.log(`El diseño ${manifest.id} ya está registrado sin cambios.`)
    return
  }
  if (update && !previous) throw new Error(`El ID ${manifest.id} no está en el catálogo generado.`)
  if ((previous && !update) || (!previous && christmasDesigns.some((design) => design.id === manifest.id))) {
    throw new Error(`El ID ${manifest.id} ya existe. No se sobrescribió el catálogo.`)
  }
  const temporary = `${catalogPath}.tmp-${process.pid}`
  try {
    const next = previous ? catalog.map((item) => item.id === manifest.id ? manifest : item) : [...catalog, manifest]
    writeFileSync(temporary, `${JSON.stringify(next, null, 2)}\n`, { flag: 'wx' })
    renameSync(temporary, catalogPath)
  } finally {
    if (existsSync(temporary)) unlinkSync(temporary)
  }
  console.log(`Diseño registrado: ${manifest.nombre}.`)
}

try {
  const [command, argument] = process.argv.slice(2)
  if (command === 'analizar') {
    const files = argument ? [argument] : readdirSync(svgDir).filter((name) => name.endsWith('.svg')).sort()
    if (!files.length) throw new Error('No hay archivos SVG para analizar')
    for (const name of files) analyze(name)
  } else if (command === 'validar' && argument) {
    validate(argument)
    console.log('Ficha válida.')
  } else if (command === 'registrar' && argument) {
    register(argument)
  } else if (command === 'actualizar' && argument) {
    register(argument, true)
  } else if (command === 'opciones' && !argument) {
    console.log('Paletas disponibles:')
    for (const [id, options] of Object.entries(toPalettes(defaultRenderContext))) console.log(`  ${id}: ${options.join(', ')}`)
    console.log(`Fuentes disponibles: ${editorFonts.map((font) => font.id).join(', ')}`)
  } else {
    throw new Error('Uso: bun run disenos:analizar [archivo.svg] | bun run disenos:opciones | bun run disenos:validar <ficha.json> | bun run disenos:registrar <ficha.json> | bun run disenos:actualizar <ficha.json>')
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
}
