export type RasterOptions = { width: number; height: number }

export type Rasterizer = (svg: string, options: RasterOptions) => Promise<Blob>
export type DataUrlFetcher = (url: string) => Promise<string>

const HREF_PATTERN = /href="(https?:\/\/[^"]+)"/g
const decodeAmp = (value: string) => value.replace(/&amp;/g, '&')

export const fetchAsDataUrl: DataUrlFetcher = async (url) => {
  const response = await fetch(url, { mode: 'cors' })
  if (!response.ok) throw new Error(`Image request failed (${response.status}): ${url}`)
  const blob = await response.blob()
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error ?? new Error('Could not read image'))
    reader.readAsDataURL(blob)
  })
}

// Un SVG usado como <img> no puede cargar recursos externos: las fotos deben ir incrustadas.
export async function inlineExternalImages(svg: string, fetcher: DataUrlFetcher = fetchAsDataUrl): Promise<string> {
  const urls = [...new Set([...svg.matchAll(HREF_PATTERN)].map((match) => match[1]))]
  if (!urls.length) return svg

  const resolved = new Map<string, string>()
  await Promise.all(urls.map(async (url) => resolved.set(url, await fetcher(decodeAmp(url)))))
  return svg.replace(HREF_PATTERN, (_, url: string) => `href="${resolved.get(url)}"`)
}

export const rasterizeSvgInBrowser: Rasterizer = async (svg, { width, height }) => {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
  try {
    const image = new Image()
    image.decoding = 'async'
    image.src = url
    await image.decode()

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas 2D context unavailable')
    context.drawImage(image, 0, 0, width, height)

    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not encode preview'))), 'image/png'),
    )
  } finally {
    URL.revokeObjectURL(url)
  }
}
