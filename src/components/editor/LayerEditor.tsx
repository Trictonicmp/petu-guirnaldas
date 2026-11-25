import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  Button,
  Field,
  Input,
  Menu,
  MenuItem,
  MenuList,
  MenuPopover,
  MenuTrigger,
  MessageBar,
  MessageBarBody,
  Select,
  Spinner,
  Tab,
  TabList,
  Textarea,
  Toolbar,
  ToolbarButton,
  tokens,
} from '@fluentui/react-components'
import {
  ArrowResetRegular,
  CheckmarkRegular,
  ChevronDownRegular,
  ChevronUpRegular,
  ColorRegular,
  DeleteRegular,
  GridRegular,
  ImageRegular,
  MoreHorizontalRegular,
  TextFontRegular,
  WarningRegular,
} from '@fluentui/react-icons'
import { availableChristmasDesigns, defaultOverrides, type DesignEntry } from '../../domain/content/designs'
import { textFitsMinSize } from '../../domain/render/compose'
import { countWords } from '../../domain/render/textLayout'
import { photoCoverSize, photoEffectiveDpi } from '../../domain/render/photoFrame'
import { defaultRenderContext } from '../../domain/render/palettes'
import { editorFonts, editorRenderContext, getBanderinPreviewUrl, printedTextIssue, renderBanderinSvg, type DesignImports } from '../../services/banderinPreview'
import { prepareEditPhoto } from '../../services/photoImport'
import type { Overrides, PhotoLayer, PhotoTransform, Rect, TextLayer } from '../../domain/template/types'
import { needsOptionalCustomization } from '../../domain/template/overrides'

const initialText: { text: string; fontId: string; colorId: string; sizePt?: number } = { text: '', fontId: 'guirnaldas', colorId: 'blanco' }
const MIN_SCALE = 1
const MAX_SCALE = 3
const colorLabels: Record<string, string> = {
  'verde-pino': 'Verde pino',
  'verde-heno': 'Verde heno',
  'verde-musgo': 'Verde musgo',
  'verde-pastel': 'Verde pastel',
  'verde-dulce': 'Verde dulce',
  'verde-claro': 'Verde claro',
  rojo: 'Rojo',
  azul: 'Azul',
  blanco: 'Blanco',
  kraft: 'Kraft',
  dorado: 'Dorado',
  plateado: 'Plateado',
  rosa: 'Rosa',
  'rosa-suave': 'Rosa suave',
  'rosa-light': 'Rosa light',
  'rosa-pastel': 'Rosa pastel',
  'rojo-metalico': 'Rojo metálico',
  'verde-metalico': 'Verde metálico',
  'rojo-navidad': 'Rojo Navidad',
  'blanco-natural': 'Blanco natural',
  'blanco-glitter': 'Blanco glitter',
  'rosa-metalico': 'Rosa metálico',
  negro: 'Negro',
  'mascota-rojo-navidad': 'Mascota rojo Navidad',
  'mascota-rosa-pastel': 'Mascota rosa pastel',
  'mascota-verde-musgo': 'Mascota verde musgo',
  'mascota-verde-pino': 'Mascota verde pino',
  'mascota-verde-heno': 'Mascota verde heno',
  'rayas-rojo-navidad': 'Rayas rojo Navidad',
  'rayas-rosa-pastel': 'Rayas rosa pastel',
  'rayas-verde-musgo': 'Rayas verde musgo',
  'rayas-verde-pino': 'Rayas verde pino',
  'rayas-verde-heno': 'Rayas verde heno',
  'rayas-verde-pastel': 'Rayas verde pastel',
  'kraft-rayas-rojo-navidad': 'Rayas rojo Navidad sobre Kraft',
  'kraft-rayas-verde-musgo': 'Rayas verde musgo sobre Kraft',
  'blanco-mascota-rosa': 'Patrón mascota rosa sobre blanco',
  'blanco-mascota-rojo-navidad': 'Patrón mascota rojo Navidad sobre blanco',
  'blanco-mascota-verde-musgo': 'Patrón mascota verde musgo sobre blanco',
}

