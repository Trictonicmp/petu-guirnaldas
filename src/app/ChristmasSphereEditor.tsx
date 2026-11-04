import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import {
  Button,
  Field,
  Input,
  Menu,
  MenuItem,
  MenuList,
  MenuPopover,
  MenuTrigger,
  Select,
  Spinner,
  Tab,
  TabList,
  Toolbar,
  ToolbarButton,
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
} from '@fluentui/react-icons'
import { christmasSpherePhotoArea, importChristmasSphere } from '../domain/content/christmasSphere'
import { composeSvg, textFitsMinSize } from '../domain/render/compose'
import { photoCoverSize, photoEffectiveDpi } from '../domain/render/photoFrame'
import { embedFonts, type EmbeddedFont } from '../services/fontEmbed'
import { prepareEditPhoto } from '../services/photoImport'
import { defaultRenderContext } from '../domain/render/palettes'
import type { CorelImport } from '../domain/content/corel'
import type { Overrides, PhotoTransform, TextLayer } from '../domain/template/types'

const EDITING_SVG = '/assets/christmas/esferas navidad petu.svg'
const PHOTO_LAYER_ID = 'photo-foto'
const TEXT_LAYER_ID = 'text-nombre'
const sphereFonts = [
  { id: 'guirnaldas', label: 'Guirnaldas', family: 'Guirnaldas Font', url: '/assets/fonts/Guirnaldas-font.ttf' },
  { id: 'badger', label: 'Badger Script', family: 'Badger Script', url: '/assets/fonts/badger-script.ttf' },
]
const sphereRenderContext = {
  ...defaultRenderContext,
  fonts: Object.fromEntries(sphereFonts.map(({ id, family }) => [id, family])),
}
const embeddedFonts: EmbeddedFont[] = sphereFonts.map(({ family, url }) => ({ family, url }))
const textColors = [
  { id: 'blanco', label: 'Blanco' },
  { id: 'negro', label: 'Negro' },
  { id: 'dorado', label: 'Dorado' },
  { id: 'plateado', label: 'Plateado' },
]
const initialText: { text: string; fontId: string; colorId: string } = { text: '', fontId: 'guirnaldas', colorId: 'blanco' }
const MIN_SCALE = 1
const MAX_SCALE = 3
const SPHERE_UNITS_PER_MM = 1282.38 / 84.7531
const colors = {
  papeles: [
    { id: 'verde-pino', label: 'Verde pino' },
    { id: 'verde-claro', label: 'Verde claro' },
    { id: 'rojo', label: 'Rojo' },
    { id: 'azul', label: 'Azul' },
    { id: 'blanco', label: 'Blanco' },
    { id: 'kraft', label: 'Kraft' },
  ],
  metalicos: [
    { id: 'dorado', label: 'Dorado' },
    { id: 'plateado', label: 'Plateado' },
    { id: 'rosa', label: 'Rosa' },
    { id: 'rojo-metalico', label: 'Rojo metálico' },
  ],
}

type SphereTab = 'colors' | 'text' | 'photo'
const tabLabels: Record<SphereTab, string> = { colors: 'Colores', text: 'Texto', photo: 'Foto' }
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
const initialOverrides: Overrides = {
  'color-verde': { kind: 'color', optionId: 'verde-claro' },
  'color-mono': { kind: 'color', optionId: 'rojo-metalico' },
}
const allSphereTabs: SphereTabOption[] = [
  { value: 'colors', label: 'Colores', icon: <ColorRegular /> },
  { value: 'text', label: 'Texto', icon: <TextFontRegular /> },
  { value: 'photo', label: 'Foto', icon: <ImageRegular /> },
]

function clampPhoto(transform: PhotoTransform, aspect: number): PhotoTransform {
  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, transform.scale))
  const size = photoCoverSize(christmasSpherePhotoArea, aspect)
  const maxX = Math.max(0, (size.width * scale - christmasSpherePhotoArea.width) / 2)
  const maxY = Math.max(0, (size.height * scale - christmasSpherePhotoArea.height) / 2)
  return {
    x: Math.min(maxX, Math.max(-maxX, transform.x)),
    y: Math.min(maxY, Math.max(-maxY, transform.y)),
    scale,
    rotation: transform.rotation,
  }
}

function getSwatchColor(paletteId: string, optionId: string) {
  const fill = defaultRenderContext.swatches[paletteId]?.[optionId]
  if (!fill) return '#888'
  return fill.type === 'solid' ? fill.color : fill.stops[0]?.color ?? '#888'
}

