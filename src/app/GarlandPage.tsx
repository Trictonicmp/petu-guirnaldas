import { useEffect, useState } from 'react'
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
  Spinner,
} from '@fluentui/react-components'
import { DeleteRegular, InfoRegular, QuestionCircleRegular } from '@fluentui/react-icons'
import { christmasDesigns } from '../domain/content/designs'
import { countConfigured, isGarlandComplete, MAX_LAYERED_BANDERINES } from '../domain/garland/layered'
import { loadDesignImports, type DesignImports } from '../services/banderinPreview'
import { buildLayeredWhatsAppMessage } from '../services/garlandMessage'
import { getWhatsAppUrl } from '../services/whatsapp'
import { useLayeredGarlandStore } from '../store/layeredGarlandStore'
import GarlandCarousel from '../components/garland/GarlandCarousel'
import GarlandOverview from '../components/garland/GarlandOverview'
import LayerEditor from '../components/editor/LayerEditor'
import HelpDialog from '../components/help/HelpDialog'
import { useOnboarding, useOnboardingTarget } from '../components/onboarding/OnboardingProvider'
import { useOnboardingStore } from '../store/onboardingStore'

export default function App() {
  const { p } = useSearch({ from: '/' })
  const navigate = useNavigate()
  const slots = useLayeredGarlandStore((state) => state.slots)
  const orderNumber = useLayeredGarlandStore((state) => state.orderNumber)
  const addItem = useLayeredGarlandStore((state) => state.addItem)
  const setDesign = useLayeredGarlandStore((state) => state.setDesign)
  const setOverrides = useLayeredGarlandStore((state) => state.setOverrides)
  const duplicateItem = useLayeredGarlandStore((state) => state.duplicateItem)
  const removeItem = useLayeredGarlandStore((state) => state.removeItem)
  const resetGarland = useLayeredGarlandStore((state) => state.resetGarland)
  const setOrderNumber = useLayeredGarlandStore((state) => state.setOrderNumber)

  const onboarding = useOnboarding()
  const hasCompletedOnboarding = useOnboardingStore((state) => state.hasCompleted)
  const introTarget = useOnboardingTarget('intro')
  const addTarget = useOnboardingTarget('add')
  const progressTarget = useOnboardingTarget('progress')
  const orderTarget = useOnboardingTarget('order')

  const [imports, setImports] = useState<DesignImports>()
  const [loadError, setLoadError] = useState('')
  const [editingIndex, setEditingIndex] = useState<number>()
  const [orderDialogOpen, setOrderDialogOpen] = useState(false)
  const [orderError, setOrderError] = useState('')
  const [helpOpen, setHelpOpen] = useState(false)
  const [scrollRequest, setScrollRequest] = useState<{ index: number; id: number } | null>(null)

  useEffect(() => {
    loadDesignImports()
      .then(setImports)
      .catch((error: unknown) => setLoadError(error instanceof Error ? error.message : 'No se pudo cargar los diseños.'))
  }, [])

  useEffect(() => {
    if (p) void navigate({ to: '/', search: { p }, replace: true, resetScroll: false })
  }, [p, navigate])

  useEffect(() => {
    if (p && !orderNumber) setOrderNumber(p)
    // Solo al entrar con un enlace que ya trae número de pedido.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const total = countConfigured(slots)
  const complete = isGarlandComplete(slots)
  const remaining = MAX_LAYERED_BANDERINES - total
  const editingItem = editingIndex === undefined ? undefined : slots[editingIndex] ?? undefined
  const editingDesign = christmasDesigns.find(({ id }) => id === editingItem?.designId)

  const openPosition = (index: number) => {
    if (!slots[index]) addItem(index)
    if (onboarding.step === 'add') onboarding.setStep(null)
    setEditingIndex(index)
  }

  const closeEditor = () => {
    setEditingIndex(undefined)
    if (!hasCompletedOnboarding && onboarding.step === null && total > 0) onboarding.setStep('progress')
  }

  const handleWhatsApp = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!orderNumber.trim()) {
      setOrderError('Ingresa tu número de pedido.')
      return
    }
    window.open(getWhatsAppUrl(buildLayeredWhatsAppMessage(orderNumber, slots)), '_blank', 'noopener,noreferrer')
    resetGarland()
    setOrderDialogOpen(false)
    setOrderError('')
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="wordmark" href="#inicio" aria-label="Petu, inicio">
          petu<span>✳</span>
        </a>
        <span className="topbar-note">PAPEL PICADO HECHO CON CARIÑO</span>
        <Button appearance="subtle" icon={<QuestionCircleRegular />} aria-label="Abrir ayuda" title="Ayuda" onClick={() => setHelpOpen(true)} />
      </header>

      <section className="intro" id="inicio">
        <div>
          <p className="eyebrow">UN FESTEJO MUY TUYO</p>
          <h1>
            Diseña tu
            <br />
            <em>guirnalda</em>
          </h1>
        </div>
        <p className="intro-copy">Elige tus banderines favoritos y arma una guirnalda que hable de ustedes.</p>
      </section>

      <section className="garland-builder" aria-label="Guirnalda de 10 banderines">
        <div className="preview-heading" ref={introTarget}>
          <div>
            <p className="eyebrow">ASÍ VA QUEDANDO</p>
            <h2>Tu guirnalda</h2>
          </div>
          <Badge appearance={complete ? 'filled' : 'outline'} color={complete ? 'success' : 'informative'}>
            {total} / {MAX_LAYERED_BANDERINES}
          </Badge>
        </div>
        {loadError ? (
          <p className="form-error" role="alert">{loadError}</p>
        ) : !imports ? (
          <div className="sphere-loading"><Spinner label="Cargando diseños..." /></div>
        ) : (
          <>
            <GarlandOverview
              slots={slots}
              imports={imports}
              onSelectPosition={(index) => setScrollRequest((current) => ({ index, id: (current?.id ?? 0) + 1 }))}
            />
            <p className="carousel-swipe-hint">Desliza las tarjetas hacia la izquierda o la derecha para recorrer tus 10 banderines.</p>
            <div ref={addTarget}>
            <GarlandCarousel
              scrollRequest={scrollRequest}
              slots={slots}
              imports={imports}
              onSelectPosition={openPosition}
              onDuplicatePosition={duplicateItem}
            />
            </div>
          </>
        )}
        <div className="garland-progress" ref={progressTarget}>
          <div className="progress-track" aria-label={`${total} de ${MAX_LAYERED_BANDERINES} posiciones configuradas`}>
            <span style={{ width: `${total * 10}%` }} />
          </div>
          <p className="progress-copy">
            {complete ? '¡Tu guirnalda está completa!' : `Completa los ${remaining} banderines restantes para continuar.`}
          </p>
        </div>
        <Button ref={orderTarget} appearance="primary" size="large" className="continue-button" onClick={() => setOrderDialogOpen(true)} disabled={!complete}>
          Continuar <span aria-hidden="true">↗</span>
        </Button>
      </section>

      <footer className="footer-note">
        HECHO A MANO, HECHO PARA CELEBRAR <span>✳</span>
      </footer>

      {imports && editingIndex !== undefined && editingItem && (
        <div className="garland-editor-overlay" role="dialog" aria-modal="true" aria-label={`Editar banderín ${editingIndex + 1}`}>
          <LayerEditor
            imports={imports}
            designId={editingItem.designId}
            overrides={editingItem.overrides}
            onDesignChange={(designId) => setDesign(editingIndex, designId)}
            onOverridesChange={(overrides) => setOverrides(editingIndex, overrides)}
            header={
              <header className="sphere-editor-header">
                <Button appearance="subtle" onClick={closeEditor}>← Guirnalda</Button>
                <div>
                  <p className="eyebrow">BANDERÍN {String(editingIndex + 1).padStart(2, '0')}</p>
                  <h1>{editingDesign?.name}</h1>
                </div>
                <Button
                  appearance="subtle"
                  icon={<DeleteRegular />}
                  aria-label="Quitar banderín"
                  title="Quitar banderín"
                  onClick={() => {
                    removeItem(editingIndex)
                    setEditingIndex(undefined)
                  }}
                />
              </header>
            }
          />
        </div>
      )}

      <Dialog
        open={orderDialogOpen}
        onOpenChange={(_, data) => {
          setOrderDialogOpen(data.open)
          setOrderError('')
        }}
      >
        <DialogSurface>
          <form onSubmit={handleWhatsApp}>
            <DialogBody>
              <DialogTitle>Número de pedido</DialogTitle>
              <DialogContent>
                <div className="order-field">
                  <div className="order-label-row">
                    <label htmlFor="order-number">Escribe el número asociado a tu compra.</label>
                    <Popover positioning={{ position: 'above', align: 'end' }}>
                      <PopoverTrigger disableButtonEnhancement>
                        <Button appearance="subtle" icon={<InfoRegular />} aria-label="¿Dónde encuentro mi número de pedido?" />
                      </PopoverTrigger>
                      <PopoverSurface className="order-info">
                        Tu número de pedido fue enviado al correo electrónico que utilizaste para realizar tu compra en
                        LolaPay. Si no lo encuentras, revisa también tu carpeta de spam o correo no deseado.
                      </PopoverSurface>
                    </Popover>
                  </div>
                  <Input
                    id="order-number"
                    autoFocus
                    value={orderNumber}
                    placeholder="Número de pedido"
                    onChange={(_, data) => {
                      setOrderNumber(data.value)
                      setOrderError('')
                    }}
                  />
                </div>
                {orderError && <p className="form-error" role="alert">{orderError}</p>}
                <section className="order-summary">
                  <h3>Resumen de tu guirnalda</h3>
                  <pre>{buildLayeredWhatsAppMessage(orderNumber || '—', slots)}</pre>
                </section>
              </DialogContent>
              <DialogActions>
                <Button appearance="secondary" onClick={() => setOrderDialogOpen(false)}>Cancelar</Button>
                <Button appearance="primary" type="submit">Abrir WhatsApp</Button>
              </DialogActions>
            </DialogBody>
          </form>
        </DialogSurface>
      </Dialog>
      <HelpDialog
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        onReplayTutorial={() => {
          setHelpOpen(false)
          onboarding.restart()
        }}
      />
    </main>
  )
}