function optionLabel(id: string) {
  if (colorLabels[id]) return colorLabels[id]
  for (const [prefix, label] of [['mascota-', 'Mascota'], ['rayas-', 'Rayas'], ['liso-', 'Liso']]) {
    if (id.startsWith(prefix)) return `${label} ${(colorLabels[id.slice(prefix.length)] ?? id.slice(prefix.length)).toLowerCase()}`
  }
  return id
}

type SphereTab = 'design' | 'colors' | 'text' | 'photo'
const tabLabels: Record<SphereTab, string> = { design: 'Diseño', colors: 'Colores', text: 'Texto', photo: 'Foto' }
type Point = { x: number; y: number }
type DragState = { pointerId: number; point: Point }
type ResizeState = {
  pointerId: number
  axis: 'x' | 'y' | 'diagonal'
  centerX: number
  centerY: number
  startDistance: number
  startScale: number
}
type SphereTabOption = { value: SphereTab; label: string; icon: React.ReactElement }

const initialPhotoTransform: PhotoTransform = { x: 0, y: 0, scale: 1, rotation: 0 }
const allSphereTabs: SphereTabOption[] = [
  { value: 'design', label: 'Diseño', icon: <GridRegular /> },
  { value: 'colors', label: 'Colores', icon: <ColorRegular /> },
  { value: 'text', label: 'Texto', icon: <TextFontRegular /> },
  { value: 'photo', label: 'Foto', icon: <ImageRegular /> },
]

const noPhotoArea: Rect = { x: 0, y: 0, width: 1, height: 1 }

function clampPhoto(transform: PhotoTransform, aspect: number, area: Rect): PhotoTransform {
  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, transform.scale))
  const size = photoCoverSize(area, aspect)
  const maxX = Math.max(0, (size.width * scale - area.width) / 2)
  const maxY = Math.max(0, (size.height * scale - area.height) / 2)
  return {
    x: Math.min(maxX, Math.max(-maxX, transform.x)),
    y: Math.min(maxY, Math.max(-maxY, transform.y)),
    scale,
    rotation: transform.rotation,
  }
}

function getSwatchColor(paletteId: string, optionId: string) {
  const fill = defaultRenderContext.swatches[paletteId]?.[optionId]
  if (!fill) return defaultRenderContext.patterns[paletteId]?.[optionId]?.previewColor ?? '#888'
  return fill.type === 'solid' ? fill.color : fill.stops[0]?.color ?? '#888'
}

