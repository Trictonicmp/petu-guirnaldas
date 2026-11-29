import { useEffect, useRef, useState } from 'react'
import { useParams } from '@tanstack/react-router'
import { Button, Spinner } from '@fluentui/react-components'
import BanderinPreviewImage from '../components/garland/BanderinPreviewImage'
import { christmasText as text } from '../config/collectionText'
import { toPalettes } from '../domain/render/fills'
import type { LayeredSlot } from '../domain/garland/layered'
import { editorRenderContext, loadDesignImports, type DesignImports } from '../services/banderinPreview'
import { describeLayeredItem } from '../services/garlandMessage'
import { recoverOrder } from '../services/recoverOrder'
import { fetchOrder, orderBackendSettings } from '../services/submitOrder'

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
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [exportMessage, setExportMessage] = useState('')
  const [exportError, setExportError] = useState('')
  const exporting = useRef(false)

  useEffect(() => {
    let cancelled = false
    setOrder(undefined)
    setError('')
    void (async () => {
      if (collectionSlug !== 'navidad-2026') throw new Error('Colección no disponible.')
      const settings = orderBackendSettings()
      const [items, imports] = await Promise.all([fetchOrder(orderId, settings), loadDesignImports()])
      const templates = new Map(Object.entries(imports).map(([id, imported]) => [id, imported.template]))
      const recovered = await recoverOrder(items, templates, toPalettes(editorRenderContext), settings.supabaseUrl)
      if (!cancelled) setOrder({ ...recovered, imports })
    })().catch((reason: unknown) => {
      if (!cancelled) setError(reason instanceof Error ? reason.message : text.recoveredError)
    })
    return () => { cancelled = true }
  }, [collectionSlug, orderId, attempt])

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
          <div role="alert">
            <p>{error}</p>
            <Button onClick={() => setAttempt((value) => value + 1)}>{text.retry}</Button>
          </div>
        ) : !order ? (
          <div className="order-loading" role="status" aria-live="polite">
            <Spinner label={text.loadingOrder} />
            <p>{text.loadingOrderHint}</p>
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
