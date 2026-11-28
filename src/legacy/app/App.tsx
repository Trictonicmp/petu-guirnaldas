import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import {
  Badge,
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  Input,
  Popover,
  PopoverSurface,
  PopoverTrigger,
} from '@fluentui/react-components'
import { InfoRegular } from '@fluentui/react-icons'
import { designs } from '../domain/designs/designs'
import { areGarlandSlotsComplete, getConfiguredCount } from '../domain/garland/rules'
import { buildGarlandShareUrl, parseGarland, serializeGarland } from '../domain/garland/share'
import { MAX_BANDERINES, type GarlandItem, type GarlandShape, type GarlandSlot } from '../domain/garland/types'
import { useGarlandStore } from '../store/garlandStore'
import { buildWhatsAppMessage, getWhatsAppUrl } from '../services/whatsapp'
import GarlandCarousel from '../components/garland/GarlandCarousel'
import GarlandOverview from '../components/garland/GarlandOverview'
import BanderinConfigurator from '../components/configurator/BanderinConfigurator'
import { commonText, dayOfTheDeadText as text } from '../../config/collectionText'

export default function App() {
  const { g, p } = useSearch({ from: '/$collectionSlug' })
  const navigate = useNavigate()
  const items = useGarlandStore((state) => state.items)
  const orderNumber = useGarlandStore((state) => state.orderNumber)
  const addItem = useGarlandStore((state) => state.addItem)
  const updateItem = useGarlandStore((state) => state.updateItem)
  const duplicateItem = useGarlandStore((state) => state.duplicateItem)
  const removeItem = useGarlandStore((state) => state.removeItem)
  const loadGarland = useGarlandStore((state) => state.loadGarland)
  const resetGarland = useGarlandStore((state) => state.resetGarland)
  const setOrderNumber = useGarlandStore((state) => state.setOrderNumber)

  const [shape, setShape] = useState<GarlandShape>('semi-circle')
  const [designId, setDesignId] = useState('schnauzer')
  const [colorId, setColorId] = useState('rosa')
  const [customName, setCustomName] = useState('')
  const [formError, setFormError] = useState('')
  const [configuratorOpen, setConfiguratorOpen] = useState(false)
  const [orderDialogOpen, setOrderDialogOpen] = useState(false)
  const [orderError, setOrderError] = useState('')
  const [editingIndex, setEditingIndex] = useState<number | undefined>()
  const [linkError, setLinkError] = useState('')
  const [pendingLink, setPendingLink] = useState<GarlandSlot[] | null>(null)
  const lastLink = useRef<string | undefined | null>(null)
  const canSyncLink = useRef(false)

  const total = getConfiguredCount(items)
  const remaining = MAX_BANDERINES - total
  const complete = areGarlandSlotsComplete(items)
  const editing = editingIndex !== undefined && Boolean(items[editingIndex])
  const shareUrl = buildGarlandShareUrl(window.location.origin, items)

  useEffect(() => {
    if (lastLink.current === g) return
    lastLink.current = g
    canSyncLink.current = false
    setLinkError('')
    setPendingLink(null)
    if (g) {
      const parsed = parseGarland(g)
      if (!parsed) {
        setLinkError(text.invalidLink)
      } else {
        const draft = serializeGarland(useGarlandStore.getState().items)
        if (draft && draft !== serializeGarland(parsed)) setPendingLink(parsed)
        else {
          if (!draft) loadGarland(parsed)
          canSyncLink.current = true
        }
      }
    } else canSyncLink.current = true
  }, [g, loadGarland])

  useEffect(() => {
    if (!canSyncLink.current || lastLink.current !== g) return
    const next = serializeGarland(useGarlandStore.getState().items)
    if (next !== g) void navigate({ to: '/$collectionSlug', params: { collectionSlug: 'dia-de-muertos-2026' }, search: { p, g: next }, replace: true })
  }, [items, g, p, navigate])

  const changeShape = (nextShape: GarlandShape) => {
    setShape(nextShape)
    const nextDesign = designs.find((design) => design.supportedShapes.includes(nextShape))
    if (!designs.find((design) => design.id === designId)?.supportedShapes.includes(nextShape) && nextDesign) {
      setDesignId(nextDesign.id)
    }
  }

  const openPosition = (index: number) => {
    const item = items[index]
    setEditingIndex(index)
    setShape(item?.shape ?? 'semi-circle')
    setDesignId(item?.designId ?? 'schnauzer')
    setColorId(item?.colorId ?? 'rosa')
    setCustomName(item?.customization?.name ?? '')
    setFormError('')
    setConfiguratorOpen(true)
  }

  const closeConfigurator = () => {
    setConfiguratorOpen(false)
    setEditingIndex(undefined)
    setFormError('')
  }

  const handleSaveItem = (item: Omit<GarlandItem, 'id'>) => {
    if (editingIndex === undefined) return
    const error = editing
      ? updateItem(editingIndex, item)
      : addItem(editingIndex, item)
    setFormError(error ?? '')
    if (!error) {
      setCustomName('')
      setConfiguratorOpen(false)
      setEditingIndex(undefined)
    }
  }

  const handleDeleteItem = () => {
    if (editingIndex !== undefined) removeItem(editingIndex)
    closeConfigurator()
  }

  const handleWhatsApp = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!orderNumber.trim()) {
      setOrderError(commonText.orderRequired)
      return
    }
    const message = buildWhatsAppMessage(orderNumber, items, shareUrl)
    window.open(getWhatsAppUrl(message), '_blank', 'noopener,noreferrer')
    resetGarland()
    setOrderDialogOpen(false)
    setOrderError('')
  }


  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="wordmark" href="#inicio" aria-label={commonText.home}>petu<span>✳</span></a>
        <span className="topbar-note">{text.topbarNote}</span>
      </header>

      <section className="intro" id="inicio">
        <div>
          <p className="eyebrow">{text.eyebrow}</p>
          <h1>{text.titleStart}<br /><em>{text.titleAccent}</em></h1>
        </div>
        <p className="intro-copy">{text.intro}</p>
      </section>

      <section className="garland-builder" aria-label={text.builderLabel}>
        {linkError && <div><p className="form-error" role="alert">{linkError}</p><Button onClick={() => {
          setLinkError('')
          void navigate({ to: '/$collectionSlug', params: { collectionSlug: 'dia-de-muertos-2026' }, search: { p }, replace: true })
        }}>{text.dismissInvalidLink}</Button></div>}
        <div className="preview-heading">
          <div><p className="eyebrow">{commonText.previewEyebrow}</p><h2>{text.collectionTitle}</h2></div>
          <Badge appearance={complete ? 'filled' : 'outline'} color={complete ? 'success' : 'informative'}>{total} / {MAX_BANDERINES}</Badge>
        </div>
        <GarlandOverview items={items} />
        <GarlandCarousel items={items} onSelectPosition={openPosition} onDuplicatePosition={duplicateItem} />
        <div className="garland-progress">
          <div className="progress-track" aria-label={commonText.progressLabel(total, MAX_BANDERINES)}><span style={{ width: `${total * 10}%` }} /></div>
          <p className="progress-copy">{complete ? text.complete : text.remaining(remaining)}</p>
        </div>
        <Button appearance="primary" size="large" className="continue-button" onClick={() => setOrderDialogOpen(true)} disabled={!complete}>{commonText.continue} <span aria-hidden="true">↗</span></Button>
      </section>

      <footer className="footer-note">{commonText.footer} <span>✳</span></footer>

      <Dialog open={pendingLink !== null}>
        <DialogSurface>
          <DialogBody>
            <DialogTitle>{text.replaceDraftTitle}</DialogTitle>
            <DialogContent>{text.replaceDraftDescription}</DialogContent>
            <DialogActions>
              <Button appearance="secondary" onClick={() => {
                setPendingLink(null)
                void navigate({ to: '/$collectionSlug', params: { collectionSlug: 'dia-de-muertos-2026' }, search: { p }, replace: true })
              }}>{commonText.cancel}</Button>
              <Button appearance="primary" onClick={() => {
                if (pendingLink) loadGarland(pendingLink)
                canSyncLink.current = true
                setPendingLink(null)
              }}>{text.replaceDraftConfirm}</Button>
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>

      {configuratorOpen && <BanderinConfigurator
        open={configuratorOpen}
        position={(editingIndex ?? 0) + 1}
        editing={editing}
        shape={shape}
        designId={designId}
        colorId={colorId}
        customName={customName}
        error={formError}
        onShapeChange={changeShape}
        onDesignChange={(value) => { setDesignId(value); setFormError('') }}
        onColorChange={setColorId}
        onNameChange={setCustomName}
        onSave={handleSaveItem}
        onDelete={handleDeleteItem}
        onClose={closeConfigurator}
      />}

      <Dialog open={orderDialogOpen} onOpenChange={(_, data) => { setOrderDialogOpen(data.open); setOrderError('') }}>
        <DialogSurface>
          <form onSubmit={handleWhatsApp}>
            <DialogBody>
              <DialogTitle>{commonText.orderNumber}</DialogTitle>
              <DialogContent>
                <div className="order-label-row">
                  <label htmlFor="order-number">{commonText.orderPrompt}</label>
                  <Popover positioning={{ position: 'above', align: 'end' }}>
                    <PopoverTrigger disableButtonEnhancement>
                      <Button appearance="subtle" icon={<InfoRegular />} aria-label={commonText.orderHelpLabel} />
                    </PopoverTrigger>
                    <PopoverSurface className="order-info">{commonText.orderHelp}</PopoverSurface>
                  </Popover>
                </div>
                <Input id="order-number" autoFocus value={orderNumber} placeholder={commonText.orderNumber} onChange={(_, data) => { setOrderNumber(data.value); setOrderError('') }} />
                {orderError && <p className="form-error" role="alert">{orderError}</p>}
                <section className="order-summary">
                  <h3>{text.orderSummary}</h3>
                  <pre>{buildWhatsAppMessage(orderNumber || '—', items, shareUrl)}</pre>
                </section>
              </DialogContent>
              <DialogActions>
                <Button appearance="secondary" onClick={() => setOrderDialogOpen(false)}>{commonText.cancel}</Button>
                <Button appearance="primary" type="submit">{commonText.openWhatsApp}</Button>
              </DialogActions>
            </DialogBody>
          </form>
        </DialogSurface>
      </Dialog>
    </main>
  )
}