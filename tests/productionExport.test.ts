import { expect, test } from 'bun:test'
import { strFromU8, unzipSync } from 'fflate'
import { parse } from 'opentype.js'
import type { CorelImport } from '../src/domain/content/corel'
import type { LayeredSlot } from '../src/domain/garland/layered'
import { createProductionZip, createTextOutliner } from '../src/services/productionExport'

const imported: CorelImport = {
  template: {
    id: 'foto', version: 1, viewBox: '0 0 1000 500', unitsPerMm: 10,
    layers: [
      { id: 'mask-foto', kind: 'mask', z: 0 },
      { id: 'photo-foto', kind: 'photo', z: 1, area: { x: 0, y: 0, width: 1000, height: 500 }, maskLayerId: 'mask-foto' },
      { id: 'fixed-image', kind: 'fixed', z: 2 },
    ],
  },
  assets: {
    'mask-foto': '<circle cx="500" cy="250" r="200"/>',
    'fixed-image': '<image x="0" y="0" width="10" height="10" href="data:image/png;base64,YQ=="/>',
  },
  size: { widthMm: 100, heightMm: 50 },
  issues: [],
}
const photo = { kind: 'photo' as const, url: 'https://example.test/original.jpg', aspect: 2,
  transform: { x: 10, y: -5, scale: 1.5, rotation: 15 } }
const slots: LayeredSlot[] = [
  { id: 'one', designId: 'foto', overrides: { 'photo-foto': photo } },
  { id: 'two', designId: 'foto', overrides: { 'photo-foto': photo } },
]

test('genera un SVG físico por posición con la foto original y su máscara', async () => {
  let fetches = 0
  const zip = await createProductionZip(slots, { foto: imported }, false, async (url) => {
    expect(url).toBe(photo.url)
    fetches++
    return 'data:image/jpeg;base64,b3JpZ2luYWw='
  })
  const files = unzipSync(zip)
  expect(Object.keys(files)).toEqual(['banderin-01.svg', 'banderin-02.svg'])
  const svg = strFromU8(files['banderin-01.svg'])
  expect(svg).toContain('xmlns:xlink="http://www.w3.org/1999/xlink"')
  expect(svg).toContain('width="100mm" height="50mm"')
  expect(svg).toContain('<clipPath id="b1-clip-photo-foto"><circle')
  expect(svg).toContain('xlink:href="data:image/jpeg;base64,b3JpZ2luYWw="')
  expect(svg).toContain('xlink:href="data:image/png;base64,YQ=="')
  expect(svg).not.toMatch(/<image\b[^>]*\shref="/)
  expect(svg).toContain('x="-240" y="-130" width="1500" height="750" transform="rotate(15 510 245)"')
  expect(fetches).toBe(1)
})

test('rechaza fotos ausentes, errores de carga y diseños sin medida', async () => {
  await expect(createProductionZip(slots, { foto: imported }, true)).rejects.toThrow('Faltan fotos')
  await expect(createProductionZip(slots, { foto: imported }, false, async () => {
    throw new Error('red')
  })).rejects.toThrow('foto original')
  await expect(createProductionZip(slots, { foto: { ...imported, size: { widthMm: 0, heightMm: 50 } } }, false,
    async () => 'data:image/jpeg;base64,YQ==')).rejects.toThrow('medidas físicas')
})

test('convierte texto con acentos a curvas y rechaza caracteres ausentes', async () => {
  const font = parse(await Bun.file('src/public/assets/fonts/Thick.otf').arrayBuffer())
  const outline = createTextOutliner(new Map([['thick', font]]))
  const result = outline('María', 'thick', 100, 200, 30)
  expect(result).toStartWith('<path d="M')
  expect(result).not.toContain('<text')
  expect(() => outline('🦄', 'thick', 100, 200, 30)).toThrow('no admite')
})
