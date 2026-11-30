import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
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
import { saveDraftPhoto } from '../../services/draftPhotos'
import type { Overrides, PhotoLayer, PhotoTransform, Rect, TextLayer } from '../../domain/template/types'
import { hasChangesFromDefaults, needsOptionalCustomization } from '../../domain/template/overrides'
import { christmasText, commonText } from '../../config/collectionText'
import { useOnboarding, useOnboardingTarget } from '../onboarding/OnboardingProvider'

const copy = christmasText.editor
const initialText: { text: string; fontId: string; colorId: string; sizePt?: number } = { text: '', fontId: 'thick', colorId: 'blanco' }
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
  const label = id.replace(/-/g, ' ')
  return label.charAt(0).toUpperCase() + label.slice(1)
}

type SphereTab = 'colors' | 'text' | 'photo'
const tabLabels: Record<SphereTab, string> = copy.tabs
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
  { value: 'colors', label: copy.tabs.colors, icon: <ColorRegular /> },
  { value: 'text', label: copy.tabs.text, icon: <TextFontRegular /> },
  { value: 'photo', label: copy.tabs.photo, icon: <ImageRegular /> },
]
const nextTutorialTab = { colors: 'text', text: 'photo', photo: 'finish' } as const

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
  const onboarding = useOnboarding()
  const designTarget = useOnboardingTarget('design')
  const colorsTarget = useOnboardingTarget('colors')
  const textTarget = useOnboardingTarget('text')
  const photoTarget = useOnboardingTarget('photo')
  const [photoError, setPhotoError] = useState('')
  const [pendingDesign, setPendingDesign] = useState<string>()
  const design: DesignEntry = availableChristmasDesigns.find(({ id }) => id === designId) ?? availableChristmasDesigns[0]
  const imported = imports[design.id]
  const overridesRef = useRef(overrides)
  overridesRef.current = overrides
  const setOverrides = (update: (current: Overrides) => Overrides) => onOverridesChange(update(overridesRef.current))
  const [step, setStep] = useState<'design' | 'customize'>('design')
  const [activeTab, setActiveTab] = useState<SphereTab>('colors')
  const [toolbarOpen, setToolbarOpen] = useState(true)
  const [overflowTabs, setOverflowTabs] = useState<SphereTab[]>([])
  const tabRow = useRef<HTMLDivElement>(null)
  const tabElements = useRef(new Map<SphereTab, HTMLButtonElement>())
  const tabWidths = useRef(new Map<SphereTab, number>())
  const designGrid = useRef<HTMLDivElement>(null)
  const tabPanel = useRef<HTMLDivElement>(null)
  const stepHeading = useRef<HTMLHeadingElement>(null)
  const focusStep = useRef(false)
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
    value === 'text' && textNeedsCustomization ? copy.optionalText :
      value === 'photo' && photoNeedsCustomization ? copy.optionalPhoto : undefined
  const photoArea = photoLayer?.area ?? noPhotoArea
  const sphereTabs = useMemo(
    () => allSphereTabs.filter(({ value }) =>
      (value === 'colors' && design.colorControls.length > 0) ||
      (value === 'text' && textLayer) ||
      (value === 'photo' && photoLayer)),
    [design, textLayer, photoLayer],
  )
  useEffect(() => {
    if (!sphereTabs.some(({ value }) => value === activeTab) && sphereTabs[0]) setActiveTab(sphereTabs[0].value)
  }, [sphereTabs, activeTab])

  useEffect(() => {
    const tutorialTab = onboarding.step
    if (step !== 'customize' || (tutorialTab !== 'colors' && tutorialTab !== 'text' && tutorialTab !== 'photo')) return
    if (sphereTabs.some(({ value }) => value === tutorialTab)) setActiveTab(tutorialTab)
    else onboarding.setStep(nextTutorialTab[tutorialTab])
  }, [step, sphereTabs, onboarding.step, onboarding.setStep])

  const selectTab = (tab: SphereTab) => {
    setActiveTab(tab)
    if (onboarding.step === 'colors' || onboarding.step === 'text' || onboarding.step === 'photo') {
      onboarding.setStep(tab)
    }
  }

  useLayoutEffect(() => {
    if (tabPanel.current) tabPanel.current.scrollTop = 0
  }, [step, activeTab])

  useLayoutEffect(() => {
    if (!focusStep.current) return
    focusStep.current = false
    if (step === 'design') designGrid.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus()
    else (tabElements.current.get(activeTab) ?? stepHeading.current)?.focus()
  }, [step, activeTab])

  useLayoutEffect(() => {
    if (step === 'design') return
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
  }, [step, activeTab, sphereTabs, textNeedsCustomization, photoNeedsCustomization])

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
      if (!cancelled) setThumbnailError(error instanceof Error ? error.message : copy.thumbnailError)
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
        setPreviewError(error instanceof Error ? error.message : copy.previewError)
      }
    })
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [imported, overrides, design])

  const [viewportBounds, setViewportBounds] = useState<{ bottom: number; height?: number }>({ bottom: 0 })
  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const update = () => setViewportBounds({
      bottom: Math.max(0, Math.round(document.documentElement.clientHeight - viewport.height - viewport.offsetTop)),
      height: Math.round(viewport.height),
    })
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
      if (!cancelled) setPrintedNotice(error instanceof Error ? error.message : copy.phraseError)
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
      setPhotoError(copy.invalidPhoto)
      return
    }
    if (file.size > 15 * 1024 * 1024) {
      setPhotoError(copy.photoTooLarge)
      return
    }
    if (!file.size) {
      setPhotoError(copy.photoReadError)
      return
    }
    let prepared
    try {
      prepared = await prepareEditPhoto(file)
    } catch (error: unknown) {
      console.error('No se pudo abrir la foto:', error)
      setPhotoError(copy.photoReadError)
      return
    }
    try {
      const photoId = crypto.randomUUID()
      await saveDraftPhoto(photoId, { original: file, previewUrl: prepared.url })
      setOverrides((current) => ({
        ...current,
        [PHOTO_LAYER_ID]: { kind: 'photo', url: prepared.url, photoId, aspect: prepared.aspect, sourceWidth: prepared.originalWidth, transform: initialPhotoTransform },
      }))
    } catch (error: unknown) {
      console.error('No se pudo guardar la foto:', error)
      setPhotoError(copy.photoSaveError)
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
        <div className="sphere-loading"><Spinner label={copy.loading} /></div>
      ) : (
        <>
          <section
            className={`sphere-preview-panel${photo?.kind === 'photo' ? ' has-photo' : ''}${toolbarOpen ? ' toolbar-open' : ' toolbar-closed'}`}
            aria-label={copy.preview}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={(event) => finishPointer(event.pointerId)}
            onPointerCancel={(event) => finishPointer(event.pointerId)}
          >
            {previewError && <p className="form-error" role="alert">{previewError}</p>}
            {previewUrl && (
              <div className="sphere-canvas">
                <img className="sphere-preview" src={previewUrl} alt={copy.previewDesign(design.name)} draggable={false} />
                {photo?.kind === 'photo' && (
                  <div className="sphere-photo-selection" style={photoBoxStyle} aria-label={copy.photoFrame}>
                    {(['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const).map((handle) => (
                      <button
                        key={handle}
                        type="button"
                        className={`sphere-photo-handle sphere-photo-handle--${handle}`}
                        data-photo-handle={handle}
                        aria-label={copy.photoHandle(handle)}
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

          <section className={`sphere-toolbar-sheet${toolbarOpen ? ' is-open' : ' is-closed'}`} style={{ bottom: viewportBounds.bottom, maxHeight: viewportBounds.height }} aria-label={copy.customization}>
            <Button
              className="sphere-sheet-handle"
              appearance="subtle"
              icon={toolbarOpen ? <ChevronDownRegular /> : <ChevronUpRegular />}
              aria-label={toolbarOpen ? copy.collapse : copy.expand}
              onClick={() => {
                if (toolbarOpen) onboarding.dismiss()
                setToolbarOpen((open) => !open)
              }}
            />
            <div className="sphere-step-heading" ref={step === 'design' ? designTarget : activeTab === 'colors' ? colorsTarget : activeTab === 'text' ? textTarget : photoTarget}>
              <h2 ref={stepHeading} tabIndex={-1}>{step === 'design' ? copy.chooseDesign : copy.customizeDesign}</h2>
              {step === 'customize' && (
                <Button appearance="subtle" onClick={() => {
                  setOverflowTabs([])
                  focusStep.current = true
                  setStep('design')
                  if (onboarding.step === 'colors' || onboarding.step === 'text' || onboarding.step === 'photo' || onboarding.step === 'finish') {
                    onboarding.setStep('design')
                  }
                }}>{copy.changeDesign}</Button>
              )}
            </div>
            {step === 'customize' && sphereTabs.length > 0 && <div className="sphere-tabs-row" ref={tabRow}>
              <TabList
                className="sphere-tabs"
                selectedValue={activeTab}
                onTabSelect={(_, data) => {
                  if (data.value === 'colors' || data.value === 'text' || data.value === 'photo') selectTab(data.value)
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
                        ? copy.moreIncomplete
                        : copy.more}
                      title={overflowTabs.some(optionalHint) ? copy.incomplete : undefined}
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
                          onClick={() => selectTab(value)}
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
            </div>}

            <div className="sphere-tab-panel" ref={tabPanel} role={step === 'customize' && sphereTabs.length > 0 ? 'tabpanel' : 'region'} aria-label={step === 'design' ? copy.chooseDesign : sphereTabs.length ? tabLabels[activeTab] : copy.customizeDesign}>
              {step === 'customize' && sphereTabs.length > 0 && optionalHint(activeTab) && (
                <MessageBar intent="warning" role="note" style={{ marginBottom: 12 }}>
                  <MessageBarBody>{optionalHint(activeTab)}.</MessageBarBody>
                </MessageBar>
              )}
              {step === 'design' ? (
                <div ref={designGrid} className="sphere-design-content" role="radiogroup" aria-label={copy.tabs.design}>
                  {thumbnailError && <p className="form-error" role="alert">{thumbnailError}</p>}
                  {availableChristmasDesigns.map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      role="radio"
                      aria-checked={entry.id === design.id}
                      className={`sphere-design-card${entry.id === design.id ? ' is-selected' : ''}`}
                      onClick={() => {
                        if (entry.id !== design.id) {
                          if (hasChangesFromDefaults(overrides, defaultOverrides(design))) {
                            setPendingDesign(entry.id)
                          } else {
                            onDesignChange(entry.id)
                            setTextNotice('')
                            setPhotoError('')
                          }
                        }
                      }}
                    >
                      {thumbnails[entry.id] && <img src={thumbnails[entry.id]} alt="" draggable={false} />}
                      <span>{entry.name}</span>
                    </button>
                  ))}
                </div>
              ) : sphereTabs.length === 0 ? (
                <p>{copy.noCustomization}</p>
              ) : activeTab === 'text' ? (
                <div className="sphere-text-content">
                  <Field
                    label={copy.textLabel}
                    hint={textLayer?.printed ? copy.words(countWords(textState.text), textLayer.printed.maxWords) : `${textLength}/${textLayer?.maxLength ?? 20}`}
                    validationState={(textLayer?.printed ? printedNotice : textNotice) ? 'warning' : 'none'}
                    validationMessage={(textLayer?.printed ? printedNotice : textNotice) || undefined}
                  >
                    {textLayer?.printed ? <Textarea
                      value={textState.text}
                      maxLength={textLayer.maxLength}
                      placeholder={copy.phrasePlaceholder}
                      rows={5}
                      onChange={(_, data) => setText({ text: data.value })}
                    /> : <Input
                      value={textState.text}
                      maxLength={textLayer?.maxLength}
                      placeholder={copy.namePlaceholder}
                      autoComplete="off"
                      enterKeyHint="done"
                      onChange={(_, data) => {
                        if (textLayer && !textFitsMinSize(data.value, textLayer)) {
                          setTextNotice(copy.textTooLong)
                          return
                        }
                        setTextNotice('')
                        setText({ text: data.value })
                      }}
                    />}
                  </Field>
                  {textLayer?.printed && (
                    <Field label={copy.textSize}>
                      <Select value={String(textState.sizePt ?? textLayer.printed.defaultSizePt)} onChange={(_, data) => setText({ sizePt: Number(data.value) })}>
                        {textLayer.printed.sizesPt.map((size) => <option key={size} value={size}>{size} pt</option>)}
                      </Select>
                    </Field>
                  )}
                  <Field label={copy.font}>
                    <Select value={fontSelectValue} onChange={(_, data) => setText({ fontId: data.value })}>
                      {allowedFonts.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                    </Select>
                  </Field>
                  <section className="sphere-palette">
                    <h2>{copy.textColor}</h2>
                    <Toolbar className="sphere-swatch-list" aria-label={copy.textColors} size="small">
                      {(textLayer?.colorOptionIds ?? Object.keys(editorRenderContext.swatches[textLayer?.colorPaletteId ?? ''] ?? {})).map((id) => (
                        <ToolbarButton
                          key={id}
                          className="sphere-swatch-button"
                          aria-pressed={textState.colorId === id}
                          icon={<span aria-hidden="true" className="sphere-swatch-icon" style={{ background: getSwatchColor(textLayer?.colorPaletteId ?? '', id) }} />}
                          onClick={() => setText({ colorId: id })}
                        >
                          {optionLabel(id)}
                        </ToolbarButton>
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
                        <Toolbar className="sphere-swatch-list" aria-label={label} size="small">
                          {(layer.optionIds ?? Object.keys((layer.kind === 'pattern' ? editorRenderContext.patterns : editorRenderContext.swatches)[layer.paletteId] ?? {})).map((id) => (
                            <ToolbarButton
                              key={id}
                              className="sphere-swatch-button"
                              title={optionLabel(id)}
                              aria-pressed={current?.kind === layer.kind && current.optionId === id}
                              icon={<span
                                aria-hidden="true"
                                className="sphere-swatch-icon"
                                style={getSwatchStyle(layer.paletteId, id)}
                              />}
                              onClick={() => setColor(layerId, id, layer.kind)}
                            >
                              {optionLabel(id)}
                            </ToolbarButton>
                          ))}
                        </Toolbar>
                      </section>
                    )
                  })}
                </div>
              ) : (
                <div className="sphere-photo-content">
                  <input
                    ref={fileInput}
                    className="sphere-file-input"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) => {
                      const file = event.currentTarget.files?.[0]
                      event.currentTarget.value = ''
                      void handlePhoto(file)
                    }}
                  />
                  <Toolbar aria-label={copy.photoTools}>
                    <Button appearance="primary" icon={<ImageRegular />} onClick={() => fileInput.current?.click()}>
                      {photo?.kind === 'photo' ? copy.replacePhoto : copy.uploadPhoto}
                    </Button>
                    {photo?.kind === 'photo' && (
                      <>
                        <Button appearance="subtle" icon={<ArrowResetRegular />} onClick={() => updatePhotoTransform(initialPhotoTransform)}>
                          {copy.resetPhoto}
                        </Button>
                        <Button appearance="subtle" icon={<DeleteRegular />} onClick={() => setOverrides((current) => {
                          const { [PHOTO_LAYER_ID]: _photo, ...rest } = current
                          return rest
                        })}>
                          {copy.removePhoto}
                        </Button>
                      </>
                    )}
                  </Toolbar>
                  {photo?.kind === 'photo' && (
                    <div className="sphere-zoom-control">
                      <label htmlFor="sphere-photo-zoom">{copy.zoom(Math.round(photoTransform.scale * 100))}</label>
                      <input
                        id="sphere-photo-zoom"
                        type="range"
                        min={MIN_SCALE}
                        max={MAX_SCALE}
                        step="0.05"
                        value={photoTransform.scale}
                        style={{ '--zoom-progress': `${(photoTransform.scale - MIN_SCALE) / (MAX_SCALE - MIN_SCALE) * 100}%` } as React.CSSProperties}
                        onChange={(event) => updatePhotoTransform({ ...photoTransform, scale: Number(event.currentTarget.value) })}
                      />
                      <p>{copy.photoInstructions}</p>
                    </div>
                  )}
                  {photoDpi !== undefined && (
                    <p className={photoDpi < 150 ? 'sphere-error' : 'sphere-hint'} role={photoDpi < 150 ? 'alert' : undefined}>
                      {photoDpi >= 250
                        ? copy.photoExcellent
                        : photoDpi >= 150
                          ? copy.photoAcceptable
                          : copy.photoPoor}
                    </p>
                  )}
                  <p className="sphere-hint">{copy.photoHint}</p>
                  {photoError && <p className="sphere-error" role="alert">{photoError}</p>}
                </div>
              )}
            </div>
            {step === 'design' && (
              <div className="sphere-step-actions">
                <Button appearance="primary" size="large" onClick={() => {
                  if (sphereTabs[0]) setActiveTab(sphereTabs[0].value)
                  focusStep.current = true
                  setStep('customize')
                  if (onboarding.step === 'design') onboarding.setStep(sphereTabs[0]?.value ?? 'finish')
                }}>
                  {copy.startCustomization} <span aria-hidden="true">→</span>
                </Button>
              </div>
            )}
          </section>
          <Dialog open={pendingDesign !== undefined} onOpenChange={(_, data) => { if (!data.open) setPendingDesign(undefined) }}>
            <DialogSurface>
              <DialogBody>
                <DialogTitle>{copy.changeDesignTitle}</DialogTitle>
                <DialogContent>{copy.changeDesignDescription}</DialogContent>
                <DialogActions>
                  <Button autoFocus onClick={() => setPendingDesign(undefined)}>{commonText.cancel}</Button>
                  <Button appearance="primary" onClick={() => {
                    if (pendingDesign !== undefined) onDesignChange(pendingDesign)
                    setPendingDesign(undefined)
                    setTextNotice('')
                    setPhotoError('')
                  }}>{copy.changeDesignConfirm}</Button>
                </DialogActions>
              </DialogBody>
            </DialogSurface>
          </Dialog>
        </>
      )}
    </main>
  )
}