export default function ChristmasSphereEditor() {
  const [imported, setImported] = useState<CorelImport>()
  const [loadError, setLoadError] = useState('')
  const [photoError, setPhotoError] = useState('')
  const [overrides, setOverrides] = useState<Overrides>(initialOverrides)
  const [activeTab, setActiveTab] = useState<SphereTab>('colors')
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
  const sphereTabs = useMemo(
    () => allSphereTabs.filter(({ value }) => value !== 'text' || imported?.template.layers.some((layer) => layer.id === TEXT_LAYER_ID)),
    [imported],
  )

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
  }, [activeTab, imported])

  useEffect(() => {
    const controller = new AbortController()
    void fetch(EDITING_SVG, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`No se pudo cargar la plantilla (${response.status}).`)
        const result = importChristmasSphere(await response.text())
        if (result.issues.length) throw new Error(result.issues.map(({ message }) => message).join(' '))
        setImported(result)
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setLoadError(error instanceof Error ? error.message : 'No se pudo cargar la plantilla.')
      })
    return () => controller.abort()
  }, [])

  const composed = useMemo(
    () => imported ? composeSvg(imported.template, imported.assets, overrides, sphereRenderContext, 'sphere') : '',
    [imported, overrides],
  )
  const [previewUrl, setPreviewUrl] = useState('')
  useEffect(() => {
    if (!composed) {
      setPreviewUrl('')
      return
    }
    let cancelled = false
    let url = ''
    void embedFonts(composed, embeddedFonts)
      .catch(() => composed)
      .then((svg) => {
        if (cancelled) return
        url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
        setPreviewUrl(url)
      })
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [composed])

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

  const textLayer = imported?.template.layers.find((layer): layer is TextLayer => layer.id === TEXT_LAYER_ID)
  const textOverride = overrides[TEXT_LAYER_ID]
  const textState = textOverride?.kind === 'text' ? textOverride : initialText
  const setText = (patch: Partial<typeof initialText>) => {
    setOverrides((current) => {
      const existing = current[TEXT_LAYER_ID]
      const base = existing?.kind === 'text' ? existing : initialText
      return { ...current, [TEXT_LAYER_ID]: { kind: 'text', ...base, ...patch } }
    })
  }
  const textLength = [...textState.text].length
  const [textNotice, setTextNotice] = useState('')
  const allowedFonts = sphereFonts.filter(({ id }) => !textLayer || textLayer.fontIds.includes(id))
  const fontSelectValue = allowedFonts.some(({ id }) => id === textState.fontId) ? textState.fontId : allowedFonts[0]?.id ?? ''
  const photo = overrides[PHOTO_LAYER_ID]
  const photoTransform = photo?.kind === 'photo' ? photo.transform : initialPhotoTransform

  const photoAspect = photo?.kind === 'photo' ? photo.aspect ?? 1 : 1
  const photoSize = photoCoverSize(christmasSpherePhotoArea, photoAspect)
  const photoDpi = photo?.kind === 'photo' && photo.sourceWidth
    ? photoEffectiveDpi(photo.sourceWidth, photoSize.width, photoTransform.scale, SPHERE_UNITS_PER_MM)
    : undefined

  const updatePhotoTransform = (next: PhotoTransform) => {
    setOverrides((current) => {
      const currentPhoto = current[PHOTO_LAYER_ID]
      if (currentPhoto?.kind !== 'photo') return current
      return { ...current, [PHOTO_LAYER_ID]: { ...currentPhoto, transform: clampPhoto(next, currentPhoto.aspect ?? 1) } }
    })
  }

  const setColor = (layerId: string, optionId: string) => {
    setOverrides((current) => ({ ...current, [layerId]: { kind: 'color', optionId } }))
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
      const centerX = christmasSpherePhotoArea.x + christmasSpherePhotoArea.width / 2 + photoTransform.x
      const centerY = christmasSpherePhotoArea.y + christmasSpherePhotoArea.height / 2 + photoTransform.y
      const dx = point.x - centerX
      const dy = point.y - centerY
      const startDistance = axis === 'x' ? Math.abs(dx) : axis === 'y' ? Math.abs(dy) : Math.hypot(dx, dy)
      if (!startDistance) return
      event.currentTarget.setPointerCapture(event.pointerId)
      resize.current = { pointerId: event.pointerId, axis, centerX, centerY, startDistance, startScale: photoTransform.scale }
      event.preventDefault()
      return
    }

    const centerX = christmasSpherePhotoArea.x + christmasSpherePhotoArea.width / 2
    const centerY = christmasSpherePhotoArea.y + christmasSpherePhotoArea.height / 2
    const radius = christmasSpherePhotoArea.width / 2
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
    left: `${(christmasSpherePhotoArea.x + christmasSpherePhotoArea.width / 2 + photoTransform.x - photoSize.width * photoTransform.scale / 2) / viewBox[2] * 100}%`,
    top: `${(christmasSpherePhotoArea.y + christmasSpherePhotoArea.height / 2 + photoTransform.y - photoSize.height * photoTransform.scale / 2) / viewBox[3] * 100}%`,
    width: `${photoSize.width * photoTransform.scale / viewBox[2] * 100}%`,
    height: `${photoSize.height * photoTransform.scale / viewBox[3] * 100}%`,
  }

  return (
    <main className="sphere-editor">
      <header className="sphere-editor-header">
        <Link to="/" className="sphere-back-link">← Volver al configurador</Link>
        <div>
          <p className="eyebrow">PRUEBA DEL CONFIGURADOR POR CAPAS</p>
          <h1>Esfera navideña</h1>
        </div>
        <Button appearance="subtle" aria-label="Ayuda">?</Button>
      </header>

      {loadError ? (
        <p className="sphere-error" role="alert">{loadError}</p>
      ) : !imported ? (
        <div className="sphere-loading"><Spinner label="Cargando plantilla..." /></div>
      ) : (
        <>
          <section
            className={`sphere-preview-panel${photo?.kind === 'photo' ? ' has-photo' : ''}${toolbarOpen ? ' toolbar-open' : ' toolbar-closed'}`}
            aria-label="Vista previa de la esfera"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={(event) => finishPointer(event.pointerId)}
            onPointerCancel={(event) => finishPointer(event.pointerId)}
          >
            {previewUrl && (
              <div className="sphere-canvas">
                <img className="sphere-preview" src={previewUrl} alt="Vista previa de la esfera navideña personalizada" draggable={false} />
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
                  if (data.value === 'colors' || data.value === 'text' || data.value === 'photo') setActiveTab(data.value)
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
                    style={{ display: overflowTabs.includes(value) ? 'none' : undefined }}
                  >
                    {label}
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
                      aria-label="Más opciones de personalización"
                    />
                  </MenuTrigger>
                  <MenuPopover>
                    <MenuList>
                      {sphereTabs.filter(({ value }) => overflowTabs.includes(value)).map(({ value, label }) => (
                        <MenuItem
                          key={value}
                          icon={activeTab === value ? <CheckmarkRegular /> : undefined}
                          onClick={() => setActiveTab(value)}
                        >
                          {label}
                        </MenuItem>
                      ))}
                    </MenuList>
                  </MenuPopover>
                </Menu>
              )}
            </div>

            <div className="sphere-tab-panel" role="tabpanel" aria-label={tabLabels[activeTab]}>
              {activeTab === 'text' ? (
                <div className="sphere-text-content">
                  <Field
                    label="Texto del banderín"
                    hint={`${textLength}/${textLayer?.maxLength ?? 20}`}
                    validationState={textNotice ? 'warning' : 'none'}
                    validationMessage={textNotice || undefined}
                  >
                    <Input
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
                    />
                  </Field>
                  <Field label="Fuente">
                    <Select value={fontSelectValue} onChange={(_, data) => setText({ fontId: data.value })}>
                      {allowedFonts.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                    </Select>
                  </Field>
                  <section className="sphere-palette">
                    <h2>Color del texto</h2>
                    <Toolbar aria-label="Colores del texto" size="small">
                      {textColors.map(({ id, label }) => (
                        <ToolbarButton
                          key={id}
                          aria-label={label}
                          aria-pressed={textState.colorId === id}
                          icon={<span className="sphere-swatch-icon" style={{ background: getSwatchColor('tipografia', id) }} />}
                          onClick={() => setText({ colorId: id })}
                        />
                      ))}
                    </Toolbar>
                  </section>
                </div>
              ) : activeTab === 'colors' ? (
                <div className="sphere-color-content">
                  <section className="sphere-palette">
                    <h2>Color del papel</h2>
                    <Toolbar aria-label="Colores del papel" size="small">
                      {colors.papeles.map(({ id, label }) => (
                        <ToolbarButton
                          key={id}
                          aria-label={label}
                          aria-pressed={overrides['color-verde']?.kind === 'color' && overrides['color-verde'].optionId === id}
                          icon={<span className="sphere-swatch-icon" style={{ backgroundColor: getSwatchColor('papeles', id) }} />}
                          onClick={() => setColor('color-verde', id)}
                        />
                      ))}
                    </Toolbar>
                  </section>
                  <section className="sphere-palette">
                    <h2>Color del moño</h2>
                    <Toolbar aria-label="Colores del moño" size="small">
                      {colors.metalicos.map(({ id, label }) => (
                        <ToolbarButton
                          key={id}
                          aria-label={label}
                          aria-pressed={overrides['color-mono']?.kind === 'color' && overrides['color-mono'].optionId === id}
                          icon={<span className="sphere-swatch-icon" style={{ background: `linear-gradient(135deg, ${getSwatchColor('metalicos', id)}, white, ${getSwatchColor('metalicos', id)})` }} />}
                          onClick={() => setColor('color-mono', id)}
                        />
                      ))}
                    </Toolbar>
                  </section>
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
                  <p className="sphere-hint">JPG, PNG o WebP. La foto se recorta dentro del círculo.</p>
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
