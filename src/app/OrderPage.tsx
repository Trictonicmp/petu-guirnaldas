import { useEffect, useRef, useState } from 'react'
import { useParams } from '@tanstack/react-router'
import { Button, Spinner } from '@fluentui/react-components'
import BanderinPreviewImage from '../components/garland/BanderinPreviewImage'
import { christmasText as text } from '../config/collectionText'
import { toPalettes } from '../domain/render/fills'
import type { LayeredSlot } from '../domain/garland/layered'
import { editorRenderContext, loadDesignImports, type DesignImports } from '../services/banderinPreview'
import { describeLayeredItem } from '../services/garlandMessage'
import { OrderPhotoRecoveryError, recoverOrder } from '../services/recoverOrder'
import { fetchOrder, OrderLookupError, orderBackendSettings } from '../services/submitOrder'

type OrderView = {
  slots: LayeredSlot[]
  originalSlots: LayeredSlot[]
  photoUrls: (string | undefined)[]
  missingPhotos: boolean
  imports: DesignImports
}

export default function OrderPage() {
  const { collectionSlug, orderId } = useParams({ from: '/$collectionSlug/pedido/$orderId' })
  const [order, setOrder] = useState<OrderView>()
  const [error, setError] = useState<{ message: string; retryable: boolean }>()
  const [attempt, setAttempt] = useState(0)
  const [loadingMessage, setLoadingMessage] = useState<string>(text.loadingOrder)
  const [slow, setSlow] = useState(false)
  const [exportMessage, setExportMessage] = useState('')
  const [exportError, setExportError] = useState('')
  const exporting = useRef(false)

  useEffect(() => {
    let cancelled = false
    setOrder(undefined)
    setError(undefined)
    setLoadingMessage(text.loadingOrder)
    setSlow(false)
    let recovering = false
    void (async () => {
      if (collectionSlug !== 'navidad-2026') throw new OrderLookupError(text.recoveredCollectionError, false)
      const settings = orderBackendSettings()
      const [items, imports] = await Promise.all([fetchOrder(orderId, settings), loadDesignImports()])
      const templates = new Map(Object.entries(imports).map(([id, imported]) => [id, imported.template]))
      recovering = true
      const recovered = await recoverOrder(items, templates, toPalettes(editorRenderContext), settings.supabaseUrl, undefined, (current, total) => {
        if (!cancelled) setLoadingMessage(text.loadingOrderPhotos(current, total))
      })
      if (!cancelled) setOrder({ ...recovered, imports })
    })().catch((reason: unknown) => {
      if (cancelled) return
      console.error('No se pudo abrir el pedido:', reason)
      if (reason instanceof OrderLookupError) setError({ message: reason.message, retryable: reason.retryable })
      else if (reason instanceof OrderPhotoRecoveryError) setError({ message: text.recoveredPhotoError(reason.positions), retryable: true })
      else setError({ message: recovering ? text.recoveredInvalid : text.recoveredError, retryable: true })
    })
    return () => { cancelled = true }
  }, [collectionSlug, orderId, attempt])

  useEffect(() => {
    if (order || error) return
    const timer = window.setTimeout(() => setSlow(true), 10000)
    return () => window.clearTimeout(timer)
  }, [order, error, attempt])

  useEffect(() => {
    let active = true
    const onKeyDown = (event: KeyboardEvent) => {
      if ((!event.ctrlKey && !event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== 's') return
      event.preventDefault()
      if (exporting.current) return
      if (!order) {
        setExportError('El pedido debe estar cargado antes de descargarlo.')
        return
      }
      exporting.current = true
      setExportError('')
      setExportMessage('Preparando archivos de producción...')
      void (async () => {
        const { createProductionZip } = await import('../services/productionExport')
        const zip = await createProductionZip(order.originalSlots, order.imports, order.missingPhotos)
        if (!active) return
        const url = URL.createObjectURL(new Blob([new Uint8Array(zip)], { type: 'application/zip' }))
        const link = document.createElement('a')
        link.href = url
        link.download = `pedido-${orderId}.zip`
        document.body.append(link)
        link.click()
        link.remove()
        window.setTimeout(() => URL.revokeObjectURL(url), 60000)
        setExportMessage('Descarga preparada. Revisa los archivos en CorelDRAW antes de producir.')
      })().catch((reason: unknown) => {
        if (active) {
          setExportMessage('')
          setExportError(reason instanceof Error ? reason.message : 'No se pudieron generar los archivos de producción.')
        }
      }).finally(() => { exporting.current = false })
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      active = false
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [order, orderId])

  return (
    <main className="app-shell">
      <header className="topbar"><a href="/navidad-2026">Petu</a></header>
      <section>
        <h1>{text.recoveredTitle}</h1>
        <p>{text.recoveredDescription}</p>
        {exportMessage && <p role="status">{exportMessage}</p>}
        {exportError && <p role="alert">{exportError}</p>}
        {error ? (
          <div className="order-error" role="alert">
            <strong>{text.recoveredErrorTitle}</strong>
            <p>{error.message}</p>
            {error.retryable && <Button onClick={() => setAttempt((value) => value + 1)}>{text.retry}</Button>}
          </div>
        ) : !order ? (
          <div className="order-loading" role="status" aria-live="polite">
            <Spinner label={loadingMessage} />
            <p>{text.loadingOrderHint}</p>
            {slow && <p>{text.loadingOrderSlow}</p>}
          </div>
        ) : (
          <>
            {order.missingPhotos && <p role="alert">{text.recoveredMissingPhoto}</p>}
            <div className="order-view-grid">
              {order.slots.map((slot, index) => slot && (
                <article className="order-view-item" key={slot.id}>
                  <h2>{text.itemHeading(index + 1)}</h2>
                  <BanderinPreviewImage imports={order.imports} designId={slot.designId} overrides={slot.overrides} className="order-view-preview" showLoading />
                  <p>{describeLayeredItem(slot)}</p>
                  {order.photoUrls[index] && (
                    <a href={order.photoUrls[index]} target="_blank" rel="noopener noreferrer">{text.recoveredPhoto}</a>
                  )}
                </article>
              ))}
            </div>
          </>
        )}
      </section>
    </main>
  )
}
