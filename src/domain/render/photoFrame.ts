import type { Rect } from '../template/types'

/** TamaÃ±o de la foto a escala 1: cubre el Ã¡rea sin recortar la relaciÃ³n de aspecto de la imagen. */
export function photoCoverSize(area: Rect, aspect = 1): { width: number; height: number } {
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 1
  const areaAspect = area.width / area.height
  return safeAspect >= areaAspect
    ? { width: area.height * safeAspect, height: area.height }
    : { width: area.width, height: area.width / safeAspect }
}

/** Resolución efectiva (ppp) de la foto impresa; unitsPerMm son unidades del viewBox por milímetro. */
export function photoEffectiveDpi(sourceWidthPx: number, coverWidthUnits: number, scale: number, unitsPerMm: number): number {
  const widthMm = (coverWidthUnits * scale) / unitsPerMm
  return widthMm > 0 ? sourceWidthPx / (widthMm / 25.4) : 0
}
