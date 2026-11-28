import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { availableChristmasDesigns } from '../src/domain/content/designs'
import { toPalettes } from '../src/domain/render/fills'
import { defaultRenderContext } from '../src/domain/render/palettes'
import { validateTemplate } from '../src/domain/template/manifest'

const palettes = toPalettes(defaultRenderContext)
const templates = availableChristmasDesigns.map((design) => {
  if (!design.svgUrl.startsWith('/assets/christmas/')) throw new Error(`Ruta de diseño inválida: ${design.id}`)
  const svg = readFileSync(join(process.cwd(), 'src', 'public', design.svgUrl.slice(1)), 'utf8')
  const imported = design.importSvg(svg)
  const issues = [...imported.issues, ...validateTemplate(imported.template, palettes)]
  if (issues.length) throw new Error(`${design.id}: ${issues.map((issue) => issue.message).join(' ')}`)
  return imported.template
})
const content = `// Generado por bun run backend:catalog. No editar manualmente.\nimport type { Palettes, Template } from '../../../src/domain/template/types'\n\nexport const orderCatalog: { templates: Template[]; palettes: Palettes } = ${JSON.stringify({ templates, palettes }, null, 2)}\n`
const path = join(process.cwd(), 'supabase', 'functions', '_shared', 'orderCatalog.generated.ts')
if (process.argv.includes('--check')) {
  if (readFileSync(path, 'utf8') !== content) throw new Error('El catálogo del backend está desactualizado. Ejecuta bun run backend:catalog.')
  console.log('Catálogo del backend actualizado.')
} else {
  writeFileSync(path, content)
  console.log(`Catálogo del backend generado: ${templates.length} diseños.`)
}