function getSwatchStyle(paletteId: string, optionId: string): React.CSSProperties {
  const pattern = defaultRenderContext.patterns[paletteId]?.[optionId]
  if (pattern?.fill?.type === 'gradient') {
    const stops = pattern.fill.stops.map(({ color, offset }) => `${color} ${offset * 100}%`).join(', ')
    return { background: `linear-gradient(${pattern.fill.angle ?? 0}deg, ${stops})` }
  }
  if ((paletteId === 'mascota-mini' || paletteId === 'patrones-huellita' || paletteId === 'patrones-corazon' || paletteId === 'patrones-huesito-nombre' || paletteId === 'rayas-pecesito') && pattern && !pattern.fill) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${pattern.width} ${pattern.height}">${pattern.tile}</svg>`
    return { backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`, backgroundSize: 'cover' }
  }
  return { background: getSwatchColor(paletteId, optionId) }
}

type LayerEditorProps = {
  imports: DesignImports
  designId: string
  overrides: Overrides
  header?: React.ReactNode
  onDesignChange: (designId: string) => void
  onOverridesChange: (overrides: Overrides) => void
}

export default function LayerEditor({ imports, designId, overrides, header, onDesignChange, onOverridesChange }: LayerEditorProps) {
  const [photoError, setPhotoError] = useState('')
  const design: DesignEntry = availableChristmasDesigns.find(({ id }) => id === designId) ?? availableChristmasDesigns[0]
  const imported = imports[design.id]
  const overridesRef = useRef(overrides)
  overridesRef.current = overrides
  const setOverrides = (update: (current: Overrides) => Overrides) => onOverridesChange(update(overridesRef.current))
  const [activeTab, setActiveTab] = useState<SphereTab>('design')
  const [toolbarOpen, setToolbarOpen] = useState(true)
  const [overflowTabs, setOverflowTabs] = useState<SphereTab[]>([])
  const tabRow = useRef<HTMLDivElement>(null)
  const tabElements = useRef(new Map<SphereTab, HTMLButtonElement>())
  const tabWidths = useRef(new Map<SphereTab, number>())
  const fileInput = useRef<HTMLInputElement>(null)
  const drag = useRef<DragState | undefined>(undefined)
  const resize = useRef<ResizeState | undefined>(undefined)
  const activePointers = useRef(new Map<number, Point>())
  const pinch = useRef<{ distance: number; scale: number } | undefined>(undefined)
  const textLayer = imported?.template.layers.find((layer): layer is TextLayer => layer.kind === 'text')
  const photoLayer = imported?.template.layers.find((layer): layer is PhotoLayer => layer.kind === 'photo')
  const TEXT_LAYER_ID = textLayer?.id ?? ''
  const PHOTO_LAYER_ID = photoLayer?.id ?? ''
  const textNeedsCustomization = needsOptionalCustomization(textLayer, overrides)
  const photoNeedsCustomization = needsOptionalCustomization(photoLayer, overrides)
  const optionalHint = (value: SphereTab) =>
    value === 'text' && textNeedsCustomization ? 'Puedes agregar texto; es opcional' :
      value === 'photo' && photoNeedsCustomization ? 'Puedes agregar una foto; es opcional' : undefined
  const photoArea = photoLayer?.area ?? noPhotoArea
  const sphereTabs = useMemo(
    () => allSphereTabs.filter(({ value }) =>
      value === 'design' ||
      (value === 'colors' && design.colorControls.length > 0) ||
      (value === 'text' && textLayer) ||
      (value === 'photo' && photoLayer)),
    [design, textLayer, photoLayer],
  )
  useEffect(() => {
    if (!sphereTabs.some(({ value }) => value === activeTab)) setActiveTab('design')
  }, [sphereTabs, activeTab])

  useLayoutEffect(() => {
    const row = tabRow.current
    if (!row) return

    const updateOverflow = () => {
      const widths = new Map<SphereTab, number>()
      for (const { value } of sphereTabs) {
        const element = tabElements.current.get(value)
        const measuredWidth = element?.getBoundingClientRect().width ?? 0
        if (measuredWidth > 0) tabWidths.current.set(value, measuredWidth)
        widths.set(value, tabWidths.current.get(value) ?? 0)
      }

      const totalWidth = [...widths.values()].reduce((total, width) => total + width, 0)
      const availableWithoutMenu = Math.max(0, row.clientWidth - 24)
      if (totalWidth <= availableWithoutMenu) {
        setOverflowTabs((current) => current.length ? [] : current)
        return
      }

      const availableWidth = Math.max(0, availableWithoutMenu - 44)
      const prioritizedTabs = [activeTab, ...sphereTabs.map(({ value }) => value).filter((value) => value !== activeTab)]
      const visibleTabs = new Set<SphereTab>()
      let usedWidth = 0
      for (const value of prioritizedTabs) {
        const width = widths.get(value) ?? 0
        if (width > 0 && usedWidth + width <= availableWidth) {
          visibleTabs.add(value)
          usedWidth += width
        }
      }
      const nextOverflow = sphereTabs.map(({ value }) => value).filter((value) => !visibleTabs.has(value))
      setOverflowTabs((current) =>
        current.length === nextOverflow.length && current.every((value, index) => value === nextOverflow[index])
          ? current
          : nextOverflow,
      )
    }

    const observer = new ResizeObserver(updateOverflow)
    observer.observe(row)
    for (const element of tabElements.current.values()) observer.observe(element)
    updateOverflow()
    return () => observer.disconnect()
  }, [activeTab, sphereTabs, textNeedsCustomization, photoNeedsCustomization])

  const [thumbnails, setThumbnails] = useState<Record<string, string>>({})
  const [thumbnailError, setThumbnailError] = useState('')
  useEffect(() => {
    let cancelled = false
    void Promise.all(availableChristmasDesigns.map(async (entry) => {
      const source = imports[entry.id]
      return source ? [entry.id, await getBanderinPreviewUrl(entry.id, source, defaultOverrides(entry))] as const : undefined
    })).then((entries) => {
      if (!cancelled) {
        setThumbnails(Object.fromEntries(entries.filter((entry) => entry !== undefined)))
        setThumbnailError('')
      }
    }).catch((error: unknown) => {
      if (!cancelled) setThumbnailError(error instanceof Error ? error.message : 'No se pudieron generar las miniaturas.')
    })
    return () => { cancelled = true }
  }, [imports])

  const [previewUrl, setPreviewUrl] = useState('')
  const [previewError, setPreviewError] = useState('')
  useEffect(() => {
    if (!imported) return
    let cancelled = false
    let url = ''
    void renderBanderinSvg(imported, overrides, design.id).then((svg) => {
      if (cancelled) return
      url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
      setPreviewUrl(url)
      setPreviewError('')
    }).catch((error: unknown) => {
      if (!cancelled) {
        setPreviewUrl('')
        setPreviewError(error instanceof Error ? error.message : 'No se pudo generar la vista previa.')
      }
    })
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [imported, overrides, design])

  const [keyboardInset, setKeyboardInset] = useState(0)
  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const update = () => setKeyboardInset(Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop)))
    update()
    viewport.addEventListener('resize', update)
    viewport.addEventListener('scroll', update)
    return () => {
      viewport.removeEventListener('resize', update)
      viewport.removeEventListener('scroll', update)
    }
  }, [])

  const textOverride = overrides[TEXT_LAYER_ID]
  const initialDesignText = design.textDefaults
    ? { ...initialText, text: design.textDefaults.text ?? '', fontId: design.textDefaults.fontId, colorId: design.textDefaults.colorId, sizePt: design.textDefaults.sizePt }
    : initialText
  const textState = textOverride?.kind === 'text' ? textOverride : initialDesignText
  const setText = (patch: Partial<typeof initialText>) => {
    setOverrides((current) => {
      const existing = current[TEXT_LAYER_ID]
      const base = existing?.kind === 'text' ? existing : initialDesignText
      return { ...current, [TEXT_LAYER_ID]: { kind: 'text', ...base, ...patch } }
    })
  }
  const textLength = [...textState.text].length
  const [textNotice, setTextNotice] = useState('')
  const [printedNotice, setPrintedNotice] = useState('')
  useEffect(() => {
    if (!imported || !textLayer?.printed) {
      setPrintedNotice('')
      return
    }
    let cancelled = false
    void printedTextIssue(imported, overrides).then((issue) => {
      if (!cancelled) setPrintedNotice(issue ?? '')
    }).catch((error: unknown) => {
      if (!cancelled) setPrintedNotice(error instanceof Error ? error.message : 'No se pudo comprobar la frase.')
    })
    return () => { cancelled = true }
  }, [imported, overrides, textLayer])
  const allowedFonts = editorFonts.filter(({ id }) => !textLayer || textLayer.fontIds.includes(id))
  const fontSelectValue = allowedFonts.some(({ id }) => id === textState.fontId) ? textState.fontId : allowedFonts[0]?.id ?? ''
  const photo = overrides[PHOTO_LAYER_ID]
  const photoTransform = photo?.kind === 'photo' ? photo.transform : initialPhotoTransform

  const photoAspect = photo?.kind === 'photo' ? photo.aspect ?? 1 : 1
  const photoSize = photoCoverSize(photoArea, photoAspect)
  const photoDpi = photo?.kind === 'photo' && photo.sourceWidth
    ? photoEffectiveDpi(photo.sourceWidth, photoSize.width, photoTransform.scale, design.unitsPerMm)
    : undefined

  const updatePhotoTransform = (next: PhotoTransform) => {
    setOverrides((current) => {
      const currentPhoto = current[PHOTO_LAYER_ID]
      if (currentPhoto?.kind !== 'photo') return current
      return { ...current, [PHOTO_LAYER_ID]: { ...currentPhoto, transform: clampPhoto(next, currentPhoto.aspect ?? 1, photoArea) } }
    })
  }

  const setColor = (layerId: string, optionId: string, kind: 'color' | 'pattern') => {
    setOverrides((current) => ({ ...current, [layerId]: { kind, optionId } }))
  }

  const handlePhoto = async (file?: File) => {
    setPhotoError('')
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setPhotoError('Elige una imagen JPG, PNG o WebP.')
      return
    }
    try {
      const prepared = await prepareEditPhoto(file)
      setOverrides((current) => ({
        ...current,
        [PHOTO_LAYER_ID]: { kind: 'photo', url: prepared.url, aspect: prepared.aspect, sourceWidth: prepared.originalWidth, transform: initialPhotoTransform },
      }))
    } catch {
      setPhotoError('No se pudo leer la foto. Prueba con un JPG o PNG.')
    }
  }

  const getSvgPoint = (event: React.PointerEvent<HTMLElement>): Point | undefined => {
    const image = event.currentTarget.querySelector('img')
    if (!image || !imported) return undefined
    const rect = image.getBoundingClientRect()
    const [, , width, height] = imported.template.viewBox.split(/\s+/).map(Number)
    if (!rect.width || !rect.height || !width || !height) return undefined
    return {
      x: ((event.clientX - rect.left) / rect.width) * width,
      y: ((event.clientY - rect.top) / rect.height) * height,
    }
  }

  const handlePointerDown = (event: React.PointerEvent<HTMLElement>) => {
    if (photo?.kind !== 'photo' || event.button !== 0) return
    const point = getSvgPoint(event)
    if (!point) return

    const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-photo-handle]') : null
    if (target) {
      const handle = target.dataset.photoHandle ?? ''
      const axis = handle === 'e' || handle === 'w' ? 'x' : handle === 'n' || handle === 's' ? 'y' : 'diagonal'
      const centerX = photoArea.x + photoArea.width / 2 + photoTransform.x
      const centerY = photoArea.y + photoArea.height / 2 + photoTransform.y
      const dx = point.x - centerX
      const dy = point.y - centerY
      const startDistance = axis === 'x' ? Math.abs(dx) : axis === 'y' ? Math.abs(dy) : Math.hypot(dx, dy)
      if (!startDistance) return
      event.currentTarget.setPointerCapture(event.pointerId)
      resize.current = { pointerId: event.pointerId, axis, centerX, centerY, startDistance, startScale: photoTransform.scale }
      event.preventDefault()
      return
    }

    const centerX = photoArea.x + photoArea.width / 2
    const centerY = photoArea.y + photoArea.height / 2
    const radius = photoArea.width / 2
    if ((point.x - centerX) ** 2 + (point.y - centerY) ** 2 > radius ** 2) return
    event.currentTarget.setPointerCapture(event.pointerId)
    activePointers.current.set(event.pointerId, point)
    if (activePointers.current.size >= 2) {
      const [first, second] = [...activePointers.current.values()]
      pinch.current = { distance: Math.hypot(second.x - first.x, second.y - first.y), scale: photoTransform.scale }
      drag.current = undefined
    } else {
      drag.current = { pointerId: event.pointerId, point }
    }
    event.preventDefault()
  }

  const handlePointerMove = (event: React.PointerEvent<HTMLElement>) => {
    const point = getSvgPoint(event)
    if (!point) return
    if (resize.current?.pointerId === event.pointerId) {
      const operation = resize.current
      const dx = point.x - operation.centerX
      const dy = point.y - operation.centerY
      const distance = operation.axis === 'x' ? Math.abs(dx) : operation.axis === 'y' ? Math.abs(dy) : Math.hypot(dx, dy)
      updatePhotoTransform({ ...photoTransform, scale: operation.startScale * distance / operation.startDistance })
      return
    }
    if (!activePointers.current.has(event.pointerId)) return
    activePointers.current.set(event.pointerId, point)
    if (pinch.current && activePointers.current.size >= 2) {
      const [first, second] = [...activePointers.current.values()]
      const distance = Math.hypot(second.x - first.x, second.y - first.y)
      if (pinch.current.distance > 0) {
        updatePhotoTransform({ ...photoTransform, scale: pinch.current.scale * distance / pinch.current.distance })
      }
      return
    }
    if (drag.current?.pointerId !== event.pointerId) return
    updatePhotoTransform({
      ...photoTransform,
      x: photoTransform.x + point.x - drag.current.point.x,
      y: photoTransform.y + point.y - drag.current.point.y,
    })
    drag.current = { pointerId: event.pointerId, point }
  }

  const finishPointer = (pointerId: number) => {
    if (resize.current?.pointerId === pointerId) resize.current = undefined
    activePointers.current.delete(pointerId)
    pinch.current = undefined
    drag.current = undefined
    const remaining = [...activePointers.current.entries()][0]
    if (remaining) drag.current = { pointerId: remaining[0], point: remaining[1] }
  }

  const viewBox = imported?.template.viewBox.split(/\s+/).map(Number) ?? [0, 0, 1, 1]
  const photoBoxStyle: React.CSSProperties = {
    left: `${(photoArea.x + photoArea.width / 2 + photoTransform.x - photoSize.width * photoTransform.scale / 2) / viewBox[2] * 100}%`,
    top: `${(photoArea.y + photoArea.height / 2 + photoTransform.y - photoSize.height * photoTransform.scale / 2) / viewBox[3] * 100}%`,
    width: `${photoSize.width * photoTransform.scale / viewBox[2] * 100}%`,
    height: `${photoSize.height * photoTransform.scale / viewBox[3] * 100}%`,
  }

  return (
    <main className="sphere-editor">
      {header}

      {!imported ? (
        <div className="sphere-loading"><Spinner label="Cargando plantilla..." /></div>
      ) : (
        <>
          <section
            className={`sphere-preview-panel${photo?.kind === 'photo' ? ' has-photo' : ''}${toolbarOpen ? ' toolbar-open' : ' toolbar-closed'}`}
            aria-label="Vista previa del banderín"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={(event) => finishPointer(event.pointerId)}
            onPointerCancel={(event) => finishPointer(event.pointerId)}
          >
            {previewError && <p className="form-error" role="alert">{previewError}</p>}
            {previewUrl && (
              <div className="sphere-canvas">
                <img className="sphere-preview" src={previewUrl} alt={`Vista previa de ${design.name}`} draggable={false} />
                {photo?.kind === 'photo' && (
                  <div className="sphere-photo-selection" style={photoBoxStyle} aria-label="Encuadre de la foto">
                    {(['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const).map((handle) => (
                      <button
                        key={handle}
                        type="button"
                        className={`sphere-photo-handle sphere-photo-handle--${handle}`}
                        data-photo-handle={handle}
                        aria-label={`Cambiar tamaño de foto, tirador ${handle}`}
                        onKeyDown={(event) => {
                          if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
                          event.preventDefault()
                          updatePhotoTransform({ ...photoTransform, scale: photoTransform.scale + (event.key === 'ArrowUp' ? 0.1 : -0.1) })
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          <section className={`sphere-toolbar-sheet${toolbarOpen ? ' is-open' : ' is-closed'}`} style={{ bottom: keyboardInset }} aria-label="Personalización">
            <Button
              className="sphere-sheet-handle"
              appearance="subtle"
              icon={toolbarOpen ? <ChevronDownRegular /> : <ChevronUpRegular />}
              aria-label={toolbarOpen ? 'Contraer personalización' : 'Expandir personalización'}
              onClick={() => setToolbarOpen((open) => !open)}
            />
            <div className="sphere-tabs-row" ref={tabRow}>
              <TabList
                className="sphere-tabs"
                selectedValue={activeTab}
                onTabSelect={(_, data) => {
                  if (data.value === 'design' || data.value === 'colors' || data.value === 'text' || data.value === 'photo') setActiveTab(data.value)
                }}
              >
                {sphereTabs.map(({ value, label, icon }) => (
                  <Tab
                    key={value}
                    ref={(element) => {
                      if (element) tabElements.current.set(value, element)
                      else tabElements.current.delete(value)
                    }}
                    value={value}
                    icon={icon}
                    aria-label={optionalHint(value) ? `${label}. ${optionalHint(value)}` : label}
                    title={optionalHint(value)}
                    style={{ display: overflowTabs.includes(value) ? 'none' : undefined }}
                  >
                    {label}
                    {optionalHint(value) && (
                      <WarningRegular aria-hidden="true" style={{ color: tokens.colorPaletteDarkOrangeForeground1, marginInlineStart: 4, verticalAlign: 'middle' }} />
                    )}
                  </Tab>
                ))}
              </TabList>
              {overflowTabs.length > 0 && (
                <Menu>
                  <MenuTrigger>
                    <Button
                      className="sphere-tab-overflow"
                      appearance="subtle"
                      icon={<MoreHorizontalRegular />}
                      aria-label={overflowTabs.some(optionalHint)
                        ? 'Más opciones de personalización; hay opciones opcionales sin completar'
                        : 'Más opciones de personalización'}
                      title={overflowTabs.some(optionalHint) ? 'Hay opciones opcionales sin completar' : undefined}
                    >
                      {overflowTabs.some(optionalHint) && (
                        <WarningRegular aria-hidden="true" style={{ color: tokens.colorPaletteDarkOrangeForeground1 }} />
                      )}
                    </Button>
                  </MenuTrigger>
                  <MenuPopover>
                    <MenuList>
                      {sphereTabs.filter(({ value }) => overflowTabs.includes(value)).map(({ value, label }) => (
                        <MenuItem
                          key={value}
                          icon={activeTab === value ? <CheckmarkRegular /> : undefined}
                          aria-label={optionalHint(value) ? `${label}. ${optionalHint(value)}` : label}
                          title={optionalHint(value)}
                          onClick={() => setActiveTab(value)}
                        >
                          {label}
                          {optionalHint(value) && (
                            <WarningRegular aria-hidden="true" style={{ color: tokens.colorPaletteDarkOrangeForeground1, marginInlineStart: 4, verticalAlign: 'middle' }} />
                          )}
                        </MenuItem>
                      ))}
                    </MenuList>
                  </MenuPopover>
                </Menu>
              )}
            </div>

            <div className="sphere-tab-panel" role="tabpanel" aria-label={tabLabels[activeTab]}>
              {optionalHint(activeTab) && (
                <MessageBar intent="warning" role="note" style={{ marginBottom: 12 }}>
                  <MessageBarBody>{optionalHint(activeTab)}.</MessageBarBody>
                </MessageBar>
              )}
              {activeTab === 'text' ? (
                <div className="sphere-text-content">
                  <Field
                    label="Texto del banderín"
                    hint={textLayer?.printed ? `${countWords(textState.text)}/${textLayer.printed.maxWords} palabras` : `${textLength}/${textLayer?.maxLength ?? 20}`}
                    validationState={(textLayer?.printed ? printedNotice : textNotice) ? 'warning' : 'none'}
                    validationMessage={(textLayer?.printed ? printedNotice : textNotice) || undefined}
                  >
                    {textLayer?.printed ? <Textarea
                      value={textState.text}
                      maxLength={textLayer.maxLength}
                      placeholder="Escribe una frase"
                      rows={5}
                      onChange={(_, data) => setText({ text: data.value })}
                    /> : <Input
                      value={textState.text}
                      maxLength={textLayer?.maxLength}
                      placeholder="Escribe un nombre"
                      autoComplete="off"
                      enterKeyHint="done"
                      onChange={(_, data) => {
                        if (textLayer && !textFitsMinSize(data.value, textLayer)) {
                          setTextNotice('El texto es demasiado largo para este diseño.')
                          return
                        }
                        setTextNotice('')
                        setText({ text: data.value })
                      }}
                    />}
                  </Field>
                  {textLayer?.printed && (
                    <Field label="Tamaño de letra">
                      <Select value={String(textState.sizePt ?? textLayer.printed.defaultSizePt)} onChange={(_, data) => setText({ sizePt: Number(data.value) })}>
                        {textLayer.printed.sizesPt.map((size) => <option key={size} value={size}>{size} pt</option>)}
                      </Select>
                    </Field>
                  )}
                  <Field label="Fuente">
                    <Select value={fontSelectValue} onChange={(_, data) => setText({ fontId: data.value })}>
                      {allowedFonts.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                    </Select>
                  </Field>
                  <section className="sphere-palette">
                    <h2>Color del texto</h2>
                    <Toolbar aria-label="Colores del texto" size="small">
                      {(textLayer?.colorOptionIds ?? Object.keys(editorRenderContext.swatches[textLayer?.colorPaletteId ?? ''] ?? {})).map((id) => (
                        <ToolbarButton
                          key={id}
                          aria-label={colorLabels[id] ?? id}
                          aria-pressed={textState.colorId === id}
                          icon={<span className="sphere-swatch-icon" style={{ background: getSwatchColor(textLayer?.colorPaletteId ?? '', id) }} />}
                          onClick={() => setText({ colorId: id })}
                        />
                      ))}
                    </Toolbar>
                  </section>
                </div>
              ) : activeTab === 'colors' ? (
                <div className="sphere-color-content">
                  {design.colorControls.map(({ layerId, label }) => {
                    const layer = imported.template.layers.find((candidate) => candidate.id === layerId)
                    if (layer?.kind !== 'color' && layer?.kind !== 'pattern') return null
                    const current = overrides[layerId]
                    return (
                      <section className="sphere-palette" key={layerId}>
                        <h2>{label}</h2>
                        <Toolbar aria-label={label} size="small">
                          {(layer.optionIds ?? Object.keys((layer.kind === 'pattern' ? editorRenderContext.patterns : editorRenderContext.swatches)[layer.paletteId] ?? {})).map((id) => (
                            <ToolbarButton
                              key={id}
                              aria-label={optionLabel(id)}
                              title={optionLabel(id)}
                              aria-pressed={current?.kind === layer.kind && current.optionId === id}
                              icon={<span
                                className="sphere-swatch-icon"
                                style={getSwatchStyle(layer.paletteId, id)}
                              />}
                              onClick={() => setColor(layerId, id, layer.kind)}
                            />
                          ))}
                        </Toolbar>
                      </section>
                    )
                  })}
                </div>
              ) : activeTab === 'design' ? (
                <div className="sphere-design-content" role="radiogroup" aria-label="Diseño">
                  {thumbnailError && <p className="form-error" role="alert">{thumbnailError}</p>}
                  {availableChristmasDesigns.map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      role="radio"
                      aria-checked={entry.id === design.id}
                      className={`sphere-design-card${entry.id === design.id ? ' is-selected' : ''}`}
                      onClick={() => {
                        onDesignChange(entry.id)
                        setTextNotice('')
                        setPhotoError('')
                      }}
                    >
                      {thumbnails[entry.id] && <img src={thumbnails[entry.id]} alt="" draggable={false} />}
                      <span>{entry.name}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="sphere-photo-content">
                  <input
                    ref={fileInput}
                    className="sphere-file-input"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) => void handlePhoto(event.currentTarget.files?.[0])}
                  />
                  <Toolbar aria-label="Herramientas de foto">
                    <Button appearance="primary" icon={<ImageRegular />} onClick={() => fileInput.current?.click()}>
                      {photo?.kind === 'photo' ? 'Reemplazar foto' : 'Subir foto'}
                    </Button>
                    {photo?.kind === 'photo' && (
                      <>
                        <Button appearance="subtle" icon={<ArrowResetRegular />} onClick={() => updatePhotoTransform(initialPhotoTransform)}>
                          Restablecer encuadre
                        </Button>
                        <Button appearance="subtle" icon={<DeleteRegular />} onClick={() => setOverrides((current) => {
                          const { [PHOTO_LAYER_ID]: _photo, ...rest } = current
                          return rest
                        })}>
                          Quitar foto
                        </Button>
                      </>
                    )}
                  </Toolbar>
                  {photo?.kind === 'photo' && (
                    <div className="sphere-zoom-control">
                      <label htmlFor="sphere-photo-zoom">Acercar foto: {Math.round(photoTransform.scale * 100)}%</label>
                      <input
                        id="sphere-photo-zoom"
                        type="range"
                        min={MIN_SCALE}
                        max={MAX_SCALE}
                        step="0.05"
                        value={photoTransform.scale}
                        onChange={(event) => updatePhotoTransform({ ...photoTransform, scale: Number(event.currentTarget.value) })}
                      />
                      <p>Arrastra la foto para moverla y usa los tiradores del marco para ajustar su tamaño.</p>
                    </div>
                  )}
                  {photoDpi !== undefined && (
                    <p className={photoDpi < 150 ? 'sphere-error' : 'sphere-hint'} role={photoDpi < 150 ? 'alert' : undefined}>
                      {photoDpi >= 250
                        ? 'Calidad de impresión excelente.'
                        : photoDpi >= 150
                          ? 'Calidad aceptable. Una foto de mayor resolución se verá más nítida.'
                          : 'La foto tiene poca resolución para este tamaño y podría verse borrosa al imprimir.'}
                    </p>
                  )}
                  <p className="sphere-hint">JPG, PNG o WebP. La foto se recorta según la forma del diseño.</p>
                  {photoError && <p className="sphere-error" role="alert">{photoError}</p>}
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </main>
  )
}
