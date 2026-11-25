export type EmbeddedFont = { family: string; url: string }

const cache = new Map<string, Promise<string>>()

function toBase64(buffer: ArrayBuffer) {
  let binary = ''
  const bytes = new Uint8Array(buffer)
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000))
  }
  return btoa(binary)
}

function loadFontData(url: string) {
  let data = cache.get(url)
  if (!data) {
    data = fetch(url).then(async (response) => {
      if (!response.ok) throw new Error(`No se pudo cargar la fuente (${response.status}).`)
      return toBase64(await response.arrayBuffer())
    })
    data.catch(() => cache.delete(url))
    cache.set(url, data)
  }
  return data
}

/** Un SVG cargado como imagen no ve las fuentes de la página: se incrustan en el propio SVG. */
export async function embedFonts(svg: string, fonts: EmbeddedFont[]): Promise<string> {
  const used = fonts.filter(({ family }) => svg.includes(family))
  if (!used.length) return svg
  const rules = await Promise.all(used.map(async ({ family, url }) => {
    const extension = url.split(/[?#]/, 1)[0].split('.').pop()?.toLowerCase()
    const format = extension === 'otf' ? { mime: 'font/otf', css: 'opentype' } : { mime: 'font/ttf', css: 'truetype' }
    return `@font-face{font-family:'${family}';src:url(data:${format.mime};base64,${await loadFontData(url)}) format('${format.css}');}`
  }))
  return svg.replace(/(<svg\b[^>]*>)/, `$1<defs><style>${rules.join('')}</style></defs>`)
}
